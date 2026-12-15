/**
 * @module tests/newsroom/bundle/guards.test
 * @description The bundle contract's type guards (US-0207, U2: BR5.1, NFR8.2,
 * NFR5.4, entities.md). Every guard accepts a valid example and rejects a
 * wrong version, a missing field, a wrong enum value and a negative count.
 */

import { describe, expect, it } from 'vitest';

import { isCollectReport } from '../../../scripts/newsroom/bundle/collect-report.js';
import {
  isBundleDocument,
  isContextFile,
  isContextSource,
  isDataBundle,
  isDocumentSet,
  isDocumentSetEntry,
  isElectionContext,
  isResultSummary,
} from '../../../scripts/newsroom/bundle/guards.js';
import { DIGEST_MAX_CHARS } from '../../../scripts/newsroom/bundle/types.js';
import {
  makeBundleDocument,
  makeCollectReport,
  makeContextFile,
  makeContextSource,
  makeDataBundle,
  makeDocumentSet,
  makeDocumentSetEntry,
  makeElectionContext,
  makeElectionEntry,
  makeResultSummary,
} from './builders.js';

/** Returns a copy of `value` without `field`. */
function without(value: object, field: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...value };
  delete copy[field];
  return copy;
}

describe('isBundleDocument', () => {
  it('accepts a list of dates and nothing else in its place', () => {
    expect(isBundleDocument(makeBundleDocument({ dates: ['Svarsdatum 2026-12-21 (planned)'] }))).toBe(true);
    expect(isBundleDocument({ ...makeBundleDocument(), dates: 'Svarsdatum' })).toBe(false);
    expect(isBundleDocument({ ...makeBundleDocument(), dates: [1] })).toBe(false);
  });

  it('accepts a valid document and one without its optional fields', () => {
    expect(isBundleDocument(makeBundleDocument())).toBe(true);
    expect(isBundleDocument(without(without(makeBundleDocument(), 'organ'), 'fullTextExcerpt'))).toBe(true);
  });

  it('rejects a missing title, a negative significance and a non-https source', () => {
    expect(isBundleDocument(without(makeBundleDocument(), 'title'))).toBe(false);
    expect(isBundleDocument(makeBundleDocument({ significance: -1 }))).toBe(false);
    expect(isBundleDocument(makeBundleDocument({ sourceUrl: 'http://data.riksdagen.se/dokument/x' }))).toBe(false);
  });

  it('rejects a dokId that fails ^[A-Za-z0-9_-]+$ (NFR5.4)', () => {
    expect(isBundleDocument(makeBundleDocument({ dokId: '../etc' }))).toBe(false);
    expect(isBundleDocument(makeBundleDocument({ dokId: 'HD01 FiU1' }))).toBe(false);
  });

  it('rejects a published value that is not an ISO date', () => {
    expect(isBundleDocument(makeBundleDocument({ published: '5 oktober' }))).toBe(false);
  });
});

describe('isDocumentSet', () => {
  it('accepts a valid set', () => {
    expect(isDocumentSet(makeDocumentSet())).toBe(true);
  });

  it('checks foundCount = included + leftOut', () => {
    expect(isDocumentSet(makeDocumentSet({ foundCount: 3 }))).toBe(false);
  });

  it('rejects a wrong bundleVersion, a wrong type, a negative count and a set over budget', () => {
    expect(isDocumentSet({ ...makeDocumentSet(), bundleVersion: 2 })).toBe(false);
    expect(isDocumentSet({ ...makeDocumentSet(), documentType: 'questions' })).toBe(false);
    expect(isDocumentSet(makeDocumentSet({ estimatedTokens: -1 }))).toBe(false);
    expect(isDocumentSet(makeDocumentSet({ estimatedTokens: 18_001 }))).toBe(false);
  });

  it('rejects a folder that differs from the type and an invalid included document', () => {
    expect(isDocumentSet(makeDocumentSet({ folder: 'motions' }))).toBe(false);
    expect(isDocumentSet(makeDocumentSet({ included: [makeBundleDocument({ dokId: 'a/b' })] }))).toBe(false);
  });
});

describe('isDocumentSetEntry', () => {
  it('accepts a valid entry', () => {
    expect(isDocumentSetEntry(makeDocumentSetEntry())).toBe(true);
  });

  it('rejects a negative count, uneven counts, a wrong file and a bad sha256', () => {
    expect(isDocumentSetEntry(makeDocumentSetEntry({ leftOutCount: -1 }))).toBe(false);
    expect(isDocumentSetEntry(makeDocumentSetEntry({ foundCount: 5 }))).toBe(false);
    expect(isDocumentSetEntry(makeDocumentSetEntry({ file: '../bundle.json' }))).toBe(false);
    expect(isDocumentSetEntry(makeDocumentSetEntry({ sha256: 'xyz' }))).toBe(false);
    expect(isDocumentSetEntry(without(makeDocumentSetEntry(), 'truncated'))).toBe(false);
  });
});

describe('isContextSource and isContextFile', () => {
  it('accepts valid values, including a failed source with no file', () => {
    expect(isContextSource(makeContextSource())).toBe(true);
    expect(isContextSource(makeContextSource({ status: 'failed', file: undefined, errorType: 'timeout' }))).toBe(true);
    expect(isContextFile(makeContextFile())).toBe(true);
    expect(isContextFile(makeContextFile({ raw: null }))).toBe(true);
  });

  it('rejects a wrong enum value, a missing field and a wrong version', () => {
    expect(isContextSource({ ...makeContextSource(), status: 'maybe' })).toBe(false);
    expect(isContextSource({ ...makeContextSource(), name: 'weather' })).toBe(false);
    expect(isContextFile({ ...makeContextFile(), name: 'valse' })).toBe(false);
    expect(isContextFile(without(makeContextFile(), 'raw'))).toBe(false);
    expect(isContextFile({ ...makeContextFile(), bundleVersion: 2 })).toBe(false);
  });

  it('rejects a digest over the cap, which is at most 4,000 characters (BR3.4)', () => {
    expect(DIGEST_MAX_CHARS).toBeLessThanOrEqual(4_000);
    expect(isContextFile(makeContextFile({ digest: 'x'.repeat(DIGEST_MAX_CHARS) }))).toBe(true);
    expect(isContextFile(makeContextFile({ digest: 'x'.repeat(DIGEST_MAX_CHARS + 1) }))).toBe(false);
  });
});

describe('isResultSummary and isElectionContext', () => {
  it('accepts valid values', () => {
    expect(isResultSummary(makeResultSummary())).toBe(true);
    expect(isElectionContext(makeElectionContext())).toBe(true);
  });

  it('rejects a negative seat count, a wrong version and a missing field', () => {
    expect(isResultSummary(makeResultSummary({ parties: [{ party: 'S', voteShare: 30, seats: -1, seatChange: 0 }] }))).toBe(false);
    expect(isResultSummary({ ...makeResultSummary(), bundleVersion: 2 })).toBe(false);
    expect(isElectionContext(without(makeElectionContext(), 'formationDocuments'))).toBe(false);
  });

  it('rejects an election set over 18,000 estimated tokens and a combined set of a single type', () => {
    expect(isElectionContext(makeElectionContext({ estimatedTokens: 18_001 }))).toBe(false);
    const single = { ...makeElectionContext().documentsSinceElection, documentType: 'motions', folder: 'motions' };
    expect(isElectionContext({ ...makeElectionContext(), documentsSinceElection: single })).toBe(false);
  });
});

describe('isDataBundle', () => {
  it('accepts a scheduled bundle and an election bundle', () => {
    expect(isDataBundle(makeDataBundle())).toBe(true);
    expect(isDataBundle(makeDataBundle({ electionMode: true, election: makeElectionEntry() }))).toBe(true);
  });

  it('rejects a wrong bundleVersion, a missing field and a wrong enum value', () => {
    expect(isDataBundle({ ...makeDataBundle(), bundleVersion: 2 })).toBe(false);
    expect(isDataBundle(without(makeDataBundle(), 'window'))).toBe(false);
    expect(isDataBundle(makeDataBundle({ contextSources: [{ ...makeContextSource(), status: 'perhaps' } as never] }))).toBe(false);
  });

  it('needs the four types in the fixed order', () => {
    const sets = makeDataBundle().documentSets;
    expect(isDataBundle(makeDataBundle({ documentSets: [...sets].reverse() }))).toBe(false);
    expect(isDataBundle(makeDataBundle({ documentSets: sets.slice(1) }))).toBe(false);
  });

  it('rejects an election entry outside election mode, and election mode without one', () => {
    expect(isDataBundle(makeDataBundle({ election: makeElectionEntry() }))).toBe(false);
    expect(isDataBundle(makeDataBundle({ electionMode: true }))).toBe(false);
  });

  it('rejects a window whose end is not before its basis date', () => {
    expect(isDataBundle(makeDataBundle({ window: { start: '2026-10-05', end: '2026-10-06', basisDate: '2026-10-06' } }))).toBe(false);
  });
});

describe('isCollectReport', () => {
  it('accepts a finished report and a report with no window yet', () => {
    expect(isCollectReport(makeCollectReport())).toBe(true);
    expect(isCollectReport(makeCollectReport({ window: null, outcome: 'failed', reason: 'invalid-request: invalid date' }))).toBe(true);
  });

  it('rejects a wrong version, a wrong outcome, a negative count and an unknown failed source', () => {
    expect(isCollectReport({ ...makeCollectReport(), reportVersion: 2 })).toBe(false);
    expect(isCollectReport({ ...makeCollectReport(), outcome: 'great' })).toBe(false);
    expect(isCollectReport(makeCollectReport({ seconds: -1 }))).toBe(false);
    expect(isCollectReport({ ...makeCollectReport(), failedSources: ['weather'] })).toBe(false);
    expect(isCollectReport(without(makeCollectReport(), 'types'))).toBe(false);
  });
});
