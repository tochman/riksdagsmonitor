/**
 * @module tests/newsroom/bundle/builders
 * @description Typed builders for the U2 bundle contract (US-0207, U2). Each
 * builder returns a valid value typed against the production types, so a
 * change of shape breaks the tests at compile time; error-path tests start
 * from a valid value and change only the field under test.
 */

import type { CollectReport } from '../../../scripts/newsroom/bundle/collect-report.js';
import type {
  BundleDocument,
  ContextFile,
  ContextSource,
  DataBundle,
  DocumentRef,
  DocumentSet,
  DocumentSetEntry,
  DocumentType,
  ElectionContext,
  ElectionEntry,
  ResultSummary,
  RunWindow,
} from '../../../scripts/newsroom/bundle/types.js';

/** The window of a Tuesday run on 2026-10-06. */
export function makeWindow(overrides: Partial<RunWindow> = {}): RunWindow {
  return { start: '2026-10-05', end: '2026-10-05', basisDate: '2026-10-06', ...overrides };
}

/** One document as the specialists read it. */
export function makeBundleDocument(overrides: Partial<BundleDocument> = {}): BundleDocument {
  return {
    dokId: 'HD01FiU1',
    title: 'Statens budget 2027',
    published: '2026-10-05',
    organ: 'FiU',
    authors: ['Finansutskottet'],
    significance: 3,
    significanceParts: ['voted in the window +2', 'full text +1'],
    summary: 'The committee proposes the frame for the state budget.',
    fullTextExcerpt: 'Utskottets förslag till riksdagsbeslut.',
    sourceUrl: 'https://data.riksdagen.se/dokument/HD01FiU1.html',
    ...overrides,
  };
}

/** A left-out document. */
export function makeDocumentRef(overrides: Partial<DocumentRef> = {}): DocumentRef {
  return { dokId: 'HD01FiU2', title: 'Utgiftsområde 2', sourceUrl: 'https://data.riksdagen.se/dokument/HD01FiU2.html', ...overrides };
}

/** A document set with one included and one left-out document. */
export function makeDocumentSet(overrides: Partial<DocumentSet> = {}): DocumentSet {
  const documentType: DocumentType = overrides.documentType ?? 'committeeReports';
  return {
    bundleVersion: 1,
    documentType,
    folder: documentType,
    foundCount: 2,
    included: [makeBundleDocument()],
    leftOut: [makeDocumentRef()],
    estimatedTokens: 120,
    ...overrides,
  };
}

/** The bundle's index line for a set. */
export function makeDocumentSetEntry(overrides: Partial<DocumentSetEntry> = {}): DocumentSetEntry {
  const documentType: DocumentType = overrides.documentType ?? 'committeeReports';
  return {
    documentType,
    file: `${documentType}/documents.json`,
    foundCount: 2,
    includedCount: 1,
    leftOutCount: 1,
    truncated: false,
    sha256: 'a'.repeat(64),
    ...overrides,
  };
}

/** A context source that went well. */
export function makeContextSource(overrides: Partial<ContextSource> = {}): ContextSource {
  return { name: 'imf', status: 'ok', file: 'context/imf.json', fetchedAt: '2026-10-06T05:10:00.000Z', ...overrides };
}

/** A context file. */
export function makeContextFile(overrides: Partial<ContextFile> = {}): ContextFile {
  return {
    bundleVersion: 1,
    name: 'imf',
    fetchedAt: '2026-10-06T05:10:00.000Z',
    sourceUrls: ['https://www.imf.org/external/datamapper/api/v1'],
    digest: 'Real GDP growth (NGDP_RPCH) 2026: 1.9',
    raw: { points: [] },
    ...overrides,
  };
}

/** A parsed val.se result summary. */
export function makeResultSummary(overrides: Partial<ResultSummary> = {}): ResultSummary {
  return {
    bundleVersion: 1,
    electionDay: '2026-09-13',
    parties: [{ party: 'S', voteShare: 30.5, seats: 107, seatChange: 0 }],
    sourceFile: 'election-cycle/valse/result-1.json',
    ...overrides,
  };
}

/** The election run's combined set. */
export function makeElectionContext(overrides: Partial<ElectionContext> = {}): ElectionContext {
  return {
    bundleVersion: 1,
    electionDay: '2026-09-13',
    resultFiles: [{
      url: 'https://resultat.val.se/rd/result.json',
      file: 'election-cycle/valse/result-1.json',
      sha256: 'b'.repeat(64),
      fetchedAt: '2026-10-06T05:20:00.000Z',
    }],
    formationDocuments: [makeBundleDocument({ dokId: 'HD01Prot1' })],
    documentsSinceElection: {
      bundleVersion: 1,
      documentType: 'election-cycle',
      folder: 'election-cycle',
      foundCount: 1,
      included: [makeBundleDocument()],
      leftOut: [],
      estimatedTokens: 100,
    },
    estimatedTokens: 300,
    ...overrides,
  };
}

/** The bundle's index of the election context. */
export function makeElectionEntry(overrides: Partial<ElectionEntry> = {}): ElectionEntry {
  return {
    electionDay: '2026-09-13',
    file: 'election-cycle/documents.json',
    resultSummaryFile: 'election-cycle/result-summary.json',
    sha256: 'c'.repeat(64),
    ...overrides,
  };
}

/** A complete scheduled-run bundle. */
export function makeDataBundle(overrides: Partial<DataBundle> = {}): DataBundle {
  return {
    bundleVersion: 1,
    bundleId: 'run-1',
    runDate: '2026-10-06',
    window: makeWindow(),
    electionMode: false,
    documentSets: (['propositions', 'motions', 'committeeReports', 'interpellations'] as const)
      .map((documentType) => makeDocumentSetEntry({ documentType })),
    contextSources: [makeContextSource()],
    createdAt: '2026-10-06T05:30:00.000Z',
    ...overrides,
  };
}

/** A finished collect report. */
export function makeCollectReport(overrides: Partial<CollectReport> = {}): CollectReport {
  return {
    reportVersion: 1,
    window: makeWindow(),
    electionMode: false,
    outcome: 'complete',
    types: [{
      documentType: 'committeeReports',
      foundCount: 2,
      includedCount: 1,
      leftOutCount: 1,
      truncated: false,
      detailsCalls: 2,
    }],
    failedSources: [],
    phaseBudgetsHit: [],
    dateFilterIgnored: false,
    wakeTries: 1,
    seconds: 120,
    ...overrides,
  };
}
