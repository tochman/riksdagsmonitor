/**
 * @module scripts/newsroom/collect/election
 * @description The election part of a run started by hand with the election
 * option (US-0208, U2: BR4.1 to BR4.3, FR9.2): the val.se result files kept
 * as downloaded with their sha256 and a parsed seat summary, the government
 * formation documents since election day, and one combined set of the four
 * types since election day. The result summary, the formation documents and
 * the combined set together stay within one specialist's 18,000 tokens.
 * Each part records its source as ok or failed, and a failed part never
 * stops the run.
 */

import { sha256Hex } from '../bundle/readers.js';
import {
  DOCUMENT_SET_TOKEN_BUDGET,
  DOCUMENT_TYPES,
  DOKTYP_BY_TYPE,
  ELECTION_DAY,
  ELECTION_DOCUMENTS_FILE,
  ELECTION_SET_TYPE,
  RESULT_SUMMARY_FILE,
  VALSE_DIR,
  type BundleDocument,
  type CombinedDocumentSet,
  type ContextSource,
  type ContextSourceName,
  type ResultSummary,
  type RunWindow,
  type SourceFile,
} from '../bundle/types.js';
import type { CollectClients } from './clients.js';
import { errorTypeOf } from './context.js';
import {
  DETAILS_CALLS_MAX,
  emptyDetails,
  fetchDetails,
  fillRows,
  rowsInRange,
  type DetailsState,
  type ScoreContext,
  type TypedRow,
} from './documents.js';
import { DETAILS_FETCH_TARGET_TOKENS, estimateTextTokens, fillSet } from './fill.js';
import { FORMATION_DOKTYP, FORMATION_QUERIES, FORMATION_ROWS_PER_QUERY, VALSE_URLS_MAX } from './election-sources.js';
import { projectRows, toBundleDocument } from './projection.js';
import { parseResultSummary } from './result-summary.js';
import type { ElectionFiles } from './write.js';

/** The formation documents' share of the 18,000 tokens, at most. */
export const FORMATION_TOKEN_BUDGET = 3_000;

/** One val.se file as downloaded. */
export interface ValseFile {
  url: string;
  file: string;
  bytes: Uint8Array;
  fetchedAt: string;
}

/** What the election phase has gathered so far; kept when its budget is hit. */
export interface ElectionState {
  valse: ValseFile[];
  summary?: ResultSummary;
  valseError?: string;
  formation: BundleDocument[];
  formationError?: string;
  rows: TypedRow[];
  documentsError?: string;
  details: DetailsState;
  /** Parts that finished; a part not here was cut by the phase budget. */
  done: Set<ContextSourceName>;
}

/** A fresh election state. */
export function emptyElection(): ElectionState {
  return { valse: [], formation: [], rows: [], details: emptyDetails(), done: new Set() };
}

/** The run-folder path of the n-th val.se file. */
export function valseFileName(url: string, index: number): string {
  const last = new URL(url).pathname.split('/').filter((part) => part !== '').pop() ?? 'result';
  return `${VALSE_DIR}/${index + 1}-${last.replace(/[^A-Za-z0-9._-]/g, '_')}`;
}

/** Options of {@link collectElection}. */
export interface ElectionOptions {
  clients: CollectClients;
  window: RunWindow;
  valseUrls: readonly string[];
  scoreContext: ScoreContext;
  /** Gives the time for `fetchedAt`. */
  now: () => string;
  signal?: AbortSignal;
}

async function fetchValse(options: ElectionOptions, state: ElectionState): Promise<void> {
  const urls = options.valseUrls.slice(0, VALSE_URLS_MAX);
  if (urls.length === 0) state.valseError = 'no-valse-address';
  for (const [index, url] of urls.entries()) {
    try {
      const bytes = await options.clients.fetchValse(url);
      const file = valseFileName(url, index);
      state.valse.push({ url, file, bytes, fetchedAt: options.now() });
      const parsed = parseResultSummary(bytes, file);
      if (parsed.ok && state.summary === undefined) state.summary = parsed.summary;
      else if (!parsed.ok) state.valseError ??= 'unparsable';
    } catch (error) {
      state.valseError ??= errorTypeOf(error);
    }
  }
  state.done.add('valse');
}

async function fetchFormation(options: ElectionOptions, state: ElectionState): Promise<void> {
  const found = new Map<string, BundleDocument>();
  let failures = 0;
  for (const sok of FORMATION_QUERIES) {
    try {
      const result = await options.clients.searchDocuments({ doktyp: FORMATION_DOKTYP, from_date: ELECTION_DAY, to_date: options.window.end, limit: FORMATION_ROWS_PER_QUERY, sok });
      for (const row of projectRows(result.rows, 'formation').rows) {
        const doc = toBundleDocument(row.row, undefined, { significance: 0, parts: [] });
        if (doc !== undefined && !found.has(doc.dokId)) found.set(doc.dokId, doc);
      }
    } catch (error) {
      failures += 1;
      state.formationError ??= errorTypeOf(error);
    }
  }
  if (failures < FORMATION_QUERIES.length) state.formationError = undefined;
  state.formation = fillSet([...found.values()], { budget: FORMATION_TOKEN_BUDGET }).included;
  state.done.add('formation');
}

async function fetchDocumentsSinceElection(options: ElectionOptions, state: ElectionState): Promise<void> {
  for (const documentType of DOCUMENT_TYPES) {
    try {
      const result = await options.clients.searchDocuments({ doktyp: DOKTYP_BY_TYPE[documentType], from_date: ELECTION_DAY, to_date: options.window.end, limit: 500 });
      state.rows.push(...rowsInRange(result.rows, documentType, ELECTION_DAY, options.window.end).rows);
    } catch (error) {
      state.documentsError ??= errorTypeOf(error);
    }
  }
  const budget = combinedBudget(state);
  await fetchDetails(options.clients, state.rows, options.scoreContext, state.details, {
    maxCalls: DETAILS_CALLS_MAX,
    targetTokens: Math.round((budget * DETAILS_FETCH_TARGET_TOKENS) / DOCUMENT_SET_TOKEN_BUDGET),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  state.done.add('electionDocuments');
}

/** Gathers the election parts into `state`, in order. */
export async function collectElection(options: ElectionOptions, state: ElectionState): Promise<void> {
  await fetchValse(options, state);
  await fetchFormation(options, state);
  await fetchDocumentsSinceElection(options, state);
}

function summaryTokens(state: ElectionState): number {
  return state.summary === undefined ? 0 : estimateTextTokens(JSON.stringify(state.summary));
}

function formationTokens(state: ElectionState): number {
  return state.formation.reduce((sum, doc) => sum + estimateTextTokens(JSON.stringify(doc)), 0);
}

/** What is left of the 18,000 tokens for the combined set. */
export function combinedBudget(state: ElectionState): number {
  return Math.max(0, DOCUMENT_SET_TOKEN_BUDGET - summaryTokens(state) - formationTokens(state));
}

function sourceOf(name: ContextSourceName, state: ElectionState, error: string | undefined, file: string, fetchedAt: string): ContextSource {
  if (!state.done.has(name)) return { name, status: 'failed', errorType: 'phase-budget', fetchedAt };
  if (error !== undefined) return { name, status: 'failed', errorType: error, fetchedAt };
  return { name, status: 'ok', file, fetchedAt };
}

/** The election files and sources from what `state` holds. */
export function electionOutput(state: ElectionState, scoreContext: ScoreContext, fetchedAt: string): { files: ElectionFiles; sources: ContextSource[] } {
  const filled = fillRows(state.rows, state.details, scoreContext, combinedBudget(state));
  const combined: CombinedDocumentSet = {
    bundleVersion: 1,
    documentType: ELECTION_SET_TYPE,
    folder: ELECTION_SET_TYPE,
    foundCount: filled.included.length + filled.leftOut.length,
    included: filled.included,
    leftOut: filled.leftOut,
    estimatedTokens: filled.estimatedTokens,
  };
  const resultFiles: SourceFile[] = state.valse.map((file) => ({ url: file.url, file: file.file, sha256: sha256Hex(file.bytes), fetchedAt: file.fetchedAt }));
  const files: ElectionFiles = {
    context: {
      bundleVersion: 1,
      electionDay: ELECTION_DAY,
      resultFiles,
      formationDocuments: state.formation,
      documentsSinceElection: combined,
      estimatedTokens: summaryTokens(state) + formationTokens(state) + combined.estimatedTokens,
    },
    rawFiles: state.valse.map((file) => ({ file: file.file, bytes: file.bytes })),
  };
  if (state.summary !== undefined) files.summary = state.summary;
  const valseError = state.summary === undefined ? state.valseError ?? 'unparsable' : undefined;
  return {
    files,
    sources: [
      sourceOf('valse', state, valseError, RESULT_SUMMARY_FILE, fetchedAt),
      sourceOf('formation', state, state.formationError, ELECTION_DOCUMENTS_FILE, fetchedAt),
      sourceOf('electionDocuments', state, state.documentsError, ELECTION_DOCUMENTS_FILE, fetchedAt),
    ],
  };
}

/** The election sources of a run that stopped before the election phase. */
export function skippedElectionSources(fetchedAt: string): ContextSource[] {
  return (['valse', 'formation', 'electionDocuments'] as const).map((name) => ({ name, status: 'skipped', fetchedAt }));
}
