/**
 * @module Scripts/BuildSearchIndex
 * @description Build step (prebuild): writes `data/search-index.json`, the site search index of
 * members, votes and documents from the current and previous terms (U3, US2.4).
 *
 * Reads three CIA exports from `cia-data/` through the production `parseCSV`, builds the index with
 * the pure `buildSearchIndex` in `src/browser/shared/analytics/search.ts`, and writes it atomically.
 * A missing source file, a source that cannot be parsed, or a source that yields no valid rows (or no
 * entries on or after the index start date) fails the build with the file named and writes nothing,
 * so a broken data refresh never publishes an empty index.
 *
 * Run: `npx tsx scripts/build-search-index.ts`
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCSV } from '../src/browser/cia/csv-utils.js';
import {
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parsePoliticians,
} from '../src/browser/shared/analytics/records.js';
import type { CsvRow, ParseResult } from '../src/browser/shared/analytics/records.js';
import { buildSearchIndex } from '../src/browser/shared/analytics/search.js';
import type { SearchIndexFile, SearchKind } from '../src/browser/shared/analytics/search.js';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Source file per index kind, relative to the CIA data directory. */
export const SEARCH_INDEX_SOURCES = {
  members: 'view_riksdagen_politician_sample.csv',
  votes: 'view_riksdagen_committee_ballot_decision_party_summary.csv',
  documents: 'view_riksdagen_committee_decisions.csv',
} as const;

const SOURCE_FOR_KIND: Record<SearchKind, string> = {
  member: SEARCH_INDEX_SOURCES.members,
  vote: SEARCH_INDEX_SOURCES.votes,
  document: SEARCH_INDEX_SOURCES.documents,
};

/** Where the step reads from and writes to, and where it reports. */
export interface BuildSearchIndexOptions {
  ciaDir: string;
  outFile: string;
  log?: { info: (message: string) => void; error: (message: string) => void };
}

/** A fatal build problem: the build must stop and publish nothing. */
export class SearchIndexBuildError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'SearchIndexBuildError';
  }
}

function readSource<T>(ciaDir: string, file: string, parse: (rows: readonly CsvRow[]) => ParseResult<T>): T[] {
  const path = join(ciaDir, file);
  if (!existsSync(path)) {
    throw new SearchIndexBuildError(`${file}: source file not found at ${path}`);
  }
  let result: ParseResult<T>;
  try {
    result = parse(parseCSV(readFileSync(path, 'utf8')));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new SearchIndexBuildError(`${file}: could not be read (${reason})`, { cause: error });
  }
  if (result.records.length === 0) {
    throw new SearchIndexBuildError(`${file}: no valid rows (${result.skipped} skipped)`);
  }
  return result.records;
}

/** Build the index from `options.ciaDir` and write it to `options.outFile`. Throws `SearchIndexBuildError`. */
export function buildSearchIndexFile(options: BuildSearchIndexOptions): { index: SearchIndexFile; bytes: number } {
  const index = buildSearchIndex(
    {
      politicians: readSource(options.ciaDir, SEARCH_INDEX_SOURCES.members, parsePoliticians),
      ballotRows: readSource(options.ciaDir, SEARCH_INDEX_SOURCES.votes, parseBallotPartyRows),
      decisions: readSource(options.ciaDir, SEARCH_INDEX_SOURCES.documents, parseCommitteeDecisions),
    },
    { generatedAt: new Date().toISOString() },
  );
  for (const [kind, count] of Object.entries(index.counts) as [SearchKind, number][]) {
    if (count === 0) {
      throw new SearchIndexBuildError(`${SOURCE_FOR_KIND[kind]}: no ${kind} entries on or after ${index.startDate}`);
    }
  }
  const json = JSON.stringify(index);
  mkdirSync(dirname(options.outFile), { recursive: true });
  const tempFile = `${options.outFile}.tmp`;
  writeFileSync(tempFile, json, 'utf8');
  renameSync(tempFile, options.outFile);
  return { index, bytes: Buffer.byteLength(json, 'utf8') };
}

/** Run the build step; returns the process exit code (0 written, 1 failed with the reason logged). */
export function main(options: BuildSearchIndexOptions = {
  ciaDir: join(REPO_ROOT, 'cia-data'),
  outFile: join(REPO_ROOT, 'data', 'search-index.json'),
}): number {
  const log = options.log ?? { info: console.log, error: console.error };
  try {
    const { index, bytes } = buildSearchIndexFile(options);
    const { member, vote, document } = index.counts;
    log.info(`[search-index] ${member} members, ${vote} votes, ${document} documents (${bytes} bytes) → ${options.outFile}`);
    return 0;
  } catch (error) {
    if (!(error instanceof SearchIndexBuildError)) throw error;
    log.error(`[search-index] build failed: ${error.message}`);
    return 1;
  }
}

if (process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  process.exitCode = main();
}
