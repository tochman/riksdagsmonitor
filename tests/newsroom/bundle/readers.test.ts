/**
 * @module tests/newsroom/bundle/readers.test
 * @description The readers U4 uses on a run folder (US-0207, U2: BR5.1 and
 * functional-spec "Interface for U4"). Each test writes into its own
 * temporary run folder.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  BundleReadError,
  readBundle,
  readContext,
  readDocumentSet,
  readElection,
  sha256Hex,
} from '../../../scripts/newsroom/bundle/readers.js';
import type { DataBundle } from '../../../scripts/newsroom/bundle/types.js';
import { makeRunDir, removeRunDir } from '../helpers.js';
import {
  makeContextFile,
  makeContextSource,
  makeDataBundle,
  makeDocumentSet,
  makeDocumentSetEntry,
  makeElectionContext,
  makeElectionEntry,
  makeResultSummary,
} from './builders.js';

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

/** Writes `value` as JSON at `relative` and returns the sha256 of the bytes. */
function put(relative: string, value: unknown): string {
  const file = path.join(runDir, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = `${JSON.stringify(value, null, 2)}\n`;
  fs.writeFileSync(file, text);
  return sha256Hex(text);
}

describe('readBundle', () => {
  it('returns the bundle after its guard', () => {
    put('bundle.json', makeDataBundle());
    expect(readBundle(runDir).bundleId).toBe('run-1');
  });

  it('refuses a missing bundle, a bundle that is not JSON, an invalid one and version 2', () => {
    expect(() => readBundle(runDir)).toThrow(/bundle.json missing/);
    fs.writeFileSync(path.join(runDir, 'bundle.json'), '{not json');
    expect(() => readBundle(runDir)).toThrow(BundleReadError);
    put('bundle.json', { ...makeDataBundle(), window: null });
    expect(() => readBundle(runDir)).toThrow(/bundle check failed/);
    put('bundle.json', { ...makeDataBundle(), bundleVersion: 2 });
    expect(() => readBundle(runDir)).toThrow(/bundle version mismatch/);
  });
});

describe('readDocumentSet', () => {
  it('returns the set when its sha256 matches the entry', () => {
    const sha256 = put('committeeReports/documents.json', makeDocumentSet());
    const set = readDocumentSet(runDir, makeDocumentSetEntry({ sha256 }));
    expect(set.included[0].dokId).toBe('HD01FiU1');
  });

  it('refuses a sha256 mismatch', () => {
    put('committeeReports/documents.json', makeDocumentSet());
    expect(() => readDocumentSet(runDir, makeDocumentSetEntry({ sha256: 'f'.repeat(64) }))).toThrow(/sha256 mismatch/);
  });

  it('refuses a set of another type than its entry, and an invalid set', () => {
    const sha256 = put('committeeReports/documents.json', makeDocumentSet({ documentType: 'motions', folder: 'motions' }));
    expect(() => readDocumentSet(runDir, makeDocumentSetEntry({ sha256 }))).toThrow(/set check failed/);
  });
});

describe('readContext', () => {
  it('returns the digests of the sources that succeeded, in the fixed order', () => {
    put('context/riksbank.json', makeContextFile({ name: 'riksbank', digest: 'policy rate 1.75' }));
    put('context/votes.json', makeContextFile({ name: 'votes', digest: 'FiU1 approved' }));
    put('context/imf.json', makeContextFile({ name: 'imf', digest: 'gdp 1.9' }));
    const bundle: DataBundle = makeDataBundle({
      contextSources: [
        makeContextSource({ name: 'riksbank', file: 'context/riksbank.json' }),
        makeContextSource({ name: 'imf', status: 'failed', file: undefined, errorType: 'timeout' }),
        makeContextSource({ name: 'votes', file: 'context/votes.json' }),
        makeContextSource({ name: 'calendar', status: 'skipped', file: undefined }),
      ],
    });
    expect(readContext(runDir, bundle)).toEqual([
      { name: 'votes', digest: 'FiU1 approved' },
      { name: 'riksbank', digest: 'policy rate 1.75' },
    ]);
  });

  it('refuses a context file that fails its guard', () => {
    put('context/imf.json', { ...makeContextFile(), digest: 7 });
    expect(() => readContext(runDir, makeDataBundle())).toThrow(/context check failed/);
  });
});

describe('readElection', () => {
  it('returns nothing outside election mode', () => {
    expect(readElection(runDir, makeDataBundle())).toBeUndefined();
  });

  it('returns the combined set and the result summary', () => {
    const sha256 = put('election-cycle/documents.json', makeElectionContext());
    put('election-cycle/result-summary.json', makeResultSummary());
    const bundle = makeDataBundle({ electionMode: true, election: makeElectionEntry({ sha256 }) });
    const election = readElection(runDir, bundle);
    expect(election?.context.formationDocuments).toHaveLength(1);
    expect(election?.summary?.parties[0].party).toBe('S');
  });

  it('returns no summary when val.se failed', () => {
    const sha256 = put('election-cycle/documents.json', makeElectionContext({ resultFiles: [] }));
    const bundle = makeDataBundle({ electionMode: true, election: makeElectionEntry({ sha256, resultSummaryFile: undefined }) });
    expect(readElection(runDir, bundle)?.summary).toBeUndefined();
  });

  it('refuses a sha256 mismatch of the combined set', () => {
    put('election-cycle/documents.json', makeElectionContext());
    const bundle = makeDataBundle({ electionMode: true, election: makeElectionEntry({ sha256: 'f'.repeat(64) }) });
    expect(() => readElection(runDir, bundle)).toThrow(/sha256 mismatch/);
  });
});
