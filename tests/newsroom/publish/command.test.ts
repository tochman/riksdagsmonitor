/**
 * @module tests/newsroom/publish/command
 * @description Starting a program, and trying a read again (US-0207, U5:
 * NFR2.3, NFR3.4, NFR4.6). Only `node` is started here.
 */

import { describe, expect, it } from 'vitest';

import { COMMAND_TIMEOUT_MS, CommandError, runCommand, withRetry } from '../../../scripts/newsroom/publish/command.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import { failureOf } from './failures.js';

const NODE = process.execPath;
const script = (text: string): string[] => ['-e', text];

async function failure(promise: Promise<unknown>): Promise<CommandError> {
  const error: unknown = await promise.then(() => undefined, (reason: unknown) => reason);
  if (!(error instanceof CommandError)) throw new Error('no CommandError');
  return error;
}

describe('runCommand', () => {
  it('gives the arguments and the input as they are, without a shell', async () => {
    const hostile = '$(touch x); `id` && echo "$HOME" | cat';
    const { stdout } = await runCommand(NODE, [...script('process.stdout.write(process.argv[1] + "|"); process.stdin.pipe(process.stdout)'), hostile], { input: hostile });
    expect(stdout).toBe(`${hostile}|${hostile}`);
  });

  it('adds to the environment only for this command', async () => {
    const { stdout } = await runCommand(NODE, script('process.stdout.write(process.env.NEWSROOM_TEST ?? "none")'), { env: { NEWSROOM_TEST: 'set' } });
    expect(stdout).toBe('set');
    expect((await runCommand(NODE, script('process.stdout.write(process.env.NEWSROOM_TEST ?? "none")'))).stdout).toBe('none');
  });

  it('fails with what the program said and no argument', async () => {
    const error = await failure(runCommand(NODE, [...script('console.error("fatal: no"); process.stdout.write("out"); process.exit(3)'), 'secret-argument']));
    expect(error).toMatchObject({ exitCode: 3, stdout: 'out', timedOut: false });
    expect(error.message).toBe('node: fatal: no');
  });

  it('names the program only once', () => {
    expect(new CommandError('gh', { stderr: 'gh: Not Found (HTTP 404)' }).message).toBe('gh: Not Found (HTTP 404)');
    expect(new CommandError('git', { stderr: 'To origin\n ! [rejected]\nerror: failed to push\n' }).message).toBe('git: error: failed to push');
  });

  it('fails when the program does not exist', async () => {
    expect((await failure(runCommand('newsroom-no-such-program', []))).message).toContain('newsroom-no-such-program');
  });

  it('stops a program that hangs', async () => {
    const error = await failure(runCommand(NODE, script('setInterval(() => {}, 1000)'), { timeoutMs: 200 }));
    expect(error.timedOut).toBe(true);
    expect(error.message).toBe('node: no answer within 0.2 seconds');
    expect(COMMAND_TIMEOUT_MS).toBe(120_000);
  });
});

describe('withRetry', () => {
  const always = (): boolean => true;

  it('tries three times, after 2 and 8 seconds', async () => {
    const clock = new TestClock();
    let tries = 0;
    expect(await failureOf(clock, withRetry(() => { tries += 1; return Promise.reject(new Error(`try ${tries}`)); }, { clock, again: always }))).toEqual(new Error('try 3'));
    expect(tries).toBe(3);
    expect(clock.sleeps).toEqual([2_000, 8_000]);
  });

  it('gives the first answer that comes', async () => {
    const clock = new TestClock();
    let tries = 0;
    const read = (): Promise<string> => { tries += 1; return tries < 2 ? Promise.reject(new Error('x')) : Promise.resolve('answer'); };
    expect(await clock.run(withRetry(read, { clock, again: always }))).toBe('answer');
    expect(tries).toBe(2);
  });

  it('does not try again when it would not help', async () => {
    const clock = new TestClock();
    let tries = 0;
    expect(await failureOf(clock, withRetry(() => { tries += 1; return Promise.reject(new Error('404')); }, { clock, again: () => false }))).toEqual(new Error('404'));
    expect([tries, clock.sleeps]).toEqual([1, []]);
  });
});
