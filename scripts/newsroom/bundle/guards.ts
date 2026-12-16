/**
 * @module scripts/newsroom/bundle/guards
 * @description Type guards for every file of the bundle contract (BR5.1,
 * entities.md). Collect runs them before it writes a file and U4 runs them
 * when it reads one, so both sides check the same rules: the version, the
 * required fields, the enum values, non-negative counts, the count sums and
 * the `dokId` pattern (NFR5.4).
 */

import {
  CONTEXT_FILE_NAMES,
  CONTEXT_SOURCE_NAMES,
  CONTEXT_STATUSES,
  DIGEST_MAX_CHARS,
  DOCUMENT_SET_TOKEN_BUDGET,
  DOCUMENT_TYPES,
  DOK_ID_PATTERN,
  ELECTION_SET_TYPE,
  documentSetFile,
  type BundleDocument,
  type CombinedDocumentSet,
  type ContextFile,
  type ContextSource,
  type DataBundle,
  type DocumentRef,
  type DocumentSet,
  type DocumentSetEntry,
  type ElectionContext,
  type ElectionEntry,
  type PartyResult,
  type ResultSummary,
  type RunWindow,
  type SourceFile,
} from './types.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const RELATIVE_FILE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+)+$/;

/** True for a plain object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True for an integer at or above 0. */
export function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** True for a valid calendar date written YYYY-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isDateTime(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function isHttpsUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://');
}

function isOptional(value: unknown, check: (inner: unknown) => boolean): boolean {
  return value === undefined || check(value);
}

/** True for a `dokId` that may be used anywhere (NFR5.4). */
export function isDokId(value: unknown): value is string {
  return typeof value === 'string' && DOK_ID_PATTERN.test(value);
}

/** True for a window with start <= end < basisDate. */
export function isRunWindow(value: unknown): value is RunWindow {
  if (!isRecord(value)) return false;
  const { start, end, basisDate } = value;
  return isIsoDate(start) && isIsoDate(end) && isIsoDate(basisDate) && start <= end && end < basisDate;
}

export function isBundleDocument(value: unknown): value is BundleDocument {
  if (!isRecord(value)) return false;
  return isDokId(value.dokId)
    && typeof value.title === 'string'
    && isIsoDate(value.published)
    && isOptional(value.organ, (inner) => typeof inner === 'string')
    && isOptional(value.authors, isStringList)
    && isOptional(value.dates, isStringList)
    && isCount(value.significance)
    && isStringList(value.significanceParts)
    && typeof value.summary === 'string'
    && isOptional(value.fullTextExcerpt, (inner) => typeof inner === 'string')
    && isHttpsUrl(value.sourceUrl);
}

export function isDocumentRef(value: unknown): value is DocumentRef {
  return isRecord(value) && isDokId(value.dokId) && typeof value.title === 'string' && isHttpsUrl(value.sourceUrl);
}

function hasValidSetBody(value: Record<string, unknown>): boolean {
  const { included, leftOut } = value;
  return value.bundleVersion === 1
    && isCount(value.foundCount)
    && Array.isArray(included) && included.every(isBundleDocument)
    && Array.isArray(leftOut) && leftOut.every(isDocumentRef)
    && value.foundCount === included.length + leftOut.length
    && isCount(value.estimatedTokens)
    && value.estimatedTokens <= DOCUMENT_SET_TOKEN_BUDGET;
}

export function isDocumentSet(value: unknown): value is DocumentSet {
  return isRecord(value)
    && isOneOf(DOCUMENT_TYPES, value.documentType)
    && value.folder === value.documentType
    && hasValidSetBody(value);
}

export function isCombinedDocumentSet(value: unknown): value is CombinedDocumentSet {
  return isRecord(value)
    && value.documentType === ELECTION_SET_TYPE
    && value.folder === ELECTION_SET_TYPE
    && hasValidSetBody(value);
}

export function isDocumentSetEntry(value: unknown): value is DocumentSetEntry {
  if (!isRecord(value) || !isOneOf(DOCUMENT_TYPES, value.documentType)) return false;
  return value.file === documentSetFile(value.documentType)
    && isCount(value.foundCount)
    && isCount(value.includedCount)
    && isCount(value.leftOutCount)
    && value.foundCount === value.includedCount + value.leftOutCount
    && typeof value.truncated === 'boolean'
    && typeof value.sha256 === 'string' && SHA256.test(value.sha256);
}

export function isContextSource(value: unknown): value is ContextSource {
  return isRecord(value)
    && isOneOf(CONTEXT_SOURCE_NAMES, value.name)
    && isOneOf(CONTEXT_STATUSES, value.status)
    && isOptional(value.file, (inner) => typeof inner === 'string' && RELATIVE_FILE.test(inner))
    && isOptional(value.errorType, (inner) => typeof inner === 'string')
    && isDateTime(value.fetchedAt);
}

export function isContextFile(value: unknown): value is ContextFile {
  return isRecord(value)
    && value.bundleVersion === 1
    && isOneOf(CONTEXT_FILE_NAMES, value.name)
    && isDateTime(value.fetchedAt)
    && isStringList(value.sourceUrls)
    && typeof value.digest === 'string' && value.digest.length <= DIGEST_MAX_CHARS
    && 'raw' in value;
}

function isSourceFile(value: unknown): value is SourceFile {
  return isRecord(value)
    && isHttpsUrl(value.url)
    && isOptional(value.pageUrl, isHttpsUrl)
    && typeof value.file === 'string' && RELATIVE_FILE.test(value.file)
    && typeof value.sha256 === 'string' && SHA256.test(value.sha256)
    && isDateTime(value.fetchedAt);
}

function isPartyResult(value: unknown): value is PartyResult {
  return isRecord(value)
    && typeof value.party === 'string' && value.party.length > 0
    && typeof value.voteShare === 'number' && Number.isFinite(value.voteShare) && value.voteShare >= 0
    && isOptional(value.voteShareChange, Number.isFinite)
    && isCount(value.seats)
    && typeof value.seatChange === 'number' && Number.isInteger(value.seatChange);
}

export function isResultSummary(value: unknown): value is ResultSummary {
  return isRecord(value)
    && value.bundleVersion === 1
    && isIsoDate(value.electionDay)
    && Array.isArray(value.parties) && value.parties.length > 0 && value.parties.every(isPartyResult)
    && isOptional(value.turnout, Number.isFinite)
    && isOptional(value.turnoutChange, Number.isFinite)
    && typeof value.sourceFile === 'string' && RELATIVE_FILE.test(value.sourceFile);
}

export function isElectionContext(value: unknown): value is ElectionContext {
  return isRecord(value)
    && value.bundleVersion === 1
    && isIsoDate(value.electionDay)
    && Array.isArray(value.resultFiles) && value.resultFiles.every(isSourceFile)
    && Array.isArray(value.formationDocuments) && value.formationDocuments.every(isBundleDocument)
    && isCombinedDocumentSet(value.documentsSinceElection)
    && isCount(value.estimatedTokens)
    && value.estimatedTokens <= DOCUMENT_SET_TOKEN_BUDGET;
}

function isElectionEntry(value: unknown): value is ElectionEntry {
  return isRecord(value)
    && isIsoDate(value.electionDay)
    && typeof value.file === 'string' && RELATIVE_FILE.test(value.file)
    && isOptional(value.resultSummaryFile, (inner) => typeof inner === 'string' && RELATIVE_FILE.test(inner))
    && typeof value.sha256 === 'string' && SHA256.test(value.sha256);
}

function hasSetsInFixedOrder(value: unknown): boolean {
  return Array.isArray(value)
    && value.length === DOCUMENT_TYPES.length
    && value.every((entry, index) => isDocumentSetEntry(entry) && entry.documentType === DOCUMENT_TYPES[index]);
}

export function isDataBundle(value: unknown): value is DataBundle {
  if (!isRecord(value) || typeof value.electionMode !== 'boolean') return false;
  const electionMatches = value.electionMode ? isElectionEntry(value.election) : value.election === undefined;
  return value.bundleVersion === 1
    && typeof value.bundleId === 'string' && value.bundleId.length > 0
    && isIsoDate(value.runDate)
    && isRunWindow(value.window)
    && hasSetsInFixedOrder(value.documentSets)
    && Array.isArray(value.contextSources) && value.contextSources.every(isContextSource)
    && electionMatches
    && isDateTime(value.createdAt);
}
