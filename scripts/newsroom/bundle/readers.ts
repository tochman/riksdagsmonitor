/**
 * @module scripts/newsroom/bundle/readers
 * @description How U4 reads a run folder written by collect (functional-spec
 * "Interface for U4", BR5.1). Every reader runs the same guard collect ran
 * before writing, checks a file's sha256 against its index line where the
 * bundle holds one, and takes file names only from the fixed table in
 * `types.ts` (NFR5.4). `bundle/` imports nothing from `collect/`.
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  isContextFile,
  isDataBundle,
  isDocumentSet,
  isElectionContext,
  isRecord,
  isResultSummary,
} from './guards.js';
import {
  BUNDLE_FILE,
  BUNDLE_VERSION,
  CONTEXT_FILE_NAMES,
  ELECTION_DOCUMENTS_FILE,
  RESULT_SUMMARY_FILE,
  contextFile,
  documentSetFile,
  type ContextFileName,
  type DataBundle,
  type DocumentSet,
  type DocumentSetEntry,
  type ElectionContext,
  type ResultSummary,
} from './types.js';

/** A bundle file is missing, unreadable, of another version or fails its guard. */
export class BundleReadError extends Error {
  override name = 'BundleReadError';
}

/** The sha256 of some bytes, as lowercase hex. */
export function sha256Hex(bytes: string | Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function readBytes(runDir: string, relative: string): Buffer {
  const file = path.join(runDir, relative);
  if (!fs.existsSync(file)) throw new BundleReadError(`${relative} missing`);
  return fs.readFileSync(file);
}

function parseJson(bytes: Buffer, relative: string): unknown {
  try {
    return JSON.parse(bytes.toString('utf8')) as unknown;
  } catch {
    throw new BundleReadError(`${relative} not JSON`);
  }
}

function readChecked(runDir: string, relative: string, sha256: string): unknown {
  const bytes = readBytes(runDir, relative);
  if (sha256Hex(bytes) !== sha256) throw new BundleReadError(`${relative}: sha256 mismatch`);
  return parseJson(bytes, relative);
}

/** Returns `bundle.json` after its guard; fails when missing, invalid or of another version. */
export function readBundle(runDir: string): DataBundle {
  const value = parseJson(readBytes(runDir, BUNDLE_FILE), BUNDLE_FILE);
  if (isRecord(value) && value.bundleVersion !== BUNDLE_VERSION) throw new BundleReadError('bundle version mismatch');
  if (!isDataBundle(value)) throw new BundleReadError('bundle check failed');
  return value;
}

/** Reads one type's set, checking its sha256 against the entry. */
export function readDocumentSet(runDir: string, entry: DocumentSetEntry): DocumentSet {
  const relative = documentSetFile(entry.documentType);
  const value = readChecked(runDir, relative, entry.sha256);
  if (!isDocumentSet(value) || value.documentType !== entry.documentType) {
    throw new BundleReadError(`${relative}: set check failed`);
  }
  return value;
}

/** One context source's digest, the only part sent to Claude (BR3.4). */
export interface ContextDigest {
  name: ContextFileName;
  digest: string;
}

/** The digests of the context sources that succeeded, in the fixed order. */
export function readContext(runDir: string, bundle: DataBundle): ContextDigest[] {
  const okNames = new Set(bundle.contextSources.filter((source) => source.status === 'ok').map((source) => source.name));
  return CONTEXT_FILE_NAMES.filter((name) => okNames.has(name)).map((name) => {
    const relative = contextFile(name);
    const value = parseJson(readBytes(runDir, relative), relative);
    if (!isContextFile(value) || value.name !== name) throw new BundleReadError(`${relative}: context check failed`);
    return { name, digest: value.digest };
  });
}

/** The election run's combined set, and its result summary when val.se succeeded. */
export interface ElectionRead {
  context: ElectionContext;
  summary?: ResultSummary;
}

/** Returns the election files of an election bundle, or undefined for any other run. */
export function readElection(runDir: string, bundle: DataBundle): ElectionRead | undefined {
  const entry = bundle.election;
  if (entry === undefined) return undefined;
  const context = readChecked(runDir, ELECTION_DOCUMENTS_FILE, entry.sha256);
  if (!isElectionContext(context)) throw new BundleReadError(`${ELECTION_DOCUMENTS_FILE}: election check failed`);
  if (entry.resultSummaryFile === undefined) return { context };
  const summary = parseJson(readBytes(runDir, RESULT_SUMMARY_FILE), RESULT_SUMMARY_FILE);
  if (!isResultSummary(summary)) throw new BundleReadError(`${RESULT_SUMMARY_FILE}: summary check failed`);
  return { context, summary };
}
