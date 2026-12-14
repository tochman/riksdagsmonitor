/**
 * @module tests/newsroom/collect/write.test
 * @description Atomic run-folder writes, the bundle written last, sha256 of
 * the bytes written, the re-run stop and the 25 MB folder cap (US-0207, U2:
 * NFR3.5, NFR3.7, NFR2.7, BR5.1). Each test uses its own temporary run folder.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isDataBundle } from '../../../scripts/newsroom/bundle/guards.js';
import { readBundle, readDocumentSet, sha256Hex } from '../../../scripts/newsroom/bundle/readers.js';
import { DOCUMENT_TYPES, type ContextFile, type DocumentSet } from '../../../scripts/newsroom/bundle/types.js';
import {
  BundleExistsError,
  assertNoBundle,
  enforceFolderCap,
  nodeWriteOps,
  writeBundleFolder,
  type BundleFolderInput,
  type WriteOps,
} from '../../../scripts/newsroom/collect/write.js';
import {
  makeBundleDocument,
  makeContextFile,
  makeContextSource,
  makeDocumentSet,
  makeElectionContext,
  makeResultSummary,
  makeWindow,
} from '../bundle/builders.js';
import { makeRunDir, removeRunDir } from '../helpers.js';

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

function makeInput(overrides: Partial<BundleFolderInput> = {}): BundleFolderInput {
  const sets: DocumentSet[] = DOCUMENT_TYPES.map((documentType) => makeDocumentSet({ documentType, folder: documentType }));
  return {
    header: { bundleId: 'run-1', runDate: '2026-10-06', window: makeWindow(), electionMode: false, createdAt: '2026-10-06T05:30:00.000Z' },
    sets: sets.map((set) => ({ set, truncated: set.documentType === 'motions' })),
    contextFiles: [makeContextFile()],
    contextSources: [makeContextSource()],
    ...overrides,
  };
}

/** Write operations that record every call and can fail on the nth write. */
function recordingOps(failOnWrite?: number): { ops: WriteOps; calls: string[] } {
  const calls: string[] = [];
  let writes = 0;
  const ops: WriteOps = {
    mkdirSync: (dir, options) => nodeWriteOps.mkdirSync(dir, options),
    writeFileSync(file, data) {
      writes += 1;
      if (writes === failOnWrite) throw new Error('disk full');
      calls.push(`write:${path.relative(runDir, file)}`);
      nodeWriteOps.writeFileSync(file, data);
    },
    renameSync(from, to) {
      calls.push(`rename:${path.relative(runDir, to)}`);
      nodeWriteOps.renameSync(from, to);
    },
  };
  return { ops, calls };
}

describe('writeBundleFolder', () => {
  it('writes each file as a temporary file and renames it, with bundle.json last', () => {
    const { ops, calls } = recordingOps();
    writeBundleFolder(runDir, makeInput(), ops);
    const writes = calls.filter((call) => call.startsWith('write:'));
    expect(writes.every((call) => call.includes(`.tmp-${process.pid}`))).toBe(true);
    expect(calls.at(-1)).toBe('rename:bundle.json');
    expect(calls.filter((call) => call === 'rename:bundle.json')).toHaveLength(1);
    expect(fs.readdirSync(runDir).some((name) => name.includes('.tmp-'))).toBe(false);
  });

  it('writes no bundle.json when the third write throws', () => {
    const { ops } = recordingOps(3);
    expect(() => writeBundleFolder(runDir, makeInput(), ops)).toThrow('disk full');
    expect(fs.existsSync(path.join(runDir, 'bundle.json'))).toBe(false);
  });

  it('stores sha256 values that match the bytes written, and a bundle that passes its guard', () => {
    const { bundle } = writeBundleFolder(runDir, makeInput());
    expect(isDataBundle(bundle)).toBe(true);
    for (const entry of bundle.documentSets) {
      expect(entry.sha256).toBe(sha256Hex(fs.readFileSync(path.join(runDir, entry.file))));
      expect(readDocumentSet(runDir, entry).documentType).toBe(entry.documentType);
    }
    expect(readBundle(runDir).documentSets.find((entry) => entry.documentType === 'motions')?.truncated).toBe(true);
  });

  it('writes the election files and indexes them', () => {
    const rawFile = { file: 'election-cycle/valse/result-1.json', bytes: new TextEncoder().encode('{"parties":[]}') };
    const input = makeInput({
      header: { ...makeInput().header, electionMode: true },
      election: { context: makeElectionContext(), summary: makeResultSummary(), rawFiles: [rawFile] },
    });
    const { bundle } = writeBundleFolder(runDir, input);
    expect(bundle.election?.resultSummaryFile).toBe('election-cycle/result-summary.json');
    expect(bundle.election?.sha256).toBe(sha256Hex(fs.readFileSync(path.join(runDir, 'election-cycle/documents.json'))));
    expect(fs.readFileSync(path.join(runDir, rawFile.file), 'utf8')).toBe('{"parties":[]}');
  });

  it('refuses a bundle that fails its guard, and writes none', () => {
    const input = makeInput({ header: { ...makeInput().header, runDate: 'today' } });
    expect(() => writeBundleFolder(runDir, input)).toThrow('bundle check failed');
    expect(fs.existsSync(path.join(runDir, 'bundle.json'))).toBe(false);
  });
});

describe('assertNoBundle', () => {
  it('passes in a fresh folder and stops collect when bundle.json exists, leaving it untouched', () => {
    expect(() => assertNoBundle(runDir)).not.toThrow();
    fs.writeFileSync(path.join(runDir, 'bundle.json'), 'old');
    expect(() => assertNoBundle(runDir)).toThrow(BundleExistsError);
    expect(() => assertNoBundle(runDir)).toThrow('bundle.json already exists');
    expect(fs.readFileSync(path.join(runDir, 'bundle.json'), 'utf8')).toBe('old');
  });
});

describe('enforceFolderCap', () => {
  function putContext(file: ContextFile): void {
    const target = path.join(runDir, 'context', `${file.name}.json`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(file));
  }

  it('drops raw from the largest context file first, until the folder is under the cap', () => {
    putContext(makeContextFile({ name: 'imf', raw: { blob: 'i'.repeat(6_000) } }));
    putContext(makeContextFile({ name: 'scb', raw: { blob: 's'.repeat(3_000) } }));
    putContext(makeContextFile({ name: 'riksbank', raw: { blob: 'r'.repeat(500) } }));
    const notes = enforceFolderCap(runDir, 6_000);
    expect(notes).toEqual(['raw-dropped:imf']);
    const imf = JSON.parse(fs.readFileSync(path.join(runDir, 'context/imf.json'), 'utf8')) as ContextFile;
    expect(imf.raw).toBeNull();
    expect(imf.digest).toBe(makeContextFile().digest);
    expect((JSON.parse(fs.readFileSync(path.join(runDir, 'context/scb.json'), 'utf8')) as ContextFile).raw).not.toBeNull();
  });

  it('never drops set files or digests, even when the folder stays over the cap', () => {
    const big = makeDocumentSet({ included: [makeBundleDocument({ summary: 'x'.repeat(5_000) })] });
    fs.mkdirSync(path.join(runDir, 'committeeReports'));
    fs.writeFileSync(path.join(runDir, 'committeeReports/documents.json'), JSON.stringify(big));
    putContext(makeContextFile({ name: 'scb', raw: { blob: 's'.repeat(2_000) } }));
    const notes = enforceFolderCap(runDir, 1_000);
    expect(notes).toEqual(['raw-dropped:scb']);
    expect(fs.readFileSync(path.join(runDir, 'committeeReports/documents.json'), 'utf8')).toBe(JSON.stringify(big));
  });

  it('changes nothing under the cap', () => {
    putContext(makeContextFile({ name: 'imf' }));
    expect(enforceFolderCap(runDir, 25 * 1024 * 1024)).toEqual([]);
  });
});
