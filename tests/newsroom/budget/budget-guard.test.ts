/**
 * @module tests/newsroom/budget/budget-guard
 * @description The $5.00 budget guard: serialised admission, reservations,
 * settlement, the article check, the monthly limit, the fail-closed broken
 * state and the job deadline (U1 BR1.1 to BR1.7, BR2.2, BR2.10, NFR1.2,
 * NFR1.4, NFR2.1).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type AdmitRequest, BudgetGuard } from '../../../scripts/newsroom/budget/budget-guard.js';
import type { JournalWriter } from '../../../scripts/newsroom/run-log/journal.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { CallRecord, JournalLine, StopReason } from '../../../scripts/newsroom/shared/types.js';
import { makeCallRecord, makePriceTable } from '../helpers.js';

const MINUTE = 60 * 1000;

class FakeJournal implements JournalWriter {
  readonly lines: JournalLine[] = [];
  failWhen: ((line: JournalLine) => boolean) | undefined;

  append(line: JournalLine): void {
    if (this.failWhen?.(line)) throw new Error('disk full');
    this.lines.push(line);
  }
}

let clock: TestClock;
let journal: FakeJournal;
let stops: StopReason[];
let requestNumber: number;

beforeEach(() => {
  clock = new TestClock();
  journal = new FakeJournal();
  stops = [];
  requestNumber = 0;
});

function makeGuard(priorRecords: CallRecord[] = []): BudgetGuard {
  return new BudgetGuard({
    prices: makePriceTable(),
    journal,
    clock,
    deadline: clock.now() + 55 * MINUTE,
    priorRecords,
    onStop: (reason) => stops.push(reason),
  });
}

function request(overrides: Partial<AdmitRequest> = {}): AdmitRequest {
  requestNumber += 1;
  return {
    callId: `call-${requestNumber}`,
    requestId: `req-${requestNumber}`,
    agent: 'writer',
    kind: 'writer',
    attempt: 1,
    countedInput: 10_000,
    ...overrides,
  };
}

function spent(micros: number): CallRecord[] {
  return [makeCallRecord({ costMicros: micros, outcome: 'ok' })];
}

describe('admission', () => {
  it('reserves ceil(count x 1.05) at the cache-write price plus max_tokens at the output price, in integer micro-dollars', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request({ kind: 'specialist', agent: 'specialist:documents', countedInput: 1_001 }));
    // margined = ceil(1001 x 1.05) = 1052; 1052 x $2.50 + 6000 x $10 = 2630 + 60000 micro-dollars.
    expect(admission).toMatchObject({ admitted: true, reservation: { marginedInput: 1_052, amountMicros: 62_630, state: 'open' } });
    expect(guard.reservedMicros).toBe(62_630);
    expect(Number.isInteger(guard.reservedMicros)).toBe(true);
  });

  it('writes the reserved line before the call is sent (write-ahead)', async () => {
    const guard = makeGuard();
    await guard.admit(request({ callId: 'w1', countedInput: 1_000 }));
    expect(journal.lines).toEqual([expect.objectContaining({ type: 'reserved', callId: 'w1', reservedMicros: 325_250 })]);
  });

  it('refuses the call that would pass $5.00 and sends nothing', async () => {
    const guard = makeGuard(spent(4_600_000));
    // margined 31,500 x $5 + 16,000 x $20 = $0.4775, and $4.60 + $0.4775 > $5.00.
    const admission = await guard.admit(request({ countedInput: 30_000 }));
    expect(admission.admitted).toBe(false);
    expect(admission.admitted ? undefined : admission.record).toMatchObject({ outcome: 'refused-by-budget', costMicros: 0 });
    expect(guard.reservedMicros).toBe(0);
    expect(journal.lines.map((line) => line.type)).toEqual(['settled']);
  });

  it('never lets three parallel admissions together pass $5.00', async () => {
    const guard = makeGuard(spent(3_700_000));
    const results = await Promise.all([1, 2, 3].map(() => guard.admit(request({ kind: 'writer-repair', countedInput: 57_000 }))));
    expect(results.map((result) => result.admitted)).toEqual([true, true, false]);
    expect(guard.spentMicros + guard.reservedMicros).toBeLessThanOrEqual(5_000_000);
  });

  it('refuses an input whose margined count is over the cap, without reserving (BR2.2)', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request({ kind: 'specialist', countedInput: 34_300 }));
    expect(admission.admitted ? undefined : admission.record).toMatchObject({ outcome: 'input-too-large', inputTokens: 34_300 });
    expect(guard.reservedMicros).toBe(0);
  });
});

describe('settlement', () => {
  it('replaces the reservation with the actual cost on a reply (BR1.3)', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request({ kind: 'specialist', agent: 'specialist:votes', countedInput: 1_000 }));
    if (!admission.admitted) throw new Error('expected admission');
    const record = await guard.settle(admission.reservation, {
      outcome: 'ok',
      usage: { inputTokens: 1_000, outputTokens: 500, cacheWriteTokens: 200, cacheReadTokens: 1_000 },
    });
    // 1000 x $2 + 500 x $10 + 200 x $2.50 + 1000 x $0.10 = 2000 + 5000 + 500 + 100.
    expect(record).toMatchObject({ costMicros: 7_600, estimatedCostUsd: 0.0076, outcome: 'ok', model: 'claude-sonnet-5-5', attempt: 1 });
    expect(guard.reservedMicros).toBe(0);
    expect(guard.spentMicros).toBe(7_600);
    expect(journal.lines.map((line) => line.type)).toEqual(['reserved', 'settled']);
  });

  it('books the reported usage of a failed call (BR1.4)', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    const record = await guard.settle(admission.reservation, {
      outcome: 'truncated',
      errorType: 'max_tokens',
      usage: { inputTokens: 100, outputTokens: 16_000, cacheWriteTokens: 0, cacheReadTokens: 0 },
    });
    expect(record.costMicros).toBe(100 * 4 + 16_000 * 20);
  });

  it('books 0 for an HTTP error before any stream (BR1.4)', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    const record = await guard.settle(admission.reservation, { outcome: 'api-error', errorType: 'invalid_request_error', usage: 'none' });
    expect(record.costMicros).toBe(0);
    expect(guard.spentMicros).toBe(0);
  });

  it('books the whole reservation when the usage is unknown (BR1.4)', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    const record = await guard.settle(admission.reservation, { outcome: 'timeout', errorType: 'timeout', usage: 'unknown' });
    expect(record.costMicros).toBe(admission.reservation.amountMicros);
    expect(guard.spentMicros).toBe(admission.reservation.amountMicros);
    expect(guard.reservedMicros).toBe(0);
  });

  it('rebuilds the spend from earlier call records', () => {
    const guard = makeGuard([...spent(1_000_000), ...spent(250_000)]);
    expect(guard.spentMicros).toBe(1_250_000);
    expect(guard.reservedMicros).toBe(0);
  });
});

describe('articleFits', () => {
  it('fits 5 and 6 specialists on an empty budget', () => {
    const guard = makeGuard();
    expect(guard.articleFits(5)).toBe(true);
    expect(guard.articleFits(6)).toBe(true);
  });

  it('does not fit after $1.75 has been spent', () => {
    expect(makeGuard(spent(1_745_000)).articleFits(5)).toBe(true);
    const guard = makeGuard(spent(1_750_000));
    expect(guard.articleFits(5)).toBe(false);
    expect(guard.articleFits(6)).toBe(false);
  });

  it('counts open reservations and changes nothing', async () => {
    // $1.74 spent + $3.255 fits; with a $0.4775 reservation open it does not.
    const guard = makeGuard(spent(1_740_000));
    expect(guard.articleFits(5)).toBe(true);
    await guard.admit(request({ countedInput: 30_000 }));
    const before = { spent: guard.spentMicros, reserved: guard.reservedMicros, lines: journal.lines.length };
    expect(guard.articleFits(5)).toBe(false);
    expect({ spent: guard.spentMicros, reserved: guard.reservedMicros, lines: journal.lines.length }).toEqual(before);
  });
});

describe('monthly limit (BR1.7)', () => {
  it('refuses every later admission once a call settles as monthly-limit', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    await guard.settle(admission.reservation, { outcome: 'monthly-limit', errorType: 'billing_error', usage: 'none' });
    expect(guard.monthlyLimitReached).toBe(true);
    expect(stops).toEqual(['monthly-limit']);
    const later = await guard.admit(request());
    expect(later.admitted ? undefined : later.record.outcome).toBe('monthly-limit');
  });

  it('is rebuilt from an earlier monthly-limit record', async () => {
    const guard = makeGuard([makeCallRecord({ outcome: 'monthly-limit', costMicros: 0 })]);
    expect(guard.monthlyLimitReached).toBe(true);
    expect((await guard.admit(request())).admitted).toBe(false);
  });
});

describe('fail closed', () => {
  it('releases the reservation and turns broken when the reserved line cannot be written', async () => {
    journal.failWhen = (line) => line.type === 'reserved';
    const guard = makeGuard();
    const admission = await guard.admit(request());
    expect(admission.admitted ? undefined : admission.record).toMatchObject({ outcome: 'api-error', errorType: 'journal-write-failed' });
    expect(guard.reservedMicros).toBe(0);
    expect(guard.isBroken).toBe(true);

    journal.failWhen = undefined;
    const later = await guard.admit(request());
    expect(later.admitted ? undefined : later.record).toMatchObject({ outcome: 'api-error', errorType: 'budget-guard-broken' });
  });

  it('turns broken when the settled line cannot be written, keeping the cost booked', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    journal.failWhen = (line) => line.type === 'settled';
    const record = await guard.settle(admission.reservation, { outcome: 'timeout', usage: 'unknown' });
    expect(record.costMicros).toBe(admission.reservation.amountMicros);
    expect(guard.isBroken).toBe(true);
  });

  it('turns broken when a refusal line cannot be written', async () => {
    journal.failWhen = () => true;
    const guard = makeGuard(spent(4_999_000));
    await guard.admit(request());
    expect(guard.isBroken).toBe(true);
  });

  it('does not wedge later tasks when a chain task fails', async () => {
    const guard = makeGuard();
    const admission = await guard.admit(request());
    if (!admission.admitted) throw new Error('expected admission');
    await guard.settle(admission.reservation, { outcome: 'ok', usage: 'none' });
    await expect(guard.settle(admission.reservation, { outcome: 'ok', usage: 'none' })).rejects.toThrow(/not open/);
    expect(guard.isBroken).toBe(true);
    const later = await guard.admit(request());
    expect(later.admitted ? undefined : later.record.errorType).toBe('budget-guard-broken');
  });

  it('records refusals made before admission, such as a failed count', async () => {
    const guard = makeGuard();
    const record = await guard.recordRefusal({ ...request(), outcome: 'count-failed', errorType: 'overloaded_error' });
    expect(record).toMatchObject({ outcome: 'count-failed', errorType: 'overloaded_error', costMicros: 0, model: 'claude-opus-5-5' });
    expect(journal.lines).toEqual([expect.objectContaining({ type: 'settled', outcome: 'count-failed' })]);
  });
});

describe('job deadline (BR2.10, NFR2.1)', () => {
  it('admits a call with exactly 10 minutes left', async () => {
    const guard = makeGuard();
    clock.setNow(clock.now() + 45 * MINUTE);
    expect((await guard.admit(request())).admitted).toBe(true);
  });

  it('refuses within 10 minutes of the deadline with out-of-time and stop reason time-limit', async () => {
    const guard = makeGuard();
    clock.setNow(clock.now() + 45 * MINUTE + 1);
    const admission = await guard.admit(request());
    expect(admission.admitted ? undefined : admission.record.outcome).toBe('out-of-time');
    expect(stops).toEqual(['time-limit']);
  });

  it('tells whether a given time is still left before the deadline', () => {
    const guard = makeGuard();
    expect(guard.hasTimeLeft(55 * MINUTE)).toBe(true);
    clock.setNow(clock.now() + MINUTE);
    expect(guard.hasTimeLeft(55 * MINUTE)).toBe(false);
  });

  it('reports a stop only once per reason', async () => {
    const onStop = vi.fn();
    const guard = new BudgetGuard({ prices: makePriceTable(), journal, clock, deadline: clock.now(), onStop });
    await guard.admit(request());
    await guard.admit(request());
    expect(onStop).toHaveBeenCalledTimes(1);
  });
});
