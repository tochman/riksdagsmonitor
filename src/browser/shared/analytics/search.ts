/**
 * @module Shared/Analytics/Search
 * @description Site search (SiteSearch component): the build-time index of members, votes and
 * documents, and the pure query matcher shared by the homepage search box (U4) and saved-search
 * alerts (U7). DOM-free.
 */
import type { BallotPartyRecord, CommitteeDecision, Politician } from './records.js';

/** The three kinds of thing the site search finds. */
export type SearchKind = 'member' | 'vote' | 'document';

/** One searchable thing (SearchIndexEntry). */
export interface SearchIndexEntry {
  /** `<kind>:<source id>`, unique in the index. */
  id: string;
  kind: SearchKind;
  title: string;
  url: string;
  /** Case-folded words to match against, including document numbers. */
  terms: string[];
  /** ISO date: the vote date, the publication date, or a member's last assignment date. */
  publishedOn: string | null;
}

/** The parsed records the index is built from. */
export interface SearchIndexSources {
  politicians: readonly Politician[];
  ballotRows: readonly BallotPartyRecord[];
  decisions: readonly CommitteeDecision[];
}

/** The content of `data/search-index.json`. */
export interface SearchIndexFile {
  version: 1;
  generatedAt: string;
  startDate: string;
  counts: Record<SearchKind, number>;
  entries: SearchIndexEntry[];
}

/**
 * Only the current and previous terms are indexed, to keep the file small for the homepage:
 * this is the first day of the 2018–2022 term.
 */
export const SEARCH_INDEX_START = '2018-09-24';

/** Links to the Riksdag's own open-data pages, where every member, vote and document has one. */
export const RIKSDAGEN_URLS = {
  member: (personId: string): string =>
    `https://data.riksdagen.se/personlista/?iid=${encodeURIComponent(personId)}&utformat=html`,
  vote: (ballotId: string): string => `https://data.riksdagen.se/votering/${encodeURIComponent(ballotId)}/html`,
  document: (documentId: string): string => `https://data.riksdagen.se/dokument/${encodeURIComponent(documentId)}.html`,
} as const;

/** Where a search with no matches points instead. `key` names the label, which the view translates. */
export interface SearchFallbackLink {
  key: 'dashboards' | 'open-data';
  url: string;
}

/** The dashboard hub and the Riksdag's open data, offered when nothing matched (AC2.4.3). */
export const SEARCH_FALLBACK_LINKS: readonly SearchFallbackLink[] = Object.freeze([
  { key: 'dashboards', url: '/dashboard/' },
  { key: 'open-data', url: 'https://data.riksdagen.se/' },
]);

/** The result of one query, grouped by kind. */
export interface SearchResult {
  /** The normalised query. */
  query: string;
  /** Members, then votes, then documents; within a kind newest first, capped per kind. */
  matches: SearchIndexEntry[];
  byKind: Record<SearchKind, SearchIndexEntry[]>;
  /** Matches per kind before the cap. */
  totals: Record<SearchKind, number>;
  /** True when a non-empty query matched nothing. */
  noMatches: boolean;
  /** `SEARCH_FALLBACK_LINKS` when `noMatches`, otherwise empty. */
  fallbackLinks: readonly SearchFallbackLink[];
}

const SEARCH_KINDS: readonly SearchKind[] = ['member', 'vote', 'document'];

/** Results shown per kind unless the caller asks for another number. */
export const DEFAULT_RESULTS_PER_KIND = 5;

/** A committee report number, alone (`fiu23`) or with its session (`2024/25:fiu23`). */
const DOCUMENT_NUMBER = /^(\d{4}\/\d{2}:)?\p{L}+\d+$/u;

/** Case-fold (Swedish rules, so å, ä and ö stay letters) and collapse whitespace. */
export function normaliseText(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('sv').replace(/\s+/g, ' ').trim();
}

/** Split text into case-folded words. `/` and `:` stay inside a word so `2024/25:fiu23` is one word. */
export function tokenise(value: string): string[] {
  return normaliseText(value)
    .split(/[^\p{L}\p{N}/:]+/u)
    .map(word => word.replace(/^[/:]+|[/:]+$/g, ''))
    .filter(word => word !== '');
}

function uniqueTerms(...groups: string[][]): string[] {
  return [...new Set(groups.flat())];
}

function documentNumberTerms(rm: string, committeeReport: string): string[] {
  if (!committeeReport) return [];
  const report = normaliseText(committeeReport);
  return rm ? [report, `${normaliseText(rm)}:${report}`] : [report];
}

function withDocumentNumber(title: string, rm: string, committeeReport: string): string {
  if (!committeeReport) return title;
  return `${title} (${rm ? `${rm}:` : ''}${committeeReport})`;
}

function memberEntries(politicians: readonly Politician[], startDate: string): SearchIndexEntry[] {
  return politicians
    .filter(p => p.active || (p.lastAssignmentDate !== null && p.lastAssignmentDate >= startDate))
    .map(p => {
      const name = `${p.firstName} ${p.lastName}`.trim();
      return {
        id: `member:${p.personId}`,
        kind: 'member',
        title: p.party ? `${name} (${p.party})` : name,
        url: RIKSDAGEN_URLS.member(p.personId),
        terms: uniqueTerms(tokenise(name), tokenise(p.party)),
        publishedOn: p.lastAssignmentDate,
      };
    });
}

function voteEntries(rows: readonly BallotPartyRecord[], startDate: string): SearchIndexEntry[] {
  const byBallot = new Map<string, SearchIndexEntry>();
  for (const row of rows) {
    if (row.voteDate < startDate || byBallot.has(row.ballotId)) continue;
    byBallot.set(row.ballotId, {
      id: `vote:${row.ballotId}`,
      kind: 'vote',
      title: withDocumentNumber(row.title, row.rm, row.committeeReport),
      url: RIKSDAGEN_URLS.vote(row.ballotId),
      terms: uniqueTerms(tokenise(row.title), documentNumberTerms(row.rm, row.committeeReport)),
      publishedOn: row.voteDate,
    });
  }
  return [...byBallot.values()];
}

function documentEntries(decisions: readonly CommitteeDecision[], startDate: string): SearchIndexEntry[] {
  const byDocument = new Map<string, SearchIndexEntry>();
  for (const d of decisions) {
    const documentId = d.documentId || `${d.rm}:${d.committeeReport}`;
    if (d.publicDate < startDate || byDocument.has(documentId)) continue;
    byDocument.set(documentId, {
      id: `document:${documentId}`,
      kind: 'document',
      title: withDocumentNumber(d.title, d.rm, d.committeeReport),
      url: RIKSDAGEN_URLS.document(documentId),
      terms: uniqueTerms(tokenise(d.title), documentNumberTerms(d.rm, d.committeeReport)),
      publishedOn: d.publicDate,
    });
  }
  return [...byDocument.values()];
}

function wordMatches(word: string, terms: readonly string[]): boolean {
  if (DOCUMENT_NUMBER.test(word)) return terms.includes(word);
  return terms.some(term => term.startsWith(word));
}

function newestFirst(a: SearchIndexEntry, b: SearchIndexEntry): number {
  if (a.publishedOn === b.publishedOn) return 0;
  if (a.publishedOn === null) return 1;
  if (b.publishedOn === null) return -1;
  return a.publishedOn < b.publishedOn ? 1 : -1;
}

function emptyByKind<T>(make: () => T): Record<SearchKind, T> {
  return { member: make(), vote: make(), document: make() };
}

/**
 * Match a query against the index. Every query word must match: a document number (`FiU23`,
 * `2024/25:FiU23`) matches a term exactly; any other word matches the start of a term. Matching is
 * case-insensitive and keeps å, ä and ö. An empty query returns no results and is not "no matches".
 */
export function matchQuery(
  index: Pick<SearchIndexFile, 'entries'>,
  query: string,
  options: { perKind?: number } = {},
): SearchResult {
  const words = tokenise(query);
  const found = emptyByKind<SearchIndexEntry[]>(() => []);
  if (words.length > 0) {
    for (const entry of index.entries) {
      if (words.every(word => wordMatches(word, entry.terms))) found[entry.kind].push(entry);
    }
  }
  const perKind = options.perKind ?? DEFAULT_RESULTS_PER_KIND;
  const totals = emptyByKind(() => 0);
  const byKind = emptyByKind<SearchIndexEntry[]>(() => []);
  for (const kind of SEARCH_KINDS) {
    totals[kind] = found[kind].length;
    byKind[kind] = found[kind].toSorted(newestFirst).slice(0, perKind);
  }
  const matches = SEARCH_KINDS.flatMap(kind => byKind[kind]);
  const noMatches = words.length > 0 && matches.length === 0;
  return {
    query: words.join(' '),
    matches,
    byKind,
    totals,
    noMatches,
    fallbackLinks: noMatches ? SEARCH_FALLBACK_LINKS : [],
  };
}

/**
 * Build the search index from parsed records. Members are kept when active or assigned on or after
 * `startDate`; votes and documents when dated on or after it. One entry per ballot and per document.
 */
export function buildSearchIndex(
  sources: SearchIndexSources,
  options: { generatedAt: string; startDate?: string },
): SearchIndexFile {
  const startDate = options.startDate ?? SEARCH_INDEX_START;
  const members = memberEntries(sources.politicians, startDate);
  const votes = voteEntries(sources.ballotRows, startDate);
  const documents = documentEntries(sources.decisions, startDate);
  return {
    version: 1,
    generatedAt: options.generatedAt,
    startDate,
    counts: { member: members.length, vote: votes.length, document: documents.length },
    entries: [...members, ...votes, ...documents],
  };
}
