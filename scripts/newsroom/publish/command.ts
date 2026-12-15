/**
 * @module scripts/newsroom/publish/command
 * @description Starts a program for the publish job: the only place in
 * `publish/` that does (US-0207, U5: NFR2.3, NFR3.4, NFR4.6). There is no
 * shell, so a text in an argument or on standard input is never more than a
 * text, and a program that hangs is stopped.
 */

import { execFile } from 'node:child_process';
import path from 'node:path';

import type { Clock } from '../shared/clock.js';

/** The longest a command may run. */
export const COMMAND_TIMEOUT_MS = 120_000;

/** The waits between the tries of a read; there is one try more than waits. */
const RETRY_WAITS_MS = [2_000, 8_000] as const;

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

export interface CommandOptions {
  /** Given on standard input. */
  input?: string;
  /** Added to the environment of this command alone. */
  env?: Readonly<Record<string, string>>;
  cwd?: string;
  timeoutMs?: number;
}

export interface CommandOutput {
  stdout: string;
  stderr: string;
}

/** Runs a program; a test puts its own in place of {@link runCommand}. */
export type RunCommand = (file: string, args: readonly string[], options?: CommandOptions) => Promise<CommandOutput>;

interface FailedCommand extends Partial<CommandOutput> {
  exitCode?: number;
  timedOut?: boolean;
  /** What to say when the program itself said nothing. */
  otherwise?: string;
}

/** A program failed. The message has what it said, and no argument, since one may be a text from a run. */
export class CommandError extends Error {
  override name = 'CommandError';
  readonly exitCode: number | undefined;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;

  constructor(file: string, { exitCode, stdout = '', stderr = '', timedOut = false, otherwise = 'failed' }: FailedCommand) {
    const lines = stderr.split('\n').map((line) => line.trim()).filter((line) => line !== '');
    const said = timedOut ? otherwise : lines.find((line) => /^(?:fatal|error|gh): /.test(line)) ?? lines[0] ?? otherwise;
    const name = `${path.basename(file)}: `;
    super(said.startsWith(name) ? said : `${name}${said}`);
    this.exitCode = exitCode;
    this.stdout = stdout;
    this.stderr = stderr;
    this.timedOut = timedOut;
  }
}

/** Runs a program to its end; an exit code other than 0 is a {@link CommandError}. */
export const runCommand: RunCommand = (file, args, { input = '', env = {}, cwd, timeoutMs = COMMAND_TIMEOUT_MS } = {}) => (
  new Promise((resolve, reject) => {
    const child = execFile(file, args, {
      cwd, env: { ...process.env, ...env }, timeout: timeoutMs, killSignal: 'SIGKILL', maxBuffer: MAX_OUTPUT_BYTES, encoding: 'utf8',
    }, (error, stdout, stderr) => {
      if (error === null) {
        resolve({ stdout, stderr });
        return;
      }
      const timedOut = error.killed === true && error.signal === 'SIGKILL';
      reject(new CommandError(file, {
        exitCode: typeof error.code === 'number' ? error.code : undefined,
        stdout,
        stderr,
        timedOut,
        otherwise: timedOut ? `no answer within ${timeoutMs / 1_000} seconds` : `${file} ended with ${String(error.code ?? error.signal)}`,
      }));
    });
    // A program that ends without reading its input closes the pipe; its exit code tells how it went.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  })
);

/** When to try a read again. */
export interface RetryOptions {
  clock: Clock;
  /** Says whether an error may go away by itself. */
  again: (error: unknown) => boolean;
}

/** Tries a read at most three times. Nothing that changes GitHub may go through here. */
export async function withRetry<T>(read: () => Promise<T>, { clock, again }: RetryOptions): Promise<T> {
  for (const wait of RETRY_WAITS_MS) {
    try {
      return await read();
    } catch (error) {
      if (!again(error)) throw error;
      await clock.sleep(wait);
    }
  }
  return read();
}
