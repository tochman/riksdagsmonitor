/**
 * @module supabase/functions/_shared/ops/signals
 * @description OpsSignals (NFR9): records sign-in and sign-up outcomes (U1)
 * and checkout, payment and subscription-status outcomes (U6) as
 * `SignalEvent`s (kind, outcome, time; never an email, token, customer id
 * or amount) in the
 * `signal_events` table, computes success, failure and error rates over a
 * window, decides when the error rate is over the threshold, and serves the
 * bearer-protected `ops-health` report. A signal store outage is logged and
 * never breaks sign-in.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ERROR_CODES,
  errorMessage,
  errorResult,
  jsonResult,
  methodNotAllowed,
  type HttpResult,
  type IncomingRequest,
  type Logger,
} from '../http.ts';

/**
 * Signal kinds. U1 records the sign-in kinds; U6 adds `checkout`, `payment`
 * and `subscription_status` (migration `20261205000001_billing.sql`); U7
 * adds `email` (each send) and `alert` (each saved-search digest)
 * (migration `20261206000001_email_alerts.sql`).
 */
export const SIGNAL_KINDS = [
  'sign_in_link',
  'sign_in',
  'sign_up',
  'session_refresh',
  'checkout',
  'payment',
  'subscription_status',
  'email',
  'alert',
] as const;
export const SIGNAL_OUTCOMES = ['success', 'failure', 'error'] as const;

export type SignalKind = (typeof SIGNAL_KINDS)[number];
export type SignalOutcome = (typeof SIGNAL_OUTCOMES)[number];

export interface SignalEvent {
  kind: SignalKind;
  outcome: SignalOutcome;
  at: Date;
}

export interface SignalStore {
  insert(event: SignalEvent): Promise<void>;
  listSince(since: Date): Promise<SignalEvent[]>;
}

function isSignalKind(value: string): value is SignalKind {
  return (SIGNAL_KINDS as readonly string[]).includes(value);
}

function isSignalOutcome(value: string): value is SignalOutcome {
  return (SIGNAL_OUTCOMES as readonly string[]).includes(value);
}

export async function recordSignal(
  store: SignalStore,
  input: { kind: string; outcome: string },
  deps: { now: () => Date; logger: Logger },
): Promise<boolean> {
  if (!isSignalKind(input.kind)) throw new RangeError(`Unknown signal kind: ${input.kind}`);
  if (!isSignalOutcome(input.outcome)) throw new RangeError(`Unknown signal outcome: ${input.outcome}`);
  try {
    await store.insert({ kind: input.kind, outcome: input.outcome, at: deps.now() });
    return true;
  } catch (error) {
    deps.logger.error('signal_store_failed', { kind: input.kind, outcome: input.outcome, reason: errorMessage(error) });
    return false;
  }
}

export interface SignalRates {
  total: number;
  successes: number;
  failures: number;
  errors: number;
  successRate: number;
  failureRate: number;
  errorRate: number;
}

/**
 * Success, failure and error rates over the window ending at `now`
 * (inclusive at both ends). Events outside the window are ignored; with no
 * events every rate is 0.
 */
export function computeRates(events: SignalEvent[], window: { now: Date; windowMinutes: number }): SignalRates {
  const end = window.now.getTime();
  const start = end - window.windowMinutes * 60_000;
  const counts = { success: 0, failure: 0, error: 0 };
  for (const event of events) {
    const at = event.at.getTime();
    if (at >= start && at <= end) counts[event.outcome] += 1;
  }
  const total = counts.success + counts.failure + counts.error;
  const rate = (count: number): number => (total === 0 ? 0 : count / total);
  return {
    total,
    successes: counts.success,
    failures: counts.failure,
    errors: counts.error,
    successRate: rate(counts.success),
    failureRate: rate(counts.failure),
    errorRate: rate(counts.error),
  };
}

/** Alerts only when the error rate is strictly above the threshold. */
export function evaluateAlert(rates: SignalRates, threshold: number): boolean {
  return rates.total > 0 && rates.errorRate > threshold;
}

/** 5% over 60 minutes until the maintainer sets another value [assumption]. */
const DEFAULT_ERROR_RATE_THRESHOLD = 0.05;

/** Reads `SIGNAL_ERROR_RATE_THRESHOLD` (a fraction 0–1); invalid values use the default. */
export function parseErrorRateThreshold(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_ERROR_RATE_THRESHOLD;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1) return DEFAULT_ERROR_RATE_THRESHOLD;
  return value;
}

export interface OpsHealthDeps {
  signals: SignalStore;
  logger: Logger;
  now: () => Date;
  config: { healthToken: string; errorRateThreshold: number; windowMinutes: number };
}

/**
 * Compares in time independent of where the strings first differ. Also used
 * by the Stripe webhook signature check (U6).
 */
export function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function hasHealthToken(authorization: string | null, healthToken: string): boolean {
  if (healthToken === '' || !authorization?.startsWith('Bearer ')) return false;
  return timingSafeEqual(authorization.slice('Bearer '.length), healthToken);
}

/**
 * `GET /api/ops-health` with `Authorization: Bearer <OPS_HEALTH_TOKEN>`.
 * Reports the rates over the window and logs an error-level
 * `ops_alert_error_rate` line when the error rate is over the threshold, so
 * log-based alerting can page the maintainer.
 */
export async function handleOpsHealth(request: IncomingRequest, deps: OpsHealthDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  if (!hasHealthToken(request.headers.get('Authorization'), deps.config.healthToken)) {
    return errorResult(401, ERROR_CODES.unauthorized, [['WWW-Authenticate', 'Bearer']]);
  }
  const { windowMinutes, errorRateThreshold: threshold } = deps.config;
  const now = deps.now();
  let events: SignalEvent[];
  try {
    events = await deps.signals.listSince(new Date(now.getTime() - windowMinutes * 60_000));
  } catch (error) {
    deps.logger.error('ops_health_signals_unavailable', { reason: errorMessage(error) });
    return errorResult(503, ERROR_CODES.signalsUnavailable);
  }
  const rates = computeRates(events, { now, windowMinutes });
  const alert = evaluateAlert(rates, threshold);
  if (alert) {
    deps.logger.error('ops_alert_error_rate', { errorRate: rates.errorRate, threshold, windowMinutes, total: rates.total });
  }
  return jsonResult(200, { windowMinutes, threshold, ...rates, alert });
}

interface SupabaseQueryError {
  message: string;
}

interface SignalRow {
  kind: string;
  outcome: string;
  at: string;
}

export interface SupabaseSignalDbLike {
  from(table: 'signal_events'): {
    insert(row: SignalRow): PromiseLike<{ error: SupabaseQueryError | null }>;
    select(columns: string): {
      gte(column: string, value: string): PromiseLike<{ data: SignalRow[] | null; error: SupabaseQueryError | null }>;
    };
  };
}

export function createSupabaseSignalStore(db: SupabaseSignalDbLike): SignalStore {
  return {
    async insert(event) {
      const { error } = await db.from('signal_events').insert({
        kind: event.kind,
        outcome: event.outcome,
        at: event.at.toISOString(),
      });
      if (error) throw new Error(error.message);
    },
    async listSince(since) {
      const { data, error } = await db.from('signal_events').select('kind, outcome, at').gte('at', since.toISOString());
      if (error) throw new Error(error.message);
      const events: SignalEvent[] = [];
      for (const row of data ?? []) {
        if (isSignalKind(row.kind) && isSignalOutcome(row.outcome)) {
          events.push({ kind: row.kind, outcome: row.outcome, at: new Date(row.at) });
        }
      }
      return events;
    },
  };
}
