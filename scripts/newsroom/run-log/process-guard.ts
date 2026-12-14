/**
 * @module scripts/newsroom/run-log/process-guard
 * @description Handlers for uncaught exceptions and unhandled rejections,
 * installed by every newsroom entry point before its first act (NFR4.1,
 * NFR4.2). They print only the redacted error name and a fixed message,
 * record the error type in the run log, and end the job non-zero, so no
 * stack trace or message body from any source reaches the console or a file.
 */

import { redactString } from './redact.js';

/** The parts of `process` the guard uses. */
export interface GuardedProcess {
  on(event: 'uncaughtException' | 'unhandledRejection', listener: (reason: unknown) => void): unknown;
  exit(code: number): never;
}

/** What an entry point passes to {@link installProcessGuard}. */
export interface ProcessGuardOptions {
  /** Records the error type, normally by closing the run log with it. */
  onFatal: (errorType: string) => void;
  proc?: GuardedProcess;
  writeError?: (line: string) => void;
}

/** Installs the handlers; the job ends with exit code 1 after a fatal error. */
export function installProcessGuard(options: ProcessGuardOptions): void {
  const proc = options.proc ?? process;
  const writeError = options.writeError ?? ((line: string): void => {
    process.stderr.write(`${line}\n`);
  });
  const handle = (reason: unknown): void => {
    const name = redactString(reason instanceof Error ? reason.name : 'non-error');
    writeError(`newsroom job failed: ${name}`);
    try {
      options.onFatal(`uncaught:${name}`);
    } catch {
      writeError('newsroom job: the run log could not be written');
    }
    proc.exit(1);
  };
  proc.on('uncaughtException', handle);
  proc.on('unhandledRejection', handle);
}
