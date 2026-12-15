/**
 * @module scripts/newsroom/collect/write
 * @description Writes the run folder (NFR3.5, NFR3.7, NFR2.7, BR5.1). Every
 * file is written as `<name>.tmp-<pid>` and renamed, the set, context and
 * election files come first, the folder cap runs next, and `bundle.json` is
 * written last, after its guard, so its presence means a complete bundle.
 * The sha256 values are computed from the bytes written. File names come
 * only from the fixed table in `bundle/types.ts` (NFR5.4).
 */

import fs from 'node:fs';
import path from 'node:path';

import { isContextFile, isDataBundle } from '../bundle/guards.js';
import { sha256Hex } from '../bundle/readers.js';
import {
  BUNDLE_FILE,
  ELECTION_DAY,
  ELECTION_DOCUMENTS_FILE,
  RESULT_SUMMARY_FILE,
  contextFile,
  documentSetFile,
  type ContextFile,
  type ContextSource,
  type DataBundle,
  type DocumentSet,
  type DocumentSetEntry,
  type ElectionContext,
  type ElectionEntry,
  type ResultSummary,
  type RunWindow,
} from '../bundle/types.js';

/** The run folder's size cap (NFR2.7). */
export const FOLDER_CAP_BYTES = 25 * 1024 * 1024;

/** The file operations the writer uses; tests replace them to inject a failure. */
export interface WriteOps {
  mkdirSync(dir: string, options: { recursive: true }): unknown;
  writeFileSync(file: string, data: string | Uint8Array): void;
  renameSync(from: string, to: string): void;
}

/** The real file operations. */
export const nodeWriteOps: WriteOps = {
  mkdirSync: (dir, options) => fs.mkdirSync(dir, options),
  writeFileSync: (file, data) => fs.writeFileSync(file, data),
  renameSync: (from, to) => fs.renameSync(from, to),
};

/** `bundle.json` already exists in the run folder (NFR3.7). */
export class BundleExistsError extends Error {
  override name = 'BundleExistsError';
  constructor() {
    super('bundle.json already exists');
  }
}

/** The bundle failed its guard before it was written (BR5.1). */
export class BundleCheckError extends Error {
  override name = 'BundleCheckError';
  constructor() {
    super('bundle check failed');
  }
}

/** Stops collect before the wake-up when the folder already holds a bundle. */
export function assertNoBundle(runDir: string): void {
  if (fs.existsSync(path.join(runDir, BUNDLE_FILE))) throw new BundleExistsError();
}

/** A file as written. */
export interface WrittenFile {
  file: string;
  sha256: string;
  bytes: number;
}

function jsonText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Writes one file atomically: a temporary file, then a rename. */
export function writeRunFile(runDir: string, relative: string, data: string | Uint8Array, ops: WriteOps = nodeWriteOps): WrittenFile {
  const target = path.join(runDir, relative);
  const temporary = `${target}.tmp-${process.pid}`;
  ops.mkdirSync(path.dirname(target), { recursive: true });
  ops.writeFileSync(temporary, data);
  ops.renameSync(temporary, target);
  const bytes = typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength;
  return { file: relative, sha256: sha256Hex(data), bytes };
}

/** The bundle's fields that do not come from the written files. */
export interface BundleHeader {
  bundleId: string;
  runDate: string;
  window: RunWindow;
  electionMode: boolean;
  createdAt: string;
}

/** The election files of an election run. */
export interface ElectionFiles {
  context: ElectionContext;
  summary?: ResultSummary;
  /** val.se files as downloaded, at their `election-cycle/valse/` paths. */
  rawFiles: { file: string; bytes: Uint8Array }[];
}

/** Everything the write phase puts in the run folder. */
export interface BundleFolderInput {
  header: BundleHeader;
  /** One per type, in the fixed order. */
  sets: { set: DocumentSet; truncated: boolean }[];
  contextFiles: ContextFile[];
  contextSources: ContextSource[];
  election?: ElectionFiles;
  capBytes?: number;
}

/** The bundle written and the notes of the folder cap. */
export interface BundleFolderResult {
  bundle: DataBundle;
  notes: string[];
}

function writeSet(runDir: string, item: BundleFolderInput['sets'][number], ops: WriteOps): DocumentSetEntry {
  const { set, truncated } = item;
  const written = writeRunFile(runDir, documentSetFile(set.documentType), jsonText(set), ops);
  return {
    documentType: set.documentType,
    file: written.file,
    foundCount: set.foundCount,
    includedCount: set.included.length,
    leftOutCount: set.leftOut.length,
    truncated,
    sha256: written.sha256,
  };
}

function writeElection(runDir: string, election: ElectionFiles, ops: WriteOps): ElectionEntry {
  for (const raw of election.rawFiles) writeRunFile(runDir, raw.file, raw.bytes, ops);
  if (election.summary !== undefined) writeRunFile(runDir, RESULT_SUMMARY_FILE, jsonText(election.summary), ops);
  const written = writeRunFile(runDir, ELECTION_DOCUMENTS_FILE, jsonText(election.context), ops);
  const entry: ElectionEntry = { electionDay: ELECTION_DAY, file: written.file, sha256: written.sha256 };
  if (election.summary !== undefined) entry.resultSummaryFile = RESULT_SUMMARY_FILE;
  return entry;
}

/**
 * Writes the sets, context and election files, applies the folder cap, and
 * writes `bundle.json` last after its guard. A throw at any point leaves no
 * `bundle.json`.
 */
export function writeBundleFolder(runDir: string, input: BundleFolderInput, ops: WriteOps = nodeWriteOps): BundleFolderResult {
  const documentSets = input.sets.map((item) => writeSet(runDir, item, ops));
  for (const file of input.contextFiles) writeRunFile(runDir, contextFile(file.name), jsonText(file), ops);
  const election = input.election === undefined ? undefined : writeElection(runDir, input.election, ops);
  const notes = enforceFolderCap(runDir, input.capBytes ?? FOLDER_CAP_BYTES, ops);
  const bundle: DataBundle = {
    bundleVersion: 1,
    ...input.header,
    documentSets,
    contextSources: input.contextSources,
    ...(election === undefined ? {} : { election }),
  };
  if (!isDataBundle(bundle)) throw new BundleCheckError();
  assertNoBundle(runDir);
  writeRunFile(runDir, BUNDLE_FILE, jsonText(bundle), ops);
  return { bundle, notes };
}

function listFiles(dir: string): { file: string; size: number }[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full);
    return entry.isFile() ? [{ file: full, size: fs.statSync(full).size }] : [];
  });
}

function contextFilesWithRaw(runDir: string): { file: ContextFile; size: number }[] {
  const dir = path.join(runDir, 'context');
  if (!fs.existsSync(dir)) return [];
  return listFiles(dir)
    .map(({ file, size }) => ({ value: JSON.parse(fs.readFileSync(file, 'utf8')) as unknown, size }))
    .filter((item): item is { value: ContextFile; size: number } => isContextFile(item.value) && item.value.raw !== null)
    .map(({ value, size }) => ({ file: value, size }));
}

/**
 * Keeps the run folder under `capBytes` by rewriting the largest context
 * files with `raw: null`, keeping their digests, and returns a
 * `raw-dropped:<name>` note per file. Set files and digests are never dropped.
 */
export function enforceFolderCap(runDir: string, capBytes: number, ops: WriteOps = nodeWriteOps): string[] {
  const notes: string[] = [];
  let total = listFiles(runDir).reduce((sum, item) => sum + item.size, 0);
  const candidates = contextFilesWithRaw(runDir).sort((a, b) => b.size - a.size);
  for (const candidate of candidates) {
    if (total <= capBytes) break;
    const written = writeRunFile(runDir, contextFile(candidate.file.name), jsonText({ ...candidate.file, raw: null }), ops);
    total += written.bytes - candidate.size;
    notes.push(`raw-dropped:${candidate.file.name}`);
  }
  return notes;
}
