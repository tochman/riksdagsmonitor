/**
 * @module scripts/newsroom/shared/types
 * @description Value types shared by the newsroom's Claude gateway, budget
 * guard and run log (US-0207, unit U1). The enum value lists are exported as
 * constant arrays so the type guards check against the same lists the types
 * are derived from.
 */

/** The kinds of Claude call, each with fixed limits (BR2.1); the last four are the reviews and the writer's answer to them (US-0209). */
export const CALL_KINDS = [
  'specialist',
  'writer',
  'writer-repair',
  'translation',
  'translation-repair',
  'cold-review',
  'source-review',
  'correction',
  'weekly-review',
] as const;
export type CallKind = (typeof CALL_KINDS)[number];

/** The two priced models the newsroom may call (BR2.6, BR2.8). */
export const MODEL_IDS = ['claude-sonnet-5-5', 'claude-opus-5-5'] as const;
export type ModelId = (typeof MODEL_IDS)[number];

/** Effort levels used by the call kinds (NFR7.3). */
export const EFFORTS = ['low', 'medium', 'high'] as const;
export type Effort = (typeof EFFORTS)[number];

/** How one call or retry ended (entities.md CallRecord.outcome). */
export const OUTCOMES = [
  'ok',
  'refused-by-budget',
  'input-too-large',
  'count-failed',
  'out-of-time',
  'truncated',
  'refusal',
  'api-error',
  'timeout',
  'monthly-limit',
] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Why a run stopped making AI calls; set once, never reset (BR3.3). */
export const STOP_REASONS = [
  'none',
  'mcp-unavailable',
  'no-new-documents',
  'budget-too-small',
  'monthly-limit',
  'time-limit',
  'rerun-refused',
] as const;
export type StopReason = (typeof STOP_REASONS)[number];

/** How the run was started. */
export const RUN_MODES = ['scheduled', 'manual', 'election'] as const;
export type RunMode = (typeof RUN_MODES)[number];

/** The three jobs of a newsroom run (FR10.1). */
export const JOB_NAMES = ['collect', 'analyse', 'publish'] as const;
export type JobName = (typeof JOB_NAMES)[number];

/** How a job ended. */
export const JOB_EXITS = ['ok', 'error'] as const;
export type JobExit = (typeof JOB_EXITS)[number];

/** One model's list prices in USD per million tokens. */
export interface ModelPrice {
  inputPerMTok: number;
  outputPerMTok: number;
  /** The 5-minute cache write price. */
  cacheWritePerMTok: number;
  cacheReadPerMTok: number;
}

/** The content of `prices.json` (entities.md PriceTable). */
export interface PriceTable {
  currency: 'USD';
  /** The day the maintainer last checked the prices, as YYYY-MM-DD. */
  checkedOn: string;
  models: Record<string, ModelPrice>;
}

/** Fixed limits of one call kind (entities.md CallKindLimits). */
export interface CallKindLimit {
  model: ModelId;
  maxInputTokens: number;
  /** The max_tokens sent; thinking counts within it. */
  maxOutputTokens: number;
  effort: Effort;
}

/**
 * One Claude call or retry as sent and as billed (FR4.5). Money is kept in
 * integer micro-dollars; `estimatedCostUsd` is the same cost in dollars, a
 * list-price estimate (BR3.5).
 */
export interface CallRecord {
  /** Fresh per attempt, so a retry is never hidden by dedup. */
  callId: string;
  /** Shared by the attempts of one logical call. */
  requestId: string;
  articleId?: string;
  agent: string;
  kind: CallKind;
  model: string;
  /** 1 = first try, 2 and 3 = retries. */
  attempt: number;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  reservedMicros: number;
  costMicros: number;
  estimatedCostUsd: number;
  outcome: Outcome;
  /** API error type or a fixed internal type; never a message body. */
  errorType?: string;
}

/** Journal line appended when a call is admitted, before it is sent. */
export interface ReservedLine {
  type: 'reserved';
  callId: string;
  requestId: string;
  articleId?: string;
  agent: string;
  kind: CallKind;
  model: string;
  attempt: number;
  reservedMicros: number;
}

/** Journal line appended when a call ends, or is refused before admission. */
export type SettledLine = { type: 'settled' } & CallRecord;

/** One line of `call-journal.jsonl` (NFR1.2). */
export type JournalLine = ReservedLine | SettledLine;

/** One job's entry in the run log. */
export interface JobEntry {
  name: JobName;
  started: string;
  finished?: string;
  exit?: JobExit;
  errorType?: string;
}

/** Cost totals of one agent, derived from the call records (BR3.5). */
export interface CostTotal {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  costMicros: number;
  estimatedCostUsd: number;
}

/** Totals derived at every write; never read back as a source (BR3.5). */
export interface RunTotals {
  label: 'list-price estimate';
  byAgent: Record<string, CostTotal>;
  run: CostTotal;
}

/**
 * The content of `run-log.json`, carried across the three jobs. Fields
 * written by other units (window, documentCounts, failedSources) are kept as
 * they are; the index signature carries them through unchanged.
 */
export interface RunLogRecord {
  schemaVersion: 1;
  runId: string;
  mode: RunMode;
  stopReason: StopReason;
  callRecords: CallRecord[];
  /** Shape owned by U4; carried unchanged by U1. */
  articles: unknown[];
  jobs: JobEntry[];
  /** One-line notes, such as `journal-torn-line`. */
  notes: string[];
  totals?: RunTotals;
  [field: string]: unknown;
}
