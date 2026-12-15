/**
 * @module tests/newsroom/collect/phases.test
 * @description Phase budgets on the injected clock (US-0207, U2: NFR2.2,
 * NFR2.3): a phase stops at its budget and is recorded, an optional phase is
 * skipped near the job deadline, and the worst case is the sum of the
 * budgets, 2,710 seconds.
 */

import { describe, expect, it } from 'vitest';

import {
  OPTIONAL_PHASE_MIN_REMAINING_MS,
  PHASE_BUDGETS_MS,
  PHASE_SEQUENCE,
  currentPhaseSignal,
  runOptionalPhase,
  runPhase,
  type PhaseContext,
} from '../../../scripts/newsroom/collect/phases.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';

function makeContext(clock: TestClock): PhaseContext {
  return { clock, budgetsHit: [] };
}

const never = <T>(): Promise<T> => new Promise<T>(() => undefined);

describe('runPhase', () => {
  it('returns the body value when it finishes in time', async () => {
    const clock = new TestClock();
    const ctx = makeContext(clock);
    expect(await clock.run(runPhase(ctx, 'votes', PHASE_BUDGETS_MS.votes, () => Promise.resolve(7)))).toEqual({ status: 'done', value: 7 });
    expect(ctx.budgetsHit).toEqual([]);
    expect(clock.pendingTimers).toBe(0);
  });

  it('stops at its budget and records the phase in phaseBudgetsHit', async () => {
    const clock = new TestClock();
    const ctx = makeContext(clock);
    const start = clock.now();
    expect(await clock.run(runPhase(ctx, 'details', PHASE_BUDGETS_MS.details, never))).toEqual({ status: 'budget' });
    expect(clock.now() - start).toBe(600_000);
    expect(ctx.budgetsHit).toEqual(['details']);
  });

  it('makes its signal the current phase signal, and aborts it at the budget', async () => {
    const clock = new TestClock();
    let seen: AbortSignal | undefined;
    const outcome = runPhase(makeContext(clock), 'context', 1_000, async () => {
      seen = currentPhaseSignal();
      return never<void>();
    });
    await clock.run(outcome);
    expect(seen?.aborted).toBe(true);
    expect(currentPhaseSignal()).toBeUndefined();
  });

  it('rethrows an error from the body and clears its budget timer', async () => {
    // Awaited directly: the body rejects at once, so no clock time is needed,
    // and TestClock.run would leave the rejection briefly unhandled.
    const clock = new TestClock();
    await expect(runPhase(makeContext(clock), 'search', 1_000, () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(clock.pendingTimers).toBe(0);
  });
});

describe('runOptionalPhase', () => {
  it('is skipped when fewer than 5 minutes remain before the deadline', async () => {
    const clock = new TestClock();
    const ctx = makeContext(clock);
    const deadline = clock.now() + OPTIONAL_PHASE_MIN_REMAINING_MS - 1;
    let ran = false;
    const outcome = await clock.run(runOptionalPhase(ctx, deadline, 'election', 1_000, async () => {
      ran = true;
    }));
    expect(outcome).toEqual({ status: 'skipped' });
    expect(ran).toBe(false);
    expect(ctx.budgetsHit).toEqual(['election:skipped']);
    expect(OPTIONAL_PHASE_MIN_REMAINING_MS).toBe(5 * 60 * 1000);
  });

  it('runs when enough time remains', async () => {
    const clock = new TestClock();
    const outcome = await clock.run(runOptionalPhase(makeContext(clock), clock.now() + 3_600_000, 'details', 1_000, () => Promise.resolve('x')));
    expect(outcome).toEqual({ status: 'done', value: 'x' });
  });
});

describe('worst case (NFR2.2)', () => {
  it('drives every phase to its budget for a total of 2,710 seconds', async () => {
    const clock = new TestClock();
    const ctx = makeContext(clock);
    const start = clock.now();
    for (const name of PHASE_SEQUENCE) {
      await clock.run(runPhase(ctx, name, PHASE_BUDGETS_MS[name], never));
    }
    expect(clock.now() - start).toBe(2_710_000);
    expect(ctx.budgetsHit).toHaveLength(PHASE_SEQUENCE.length);
    expect(PHASE_SEQUENCE.filter((name) => name === 'search')).toHaveLength(4);
  });
});
