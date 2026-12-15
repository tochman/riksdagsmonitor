/**
 * @module scripts/newsroom/collect/phases
 * @description Phase budgets of the collect job (US-0207, U2: NFR2.2,
 * NFR2.3, performance-design §2). Each phase runs with its own abort signal,
 * kept in an `AsyncLocalStorage`, so the guarded fetch aborts every request
 * of a phase when its budget is reached, also requests made inside the
 * existing clients. A phase that reaches its budget is recorded in
 * `phaseBudgetsHit`, and an optional phase is skipped when fewer than 5
 * minutes remain before the job deadline. The sum of the budgets, 2,710
 * seconds, stays inside the job's 55 minutes.
 */

import { AsyncLocalStorage } from 'node:async_hooks';

import type { Clock, TimerHandle } from '../shared/clock.js';

/** The phases of the collect job. */
export const PHASE_NAMES = ['wake', 'votes', 'search', 'details', 'context', 'election', 'write'] as const;
export type PhaseName = (typeof PHASE_NAMES)[number];

/** Each phase's budget; `search` is per type. */
export const PHASE_BUDGETS_MS: Readonly<Record<PhaseName, number>> = Object.freeze({
  wake: 280_000,
  votes: 240_000,
  search: 240_000,
  details: 600_000,
  context: 120_000,
  election: 480_000,
  write: 30_000,
});

/** Every phase a worst-case run goes through, `search` once per type. */
export const PHASE_SEQUENCE: readonly PhaseName[] = [
  'wake', 'votes', 'search', 'search', 'search', 'search', 'details', 'context', 'election', 'write',
];

/** An optional phase is skipped when less than this remains before the deadline. */
export const OPTIONAL_PHASE_MIN_REMAINING_MS = 5 * 60 * 1000;

/** What the phases share: the clock and the list of budgets hit. */
export interface PhaseContext {
  clock: Clock;
  budgetsHit: string[];
}

/** How a phase ended. */
export type PhaseOutcome<T> = { status: 'done'; value: T } | { status: 'budget' };

const phaseSignal = new AsyncLocalStorage<AbortSignal>();

/** The abort signal of the phase the caller runs in, if any. */
export function currentPhaseSignal(): AbortSignal | undefined {
  return phaseSignal.getStore();
}

/** Runs `body` with `signal` as the current phase signal. */
export function withPhaseSignal<T>(signal: AbortSignal, body: () => T): T {
  return phaseSignal.run(signal, body);
}

/** The reason a phase signal is aborted with. */
function budgetReason(): DOMException {
  return new DOMException('phase budget reached', 'AbortError');
}

/**
 * Runs `body` for at most `budgetMs`. At the budget the phase signal is
 * aborted, `label` is added to `budgetsHit` and the phase returns
 * `{ status: 'budget' }`; work already stored by the body is kept by the
 * caller. An error thrown by the body is passed on.
 */
export async function runPhase<T>(ctx: PhaseContext, label: string, budgetMs: number, body: () => Promise<T>): Promise<PhaseOutcome<T>> {
  const controller = new AbortController();
  let timer: TimerHandle | undefined;
  const budget = new Promise<PhaseOutcome<T>>((resolve) => {
    timer = ctx.clock.setTimer(() => {
      controller.abort(budgetReason());
      resolve({ status: 'budget' });
    }, budgetMs);
  });
  try {
    const work = withPhaseSignal(controller.signal, body).then((value): PhaseOutcome<T> => ({ status: 'done', value }));
    const outcome = await Promise.race([work, budget]);
    if (outcome.status === 'budget') ctx.budgetsHit.push(label);
    return outcome;
  } finally {
    if (timer !== undefined) ctx.clock.clearTimer(timer);
  }
}

/**
 * Like {@link runPhase}, but skipped, and recorded as `<label>:skipped`,
 * when fewer than 5 minutes remain before `deadline` (NFR2.2).
 */
export async function runOptionalPhase<T>(
  ctx: PhaseContext,
  deadline: number,
  label: string,
  budgetMs: number,
  body: () => Promise<T>,
): Promise<PhaseOutcome<T> | { status: 'skipped' }> {
  if (deadline - ctx.clock.now() < OPTIONAL_PHASE_MIN_REMAINING_MS) {
    ctx.budgetsHit.push(`${label}:skipped`);
    return { status: 'skipped' };
  }
  return runPhase(ctx, label, budgetMs, body);
}
