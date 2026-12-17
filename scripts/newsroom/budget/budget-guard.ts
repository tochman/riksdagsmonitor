/**
 * @module scripts/newsroom/budget/budget-guard
 * @description The run's $5.00 budget (BR1.1 to BR1.7, NFR1.2, NFR1.4).
 * Every call is admitted only after its worst case is reserved, in one step;
 * reservations and settlements run one at a time on a promise chain, so calls
 * started in parallel can never together pass the ceiling. The guard fails
 * closed: a journal write that fails, or any other throw inside a chain task,
 * turns it `broken`, after which every admission is refused.
 */

import { CALL_KIND_LIMITS, CALL_TIMEOUT_MS, CEILING_MICROS } from '../claude/limits.js';
import {
  type TokenUsage,
  actualCostMicros,
  articleWorstCaseMicros,
  marginedInput,
  microsToUsd,
  reservationMicros,
} from '../claude/prices.js';
import type { JournalWriter } from '../run-log/journal.js';
import type { Clock } from '../shared/clock.js';
import type { CallKind, CallRecord, Outcome, PriceTable, StopReason } from '../shared/types.js';

/** Who a call is for; shared by admission, refusal and the call record. */
export interface CallIdentity {
  /** Fresh per attempt. */
  callId: string;
  /** Shared by the attempts of one logical call. */
  requestId: string;
  agent: string;
  kind: CallKind;
  articleId?: string;
  attempt: number;
}

/** A request to admit one call. */
export interface AdmitRequest extends CallIdentity {
  /** The input tokens the count endpoint reported. */
  countedInput: number;
}

/** The worst case held for one admitted call (entities.md Reservation). */
export interface Reservation extends CallIdentity {
  model: string;
  marginedInput: number;
  amountMicros: number;
  state: 'open' | 'settled' | 'released';
}

/** The result of an admission: a reservation, or the refusal's record. */
export type Admission = { admitted: true; reservation: Reservation } | { admitted: false; record: CallRecord };

/**
 * How a call ended. `usage` is the reported usage, `'none'` for an HTTP
 * error before any stream (books 0), or `'unknown'` for a timeout, lost
 * connection or aborted stream (books the whole reservation) (BR1.4).
 */
export interface Settlement {
  outcome: Outcome;
  errorType?: string;
  usage: TokenUsage | 'none' | 'unknown';
}

/** A refusal recorded before admission, such as a failed count. */
export interface Refusal extends CallIdentity {
  outcome: Outcome;
  errorType?: string;
  inputTokens?: number;
}

/** What the guard needs. */
export interface BudgetGuardOptions {
  prices: PriceTable;
  journal: JournalWriter;
  clock: Clock;
  /** The job's deadline in clock milliseconds (BR2.10). */
  deadline: number;
  /** Call records already in the run log, to rebuild the budget (W1). */
  priorRecords?: readonly CallRecord[];
  ceilingMicros?: number;
  /** Told once per stop reason the guard causes. */
  onStop?: (reason: StopReason) => void;
}

const NO_USAGE: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0 };

/** What a call record holds beyond the call's identity. */
interface RecordFacts {
  model: string;
  outcome: Outcome;
  errorType?: string;
  usage?: TokenUsage;
  reservedMicros?: number;
  costMicros?: number;
}

/** Builds a call record; optional fields are left out when absent. */
function buildRecord(identity: CallIdentity, facts: RecordFacts): CallRecord {
  const { callId, requestId, agent, kind, articleId, attempt } = identity;
  const costMicros = facts.costMicros ?? 0;
  return {
    callId,
    requestId,
    ...(articleId === undefined ? {} : { articleId }),
    agent,
    kind,
    model: facts.model,
    attempt,
    ...(facts.usage ?? NO_USAGE),
    reservedMicros: facts.reservedMicros ?? 0,
    costMicros,
    estimatedCostUsd: microsToUsd(costMicros),
    outcome: facts.outcome,
    ...(facts.errorType === undefined ? {} : { errorType: facts.errorType }),
  };
}

/** The run's budget guard; one per job. */
export class BudgetGuard {
  private readonly options: BudgetGuardOptions;
  private readonly ceiling: number;
  private spent: number;
  private reserved = 0;
  private monthlyLimit: boolean;
  private broken = false;
  private readonly stopsReported = new Set<StopReason>();
  private chain: Promise<void> = Promise.resolve();

  constructor(options: BudgetGuardOptions) {
    this.options = options;
    this.ceiling = options.ceilingMicros ?? CEILING_MICROS;
    const prior = options.priorRecords ?? [];
    this.spent = prior.reduce((sum, record) => sum + record.costMicros, 0);
    this.monthlyLimit = prior.some((record) => record.outcome === 'monthly-limit');
  }

  get spentMicros(): number {
    return this.spent;
  }

  get reservedMicros(): number {
    return this.reserved;
  }

  get monthlyLimitReached(): boolean {
    return this.monthlyLimit;
  }

  get isBroken(): boolean {
    return this.broken;
  }

  /** Whether at least `ms` milliseconds are left before the deadline. */
  hasTimeLeft(ms: number): boolean {
    return this.options.deadline - this.options.clock.now() >= ms;
  }

  /** Whether an article's whole worst case still fits; changes nothing (BR1.5). */
  articleFits(specialistCount: number): boolean {
    return this.spent + this.reserved + articleWorstCaseMicros(specialistCount, this.options.prices) <= this.ceiling;
  }

  /** Admits a call, or refuses it and records why (BR1.1, BR1.2, BR1.7, BR2.2, BR2.10). */
  admit(request: AdmitRequest): Promise<Admission> {
    return this.enqueue(() => this.admitNow(request));
  }

  /** Settles an admitted call and books its cost (BR1.3, BR1.4). */
  settle(reservation: Reservation, settlement: Settlement): Promise<CallRecord> {
    return this.enqueue(() => this.settleNow(reservation, settlement));
  }

  /**
   * Records a call that ended before admission, such as a failed count. An
   * `out-of-time` refusal also reports the stop reason `time-limit` (BR2.10).
   */
  recordRefusal(refusal: Refusal): Promise<CallRecord> {
    return this.enqueue(() => {
      if (refusal.outcome === 'out-of-time') this.reportStop('time-limit');
      return this.refuse(refusal, refusal.outcome, refusal.errorType, refusal.inputTokens);
    });
  }

  /** Runs `task` after every earlier task; a failing task never wedges later ones. */
  private enqueue<T>(task: () => T): Promise<T> {
    const result = this.chain.then(task);
    this.chain = result.then(() => undefined, () => {
      this.broken = true;
    });
    return result;
  }

  private admitNow(request: AdmitRequest): Admission {
    const refused = (outcome: Outcome, errorType?: string, inputTokens?: number): Admission => (
      { admitted: false, record: this.refuse(request, outcome, errorType, inputTokens) }
    );
    if (this.broken) return refused('api-error', 'budget-guard-broken');
    if (this.monthlyLimit) return refused('monthly-limit');
    if (!this.hasTimeLeft(CALL_TIMEOUT_MS)) {
      this.reportStop('time-limit');
      return refused('out-of-time');
    }
    const limit = CALL_KIND_LIMITS[request.kind];
    const margined = marginedInput(request.countedInput);
    if (margined > limit.maxInputTokens) return refused('input-too-large', undefined, request.countedInput);
    const amount = reservationMicros(request.kind, margined, this.options.prices);
    if (this.spent + this.reserved + amount > this.ceiling) return refused('refused-by-budget');

    const { countedInput: _counted, ...identity } = request;
    const reservation: Reservation = { ...identity, model: limit.model, marginedInput: margined, amountMicros: amount, state: 'open' };
    this.reserved += amount;
    try {
      this.options.journal.append({ type: 'reserved', ...identity, model: limit.model, reservedMicros: amount });
    } catch {
      this.reserved -= amount;
      reservation.state = 'released';
      this.broken = true;
      return { admitted: false, record: buildRecord(request, { model: limit.model, outcome: 'api-error', errorType: 'journal-write-failed' }) };
    }
    return { admitted: true, reservation };
  }

  private settleNow(reservation: Reservation, settlement: Settlement): CallRecord {
    if (reservation.state !== 'open') throw new Error(`Reservation ${reservation.callId} is not open`);
    const usage = typeof settlement.usage === 'object' ? settlement.usage : NO_USAGE;
    let cost = 0;
    if (settlement.usage === 'unknown') cost = reservation.amountMicros;
    else if (typeof settlement.usage === 'object') cost = actualCostMicros(reservation.model, usage, this.options.prices);
    reservation.state = settlement.outcome === 'ok' ? 'settled' : 'released';
    this.reserved -= reservation.amountMicros;
    this.spent += cost;
    if (settlement.outcome === 'monthly-limit') {
      this.monthlyLimit = true;
      this.reportStop('monthly-limit');
    }
    const record = buildRecord(reservation, {
      model: reservation.model,
      outcome: settlement.outcome,
      errorType: settlement.errorType,
      usage,
      reservedMicros: reservation.amountMicros,
      costMicros: cost,
    });
    this.appendSettled(record);
    return record;
  }

  private refuse(identity: CallIdentity, outcome: Outcome, errorType?: string, inputTokens = 0): CallRecord {
    const model = CALL_KIND_LIMITS[identity.kind].model;
    const record = buildRecord(identity, { model, outcome, errorType, usage: { ...NO_USAGE, inputTokens } });
    if (!this.broken) this.appendSettled(record);
    return record;
  }

  private appendSettled(record: CallRecord): void {
    try {
      this.options.journal.append({ type: 'settled', ...record });
    } catch {
      this.broken = true;
    }
  }

  private reportStop(reason: StopReason): void {
    if (this.stopsReported.has(reason)) return;
    this.stopsReported.add(reason);
    this.options.onStop?.(reason);
  }
}
