/**
 * @module scripts/newsroom/analyse/outcome
 * @description How each planned article ended, as `articles` in the run log
 * holds it (US-0207, U4: BR4.7, NFR8.1, NFR8.2). The publish job (U5) reads
 * the outcomes through {@link readArticleOutcomes}, so this module imports no
 * other part of analyse and nothing of the Claude client.
 */

import { EVIDENCE_FILE } from '../../article-feed/evidence.js';
import { isCount, isRecord } from '../bundle/guards.js';
import { DOCUMENT_TYPES, ELECTION_SET_TYPE } from '../bundle/types.js';
import { isReviewList, type ReviewOutcome } from '../review/outcome.js';
import { redactString } from '../run-log/redact.js';
import { OUTCOMES, type Outcome, type RunLogRecord } from '../shared/types.js';
import { SWEDISH_ARTICLE_FILE, oneLine } from '../translate/types.js';

/** The types of article: the four document types, and the election's one article. */
export const ARTICLE_TYPES = [...DOCUMENT_TYPES, ELECTION_SET_TYPE] as const;
export type ArticleType = (typeof ARTICLE_TYPES)[number];

/** The specialist roles, in the order they are started and reported. */
export const ROLE_IDS = ['documents', 'votes-coalitions', 'economy', 'outlook-risks', 'stakeholders', 'election'] as const;
export type RoleId = (typeof ROLE_IDS)[number];

/** Why a specialist gave no handoff. */
export const SPECIALIST_FAILURES = ['call-failed', 'empty-reply', 'invalid-handoff'] as const;
export type SpecialistFailure = (typeof SPECIALIST_FAILURES)[number];

/** The gate's checks, in the order their failures are reported (BR3.6). */
export const GATE_CHECKS = ['reply', 'assembly', 'length', 'no-stubs', 'executive-brief', 'validate-article', 'english-only'] as const;
export type GateCheck = (typeof GATE_CHECKS)[number];

/** Why an article was not started, and why one that was started is not published (BR4.5). */
export const SKIP_REASONS = ['cost', 'monthly-limit', 'time-limit', 'nothing-to-read'] as const;
export const DROP_REASONS = ['too-few-specialists', 'writer-failed', 'gate-failed', 'translation-failed'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];
export type DropReason = (typeof DROP_REASONS)[number];

const TRANSLATION_FAILURES = ['too-long', 'call-failed', 'check-failed'] as const;

/** The assembled English article's file name. */
export const ARTICLE_FILE = 'article.md';

/** Maximum sizes, in characters or items. */
export const MAX_DETAIL_CHARS = 200;
export const MAX_TITLE_CHARS = 200;
export const MAX_MESSAGE_CHARS = 300;
export const MAX_GATE_FAILURES = 30;
const MAX_ID_CHARS = 100;
const MAX_MISMATCH_LINES = 51;
const MAX_FILES = 30;

/** Whether one specialist answered, and if not, why. */
export interface SpecialistOutcome {
  roleId: RoleId;
  status: 'answered' | 'failed';
  /** Present exactly when failed. */
  failure?: SpecialistFailure;
  /** The call's outcome, or the first thing wrong with the reply. */
  detail?: string;
}

/** One line the writer can act on. */
export interface GateFailure {
  check: GateCheck;
  message: string;
}

/** The outcome of checking one attempt. */
export interface GateResult {
  attempt: 1 | 2;
  /** True exactly when there is no failure. */
  passed: boolean;
  failures: GateFailure[];
  /** Failures beyond the first {@link MAX_GATE_FAILURES}. */
  leftOut: number;
}

/** The translator's result as the run log keeps it. */
export interface TranslationSummary {
  ok: boolean;
  attempts: 0 | 1 | 2;
  reason?: (typeof TRANSLATION_FAILURES)[number];
  callOutcome?: Outcome;
  mismatches?: string[];
}

/** How one planned article ended. */
export interface ArticleOutcome {
  articleId: string;
  documentType: ArticleType;
  status: 'ready' | 'skipped' | 'dropped';
  /** Present exactly when the article is not ready. */
  reason?: SkipReason | DropReason;
  detail?: string;
  /** Present when ready: the folder in the run folder, and every file to publish from it. */
  folder?: string;
  files?: string[];
  /** The English title, when one was written. */
  title?: string;
  /** Words in the writer's own text. */
  words?: number;
  specialists: SpecialistOutcome[];
  gate: GateResult[];
  translation?: TranslationSummary;
  /** Present exactly when ready: one review of each reviewer (US-0209). */
  reviews?: ReviewOutcome[];
}

/** One line of text from a reply or an error: redacted first, then cut. */
export function outcomeText(text: string, max: number = MAX_DETAIL_CHARS): string {
  return oneLine(redactString(text), max);
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value !== '' && value.length <= max;
}

function isListOf(value: unknown, max: number, check: (item: unknown) => boolean): value is unknown[] {
  return Array.isArray(value) && value.length <= max && value.every(check);
}

function isSpecialistOutcome(value: unknown): value is SpecialistOutcome {
  return isRecord(value)
    && isOneOf(ROLE_IDS, value.roleId)
    && (value.status === 'failed' ? isOneOf(SPECIALIST_FAILURES, value.failure) : value.status === 'answered' && value.failure === undefined)
    && (value.detail === undefined || isText(value.detail, MAX_DETAIL_CHARS));
}

function isGateResult(value: unknown): value is GateResult {
  return isRecord(value)
    && (value.attempt === 1 || value.attempt === 2)
    && isCount(value.leftOut)
    && isListOf(value.failures, MAX_GATE_FAILURES, (item) => (
      isRecord(item) && isOneOf(GATE_CHECKS, item.check) && isText(item.message, MAX_MESSAGE_CHARS)
    ))
    && value.passed === (value.failures.length === 0 && value.leftOut === 0);
}

function isTranslationSummary(value: unknown): value is TranslationSummary {
  return isRecord(value)
    && typeof value.ok === 'boolean'
    && (value.attempts === 0 || value.attempts === 1 || value.attempts === 2)
    && (value.reason === undefined || isOneOf(TRANSLATION_FAILURES, value.reason))
    && (value.callOutcome === undefined || isOneOf(OUTCOMES, value.callOutcome))
    && (value.mismatches === undefined || isListOf(value.mismatches, MAX_MISMATCH_LINES, (line) => isText(line, MAX_DETAIL_CHARS)));
}

const PUBLISHED_FILE = /^(?:documents\/)?[A-Za-z0-9_-]+(?:\.sv)?\.md$/;

/** True for a file name U5 may publish: the evidence, or a text in the folder or its `documents/`, never outside it. */
export function isPublishedFile(value: unknown): value is string {
  return typeof value === 'string' && (value === EVIDENCE_FILE || PUBLISHED_FILE.test(value));
}

/** A ready outcome has everything that is published, and proof that it passed. */
function isReady(value: Record<string, unknown>): boolean {
  const { documentType, folder, files, title, gate, translation } = value;
  return value.reason === undefined
    && folder === `articles/${String(documentType)}`
    && isListOf(files, MAX_FILES, isPublishedFile)
    && files.includes(ARTICLE_FILE)
    && files.includes(SWEDISH_ARTICLE_FILE)
    && files.includes(EVIDENCE_FILE)
    && title !== undefined
    && Array.isArray(gate) && isRecord(gate.at(-1)) && (gate.at(-1) as Record<string, unknown>).passed === true
    && isRecord(translation) && translation.ok === true
    && isReviewList(value.reviews);
}

/** True for a complete outcome with every text and list within its maximum. */
export function isArticleOutcome(value: unknown): value is ArticleOutcome {
  if (!isRecord(value)) return false;
  const { status, reason, detail, title, words, translation } = value;
  const statusFits = (status === 'ready' && isReady(value))
    || (status === 'skipped' && isOneOf(SKIP_REASONS, reason))
    || (status === 'dropped' && isOneOf(DROP_REASONS, reason));
  return statusFits
    && (status === 'ready' || value.reviews === undefined)
    && isText(value.articleId, MAX_ID_CHARS)
    && isOneOf(ARTICLE_TYPES, value.documentType)
    && (detail === undefined || isText(detail, MAX_DETAIL_CHARS))
    && (title === undefined || isText(title, MAX_TITLE_CHARS))
    && (words === undefined || isCount(words))
    && isListOf(value.specialists, ROLE_IDS.length, isSpecialistOutcome)
    && isListOf(value.gate, 2, isGateResult)
    && (translation === undefined || isTranslationSummary(translation));
}

/** An entry of `articles` in the run log fails its guard. */
export class ArticleOutcomeError extends Error {
  override name = 'ArticleOutcomeError';
}

/** The article outcomes of a run log; fails on the first entry that is not valid. */
export function readArticleOutcomes(record: Pick<RunLogRecord, 'articles'>): ArticleOutcome[] {
  return record.articles.map((entry, index) => {
    if (!isArticleOutcome(entry)) throw new ArticleOutcomeError(`run log: articles[${index}] is no valid article outcome`);
    return entry;
  });
}
