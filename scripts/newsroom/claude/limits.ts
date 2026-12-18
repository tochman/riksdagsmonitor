/**
 * @module scripts/newsroom/claude/limits
 * @description Fixed model, input cap, max_tokens and effort per Claude call
 * kind (BR2.1, NFR7.3), plus the run's ceiling and time limits. Changed only
 * through a reviewed pull request; `prices.contract.test.ts` checks that the
 * article worst case still fits the ceiling (NFR1.3).
 */

import type { CallKind, CallKindLimit } from '../shared/types.js';

/**
 * Limits per call kind (Functional Design Q1, NFR Requirements Q2). What the
 * model thinks counts within `maxOutputTokens`. With effort high the writer
 * thought so long over a week's documents that its first answer was cut off,
 * for both articles of the run of 2026-12-15. With effort medium 16,000 still
 * cut off two of the five election runs up to 2026-12-17. The reviewers never share the
 * writer's model, and the source reviewer's cap holds its whole material,
 * which is never cut (US-0209). The specialist's cap holds a full document set
 * at the 2.2 characters per token that committee reports were counted at on
 * 2026-12-17, when 30,000 refused two specialists.
 */
export const CALL_KIND_LIMITS: Readonly<Record<CallKind, Readonly<CallKindLimit>>> = Object.freeze({
  specialist: Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 36_000, maxOutputTokens: 6_000, effort: 'medium' }),
  writer: Object.freeze({ model: 'claude-opus-5-5', maxInputTokens: 40_000, maxOutputTokens: 20_000, effort: 'medium' }),
  'writer-repair': Object.freeze({ model: 'claude-opus-5-5', maxInputTokens: 60_000, maxOutputTokens: 20_000, effort: 'medium' }),
  translation: Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 18_000, maxOutputTokens: 20_000, effort: 'low' }),
  'translation-repair': Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 40_000, maxOutputTokens: 20_000, effort: 'low' }),
  'cold-review': Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 18_000, maxOutputTokens: 6_000, effort: 'medium' }),
  'source-review': Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 70_000, maxOutputTokens: 8_000, effort: 'medium' }),
  correction: Object.freeze({ model: 'claude-opus-5-5', maxInputTokens: 60_000, maxOutputTokens: 8_000, effort: 'medium' }),
  'weekly-review': Object.freeze({ model: 'claude-sonnet-5-5', maxInputTokens: 160_000, maxOutputTokens: 8_000, effort: 'medium' }),
});

/** The run's ceiling: $5.00 in micro-dollars (BR1.1). */
export const CEILING_MICROS = 5_000_000;

/** The weekly review's own ceiling: $0.50 a run (US-0209: NFR2). */
export const WEEKLY_CEILING_MICROS = 500_000;

/** Hard wall-clock limit of one call, stream included (NFR2.2). */
export const CALL_TIMEOUT_MS = 10 * 60 * 1000;

/** Wall-clock limit of one token-count request (NFR2.3). */
export const COUNT_TIMEOUT_MS = 30 * 1000;

/** A job's deadline after its start; the job timeout is 60 minutes (BR2.10). */
export const JOB_DEADLINE_MS = 55 * 60 * 1000;

/** First try plus at most two retries (BR2.3). */
export const MAX_ATTEMPTS = 3;

/** Longest backoff wait before a retry (BR2.3). */
export const MAX_BACKOFF_MS = 30 * 1000;
