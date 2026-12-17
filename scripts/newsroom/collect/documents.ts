/**
 * @module scripts/newsroom/collect/documents
 * @description The document part of collect (US-0207, U2: BR2.1 to BR2.3,
 * BR2.5, BR3.3, NFR2.4, NFR2.8, NFR3.3, NFR3.4): one date-filtered search
 * per type with one retry, the details calls (4 at a time, at most 50 per
 * type, until the fetched documents reach 27,000 estimated tokens), the score
 * of each document and the fill of its set. A document whose details call
 * failed keeps its metadata; one whose details were never fetched is left
 * out by reference.
 */

import {
  DOCUMENT_TYPES,
  DOKTYP_BY_TYPE,
  type BundleDocument,
  type DocumentRef,
  type DocumentType,
  type RunWindow,
} from '../bundle/types.js';
import type { Clock } from '../shared/clock.js';
import type { CollectClients } from './clients.js';
import { DETAILS_FETCH_TARGET_TOKENS, compareRank, estimateTokens, fillSet, type FillResult } from './fill.js';
import { hasFullText, projectRows, toBundleDocument, toDocumentRef, type ProjectedRow, type SourceRow } from './projection.js';
import { billRefsIn, isCommitteeMotion, isToPrimeMinister, partiesIn, scoreDocument, type Score, type ScoreFacts } from './significance.js';
import type { VoteFact } from './votes.js';

/** Rows asked of one search; reaching it marks the type truncated (BR3.3). */
export const SEARCH_LIMIT = 500;
/** The wait before the one retry of a failed call (NFR3.3). */
export const RETRY_GAP_MS = 20_000;
/** Details calls run at the same time. */
export const DETAILS_CONCURRENCY = 4;
/** Details calls per type, at most; unused calls are not passed on (NFR2.8). */
export const DETAILS_CALLS_MAX = 50;

/** Runs `call`, and once more after 20 seconds if it throws. */
export async function retryOnce<T>(call: () => Promise<T>, clock: Clock): Promise<T> {
  try {
    return await call();
  } catch {
    await clock.sleep(RETRY_GAP_MS);
    return call();
  }
}

/** The short name of a thrown value, for reasons and error types. */
export function errorNameOf(error: unknown): string {
  return error instanceof Error ? error.name : 'non-error';
}

/** One type's search failed twice; the job fails (BR2.4: no empty day is invented). */
export class TypeSearchFailed extends Error {
  override name = 'TypeSearchFailed';
  readonly documentType: DocumentType;
  readonly causeName: string;

  constructor(documentType: DocumentType, causeName: string) {
    super('type search failed');
    this.documentType = documentType;
    this.causeName = causeName;
  }
}

/** A checked row with its document type. */
export interface TypedRow extends ProjectedRow {
  documentType: DocumentType;
}

/** What one type's search gave. */
export interface TypeSearch {
  documentType: DocumentType;
  rows: TypedRow[];
  resultCount: number;
  truncated: boolean;
  notes: string[];
  /** Rows outside the window came back and were dropped (NFR3.6). */
  dateFilterIgnored: boolean;
}

/** The document type of a doktyp, if it is one of the four. */
export function typeOfDoktyp(doktyp: unknown): DocumentType | undefined {
  return DOCUMENT_TYPES.find((type) => DOKTYP_BY_TYPE[type] === doktyp);
}

/**
 * True for a document the Riksdag has only announced. It has a title and no
 * text. Once it is published it gets the date of that day, and is found then.
 */
function isPlanned({ status }: SourceRow): boolean {
  return typeof status === 'string' && status.trim().toLowerCase() === 'planerat';
}

/** Checks rows and keeps those published from `start` to `end`, without the ones that are only planned. */
export function rowsInRange(rows: readonly SourceRow[], documentType: DocumentType, start: string, end: string): { rows: TypedRow[]; notes: string[]; outOfRange: boolean } {
  const projected = projectRows(rows, documentType);
  const inRange = projected.rows.filter((row) => row.published >= start && row.published <= end);
  const kept = inRange.filter(({ row }) => !isPlanned(row));
  return {
    rows: kept.map((row) => ({ ...row, documentType })),
    notes: kept.length < inRange.length ? [...projected.notes, `planned:${documentType}`] : projected.notes,
    outOfRange: inRange.length < projected.rows.length,
  };
}

/** Searches one type for the window, retrying once; throws {@link TypeSearchFailed}. */
export async function searchType(clients: CollectClients, documentType: DocumentType, window: RunWindow, clock: Clock): Promise<TypeSearch> {
  const params = { doktyp: DOKTYP_BY_TYPE[documentType], from_date: window.start, to_date: window.end, limit: SEARCH_LIMIT };
  let result;
  try {
    result = await retryOnce(() => clients.searchDocuments(params), clock);
  } catch (error) {
    throw new TypeSearchFailed(documentType, errorNameOf(error));
  }
  const checked = rowsInRange(result.rows, documentType, window.start, window.end);
  const truncated = result.resultCount >= SEARCH_LIMIT;
  return {
    documentType,
    rows: checked.rows,
    resultCount: result.resultCount,
    truncated,
    notes: truncated ? [...checked.notes, `truncated:${documentType}`] : checked.notes,
    dateFilterIgnored: checked.outOfRange,
  };
}

/** What scoring knows beyond the document itself. */
export interface ScoreContext {
  window: Pick<RunWindow, 'start' | 'end'>;
  /** Government bills of the window, as `2026/27:1`. */
  billRefs: ReadonlySet<string>;
  /** The window's votes by `rm:beteckning`; empty when the votes source failed. */
  votes: ReadonlyMap<string, VoteFact>;
}

function stringOf(row: SourceRow | undefined, key: string): string {
  const value = row?.[key];
  return typeof value === 'string' ? value : '';
}

function listOf(row: SourceRow | undefined, key: string): SourceRow[] {
  const value = row?.[key];
  return Array.isArray(value) ? value.filter((item): item is SourceRow => typeof item === 'object' && item !== null && !Array.isArray(item)) : [];
}

function signerParties(row: SourceRow, details: SourceRow | undefined): string[] {
  const signers = details?.undertecknare;
  if (Array.isArray(signers)) {
    const parties = signers.flatMap((signer: unknown) => {
      if (typeof signer === 'string') return partiesIn(signer);
      if (typeof signer === 'object' && signer !== null && typeof (signer as SourceRow).parti === 'string') return [((signer as SourceRow).parti as string).toUpperCase()];
      return [];
    });
    if (parties.length > 0) return [...new Set(parties)];
  }
  return partiesIn(stringOf(row, 'undertitel'));
}

function treatsBill(row: SourceRow, details: SourceRow | undefined): boolean {
  if (listOf(details, 'relaterade_dokument').some((related) => related.doktyp === 'prop')) return true;
  return billRefsIn(`${stringOf(row, 'titel')} ${stringOf(row, 'sammanfattning')}`).length > 0;
}

function answeredInWindow(details: SourceRow | undefined, window: ScoreContext['window']): boolean {
  return listOf(details, 'aktiviteter').some((activity) => {
    const date = stringOf(activity, 'datum').slice(0, 10);
    return /svar/i.test(stringOf(activity, 'namn')) && date >= window.start && date <= window.end;
  });
}

/** The facts a document is scored on (BR2.5). */
export function factsFor(documentType: DocumentType, row: SourceRow, details: SourceRow | undefined, ctx: ScoreContext): ScoreFacts {
  const facts: ScoreFacts = { documentType, hasFullText: hasFullText(details) };
  if (documentType === 'motions') {
    facts.isCommitteeMotion = isCommitteeMotion(stringOf(row, 'subtyp'));
    facts.signerParties = signerParties(row, details);
    facts.answersBillInWindow = billRefsIn(`${stringOf(row, 'titel')} ${stringOf(row, 'sammanfattning')}`).some((ref) => ctx.billRefs.has(ref));
  } else if (documentType === 'committeeReports') {
    const vote = ctx.votes.get(`${stringOf(row, 'rm')}:${stringOf(row, 'beteckning')}`);
    if (vote !== undefined) facts.vote = { hadReservations: vote.hadReservations };
    facts.treatsBill = treatsBill(row, details);
  } else if (documentType === 'interpellations') {
    facts.answeredInWindow = answeredInWindow(details, ctx.window);
    facts.toPrimeMinister = isToPrimeMinister(`${stringOf(row, 'titel')} ${stringOf(row, 'sammanfattning')} ${stringOf(row, 'undertitel')}`);
  }
  return facts;
}

/** The score of a row with the details known so far. */
export function scoreRow(row: TypedRow, details: SourceRow | undefined, ctx: ScoreContext): Score {
  return scoreDocument(factsFor(row.documentType, row.row, details, ctx));
}

/** The government bills of a set of proposition rows, as `rm:beteckning`. */
export function billRefsOf(rows: readonly TypedRow[]): Set<string> {
  return new Set(rows.filter((row) => row.documentType === 'propositions').map((row) => `${stringOf(row.row, 'rm')}:${stringOf(row.row, 'beteckning')}`));
}

/** Details fetched so far: a row, or null when its call failed. */
export interface DetailsState {
  results: Map<string, SourceRow | null>;
  calls: number;
}

/** A fresh details state. */
export function emptyDetails(): DetailsState {
  return { results: new Map(), calls: 0 };
}

/** Options of {@link fetchDetails}. */
export interface DetailsOptions {
  maxCalls?: number;
  targetTokens?: number;
  /** Stops new calls once aborted, normally the phase signal. */
  signal?: AbortSignal;
}

/** Rows in rank order by their score before details. */
export function rankRows(rows: readonly TypedRow[], ctx: ScoreContext): TypedRow[] {
  return rows
    .map((row) => ({ row, dokId: row.dokId, published: row.published, significance: scoreRow(row, undefined, ctx).significance }))
    .sort(compareRank)
    .map((item) => item.row);
}

/**
 * Fetches details for `rows` in rank order, 4 at a time, until the calls
 * reach `maxCalls` or the fetched documents reach `targetTokens`. Results go
 * into `state` as they come, so a phase stopped at its budget keeps them.
 */
export async function fetchDetails(clients: CollectClients, rows: readonly TypedRow[], ctx: ScoreContext, state: DetailsState, options: DetailsOptions = {}): Promise<void> {
  const maxCalls = options.maxCalls ?? DETAILS_CALLS_MAX;
  const targetTokens = options.targetTokens ?? DETAILS_FETCH_TARGET_TOKENS;
  const ranked = rankRows(rows, ctx);
  let next = 0;
  let calls = 0;
  let tokens = 0;
  const worker = async (): Promise<void> => {
    while (next < ranked.length && calls < maxCalls && tokens < targetTokens && options.signal?.aborted !== true) {
      const row = ranked[next];
      next += 1;
      calls += 1;
      state.calls += 1;
      let details: SourceRow | null;
      try {
        details = await clients.fetchDetails(row.dokId);
      } catch {
        details = null;
      }
      state.results.set(row.dokId, details);
      const doc = toBundleDocument(row.row, details ?? undefined, scoreRow(row, details ?? undefined, ctx));
      tokens += doc === undefined ? 0 : estimateTokens(doc);
    }
  };
  await Promise.all(Array.from({ length: DETAILS_CONCURRENCY }, worker));
}

/**
 * Fills a set from `rows`: documents with details (or a failed details call)
 * are scored and filled by significance within `budget`; the rest are left
 * out by reference.
 */
export function fillRows(rows: readonly TypedRow[], state: DetailsState, ctx: ScoreContext, budget?: number): FillResult {
  const docs: BundleDocument[] = [];
  const notFetched: DocumentRef[] = [];
  for (const row of rows) {
    if (!state.results.has(row.dokId)) {
      const ref = toDocumentRef(row.row);
      if (ref !== undefined) notFetched.push(ref);
      continue;
    }
    const details = state.results.get(row.dokId) ?? undefined;
    const doc = toBundleDocument(row.row, details, scoreRow(row, details, ctx));
    if (doc !== undefined) docs.push(doc);
  }
  return fillSet(docs, budget === undefined ? { notFetched } : { budget, notFetched });
}
