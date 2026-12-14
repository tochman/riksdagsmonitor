/**
 * @module tests/newsroom/run-log/process-guard
 * @description Uncaught errors and rejections print only a redacted error
 * name, are recorded by type, and end the job non-zero (U1 NFR4.1, NFR4.2).
 */

import { describe, expect, it, vi } from 'vitest';

import { type GuardedProcess, installProcessGuard } from '../../../scripts/newsroom/run-log/process-guard.js';
import { FAKE_KEY } from '../helpers.js';

type Listener = (reason: unknown) => void;

class FakeProcess implements GuardedProcess {
  readonly listeners = new Map<string, Listener>();
  readonly exits: number[] = [];

  on(event: 'uncaughtException' | 'unhandledRejection', listener: Listener): this {
    this.listeners.set(event, listener);
    return this;
  }

  exit(code: number): never {
    this.exits.push(code);
    return undefined as never;
  }

  fire(event: 'uncaughtException' | 'unhandledRejection', reason: unknown): void {
    const listener = this.listeners.get(event);
    if (!listener) throw new Error(`no ${event} listener`);
    listener(reason);
  }
}

function setUp(onFatal: (errorType: string) => void = () => undefined) {
  const proc = new FakeProcess();
  const lines: string[] = [];
  const recorded: string[] = [];
  installProcessGuard({
    proc,
    writeError: (line) => lines.push(line),
    onFatal: (errorType) => {
      recorded.push(errorType);
      onFatal(errorType);
    },
  });
  return { proc, lines, recorded };
}

describe('installProcessGuard', () => {
  it('prints only the error name for an uncaught exception, records its type and exits 1', () => {
    const { proc, lines, recorded } = setUp();
    proc.fire('uncaughtException', new TypeError(`bad header ${FAKE_KEY}`));
    expect(lines).toEqual(['newsroom job failed: TypeError']);
    expect(recorded).toEqual(['uncaught:TypeError']);
    expect(proc.exits).toEqual([1]);
  });

  it('handles an unhandled rejection with a non-error reason', () => {
    const { proc, lines, recorded } = setUp();
    proc.fire('unhandledRejection', FAKE_KEY);
    expect(lines).toEqual(['newsroom job failed: non-error']);
    expect(recorded).toEqual(['uncaught:non-error']);
    expect(proc.exits).toEqual([1]);
  });

  it('redacts an error name that holds a secret', () => {
    const { proc, lines, recorded } = setUp();
    const error = new Error('x');
    error.name = FAKE_KEY;
    proc.fire('uncaughtException', error);
    expect(lines.join('\n')).not.toContain(FAKE_KEY);
    expect(recorded).toEqual(['uncaught:[redacted]']);
  });

  it('installs its handlers on the real process when none is given', () => {
    const on = vi.spyOn(process, 'on').mockImplementation(() => process);
    installProcessGuard({ onFatal: () => undefined });
    expect(on.mock.calls.map(([event]) => event)).toEqual(['uncaughtException', 'unhandledRejection']);
  });

  it('writes to stderr when no writer is given', () => {
    const proc = new FakeProcess();
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    installProcessGuard({ proc, onFatal: () => undefined });
    proc.fire('uncaughtException', new SyntaxError(`z ${FAKE_KEY}`));
    expect(stderr).toHaveBeenCalledWith('newsroom job failed: SyntaxError\n');
    expect(JSON.stringify(stderr.mock.calls)).not.toContain(FAKE_KEY);
  });

  it('still exits 1 with a fixed message when recording fails', () => {
    const { proc, lines } = setUp(() => {
      throw new Error(`disk ${FAKE_KEY}`);
    });
    proc.fire('uncaughtException', new RangeError('y'));
    expect(lines).toEqual(['newsroom job failed: RangeError', 'newsroom job: the run log could not be written']);
    expect(proc.exits).toEqual([1]);
  });
});
