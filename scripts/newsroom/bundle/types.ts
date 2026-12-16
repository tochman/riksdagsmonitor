/**
 * @module scripts/newsroom/bundle/types
 * @description The versioned bundle contract between collect (U2) and analyse
 * (U4): `bundle.json` and the set, context and election files it indexes
 * (entities.md, ADR-004). The enum value lists are constant arrays shared by
 * the types and the guards, and the file names come only from the fixed
 * table below (NFR5.4).
 */

/** The only bundle version this code writes and reads (BR5.1). */
export const BUNDLE_VERSION = 1;

/** The four document types, in the fixed collection order (BR2.1). */
export const DOCUMENT_TYPES = ['propositions', 'motions', 'committeeReports', 'interpellations'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** The Riksdag `doktyp` of each type, as `search_dokument` takes it. */
export const DOKTYP_BY_TYPE: Readonly<Record<DocumentType, string>> = Object.freeze({
  propositions: 'prop',
  motions: 'mot',
  committeeReports: 'bet',
  interpellations: 'ip',
});

/** The type and folder of the election run's combined set (BR4.3). */
export const ELECTION_SET_TYPE = 'election-cycle';

/** Every context source the bundle records (entities.md ContextSource). */
export const CONTEXT_SOURCE_NAMES = ['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe', 'valse', 'formation', 'electionDocuments'] as const;
export type ContextSourceName = (typeof CONTEXT_SOURCE_NAMES)[number];

/** The sources written as `context/<name>.json`, in the fixed reading order. */
export const CONTEXT_FILE_NAMES = ['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe'] as const;
export type ContextFileName = (typeof CONTEXT_FILE_NAMES)[number];

/** How fetching a context source went. */
export const CONTEXT_STATUSES = ['ok', 'failed', 'skipped'] as const;
export type ContextStatus = (typeof CONTEXT_STATUSES)[number];

/**
 * The parts of one specialist's input, in estimated tokens (BR2.6). U2 owns
 * the context digests and the document set; U4 owns the role guide and its
 * instructions. Pinned against U1's cap by `input-budget.contract.test.ts`.
 */
export const SPECIALIST_INPUT_BUDGET = Object.freeze({
  roleGuide: 4_000,
  contextDigests: 5_000,
  documentSet: 18_000,
  instructions: 1_571,
});

/** A document set's estimated-token budget (BR2.2). */
export const DOCUMENT_SET_TOKEN_BUDGET = SPECIALIST_INPUT_BUDGET.documentSet;

/**
 * A context digest's length cap in characters (BR3.4: at most 4,000). Set to
 * 3,000 so five digests stay inside the 5,000-token context part under the
 * same characters / 3 estimate the sets use (5 x 1,000). No specialist reads
 * more than three of the six.
 */
export const DIGEST_MAX_CHARS = 3_000;

/** Election day of the 2026 Riksdag election (BR4.2, BR4.3). */
export const ELECTION_DAY = '2026-09-13';

/** The only shape a `dokId` may have before it is used anywhere (NFR5.4). */
export const DOK_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/** File names in the run folder; nothing else is ever written (NFR5.4). */
export const BUNDLE_FILE = 'bundle.json';
export const ELECTION_DIR = 'election-cycle';
export const ELECTION_DOCUMENTS_FILE = 'election-cycle/documents.json';
export const RESULT_SUMMARY_FILE = 'election-cycle/result-summary.json';
export const VALSE_DIR = 'election-cycle/valse';

/** `<type>/documents.json`. */
export function documentSetFile(type: DocumentType): string {
  return `${type}/documents.json`;
}

/** `context/<name>.json`. */
export function contextFile(name: ContextFileName): string {
  return `context/${name}.json`;
}

/** The days whose documents a run covers (BR1.1); dates are YYYY-MM-DD. */
export interface RunWindow {
  start: string;
  end: string;
  /** The run date, or the hand-start date. */
  basisDate: string;
}

/** One document as the specialists read it. */
export interface BundleDocument {
  dokId: string;
  title: string;
  published: string;
  organ?: string;
  authors?: string[];
  /** The steps of its handling, e.g. `Svarsdatum 2026-12-21 (planned)`, in the source's words and order. */
  dates?: string[];
  /** The collector's score (BR2.5). */
  significance: number;
  /** Why it scored as it did, e.g. `committee motion +2`. */
  significanceParts: string[];
  summary: string;
  fullTextExcerpt?: string;
  sourceUrl: string;
}

/** A left-out document, so readers can still see it exists. */
export interface DocumentRef {
  dokId: string;
  title: string;
  sourceUrl: string;
}

/** The documents of one set: one type, or the election's combined set. */
interface DocumentSetBody {
  bundleVersion: 1;
  /** All new documents found; equals included plus left out. */
  foundCount: number;
  included: BundleDocument[];
  leftOut: DocumentRef[];
  estimatedTokens: number;
}

/** The whole content of `<type>/documents.json`. */
export interface DocumentSet extends DocumentSetBody {
  documentType: DocumentType;
  /** Same as documentType; the run subfolder. */
  folder: DocumentType;
}

/** The election run's four types in one fill (BR4.3). */
export interface CombinedDocumentSet extends DocumentSetBody {
  documentType: typeof ELECTION_SET_TYPE;
  folder: typeof ELECTION_SET_TYPE;
}

/** The bundle's index line for one document set. */
export interface DocumentSetEntry {
  documentType: DocumentType;
  file: string;
  foundCount: number;
  includedCount: number;
  leftOutCount: number;
  /** The search returned its 500 limit (BR3.3). */
  truncated: boolean;
  /** Of the set file's bytes. */
  sha256: string;
}

/** One context source and how fetching it went. */
export interface ContextSource {
  name: ContextSourceName;
  status: ContextStatus;
  /** Relative path in the run folder when ok. */
  file?: string;
  /** Short reason when failed; never a response body. */
  errorType?: string;
  fetchedAt: string;
}

/** The whole content of `context/<name>.json`. */
export interface ContextFile {
  bundleVersion: 1;
  name: ContextFileName;
  fetchedAt: string;
  sourceUrls: string[];
  /** Plain text for the specialists, at most 4,000 characters. */
  digest: string;
  /** The client's response, kept for the record; null once dropped by the folder cap. */
  raw: unknown;
}

/** A downloaded file kept as it is. */
export interface SourceFile {
  url: string;
  /** The page with the same content, for readers. */
  pageUrl?: string;
  file: string;
  sha256: string;
  fetchedAt: string;
}

/** One party's row of the election result (BR4.1). */
export interface PartyResult {
  party: string;
  voteShare: number;
  /** In percentage points since the previous election. */
  voteShareChange?: number;
  seats: number;
  seatChange: number;
}

/** The whole content of `election-cycle/result-summary.json`. */
export interface ResultSummary {
  bundleVersion: 1;
  electionDay: string;
  parties: PartyResult[];
  /** Per cent of those entitled to vote, and the change in percentage points. */
  turnout?: number;
  turnoutChange?: number;
  sourceFile: string;
}

/** The whole content of `election-cycle/documents.json`. */
export interface ElectionContext {
  bundleVersion: 1;
  electionDay: string;
  resultFiles: SourceFile[];
  formationDocuments: BundleDocument[];
  documentsSinceElection: CombinedDocumentSet;
  /** Result summary plus formation plus documents; at most 18,000. */
  estimatedTokens: number;
}

/** The bundle's index of the election context. */
export interface ElectionEntry {
  electionDay: string;
  file: string;
  /** Absent when val.se failed. */
  resultSummaryFile?: string;
  sha256: string;
}

/** `bundle.json`: the versioned index U4 reads. */
export interface DataBundle {
  bundleVersion: 1;
  bundleId: string;
  runDate: string;
  window: RunWindow;
  electionMode: boolean;
  /** One per type, in the fixed order; empty sets included. */
  documentSets: DocumentSetEntry[];
  contextSources: ContextSource[];
  election?: ElectionEntry;
  createdAt: string;
}
