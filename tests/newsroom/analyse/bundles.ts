/**
 * @module tests/newsroom/analyse/bundles
 * @description Puts a whole bundle on disk the way collect writes it, so the
 * analyse tests read it through the real readers.
 */

import { DOCUMENT_TYPES, type BundleDocument, type ContextFileName, type DocumentRef, type DocumentType } from '../../../scripts/newsroom/bundle/types.js';
import { writeBundleFolder, type BundleFolderInput } from '../../../scripts/newsroom/collect/write.js';
import { makeContextFile, makeContextSource, makeDocumentRef, makeDocumentSet, makeElectionContext, makeResultSummary } from '../bundle/builders.js';

export const RUN_DATE = '2026-12-15';

/** The documents of one type. */
export interface TypeDocuments {
  included?: BundleDocument[];
  leftOut?: DocumentRef[];
}

/** What a test's bundle holds. */
export interface TestBundle {
  types?: Partial<Record<DocumentType, TypeDocuments>>;
  digests?: readonly ContextFileName[];
  election?: { formation?: BundleDocument[]; included?: BundleDocument[]; result?: boolean };
}

/** `count` left-out documents. */
export function leftOut(count: number): DocumentRef[] {
  return Array.from({ length: count }, (_value, index) => makeDocumentRef({ dokId: `HD09${100 + index}` }));
}

/** The election files of a test's bundle. */
function electionFiles({ formation = [], included = [], result = true }: NonNullable<TestBundle['election']>): BundleFolderInput['election'] {
  const context = makeElectionContext({
    formationDocuments: formation,
    documentsSinceElection: {
      bundleVersion: 1,
      documentType: 'election-cycle',
      folder: 'election-cycle',
      foundCount: included.length,
      included,
      leftOut: [],
      estimatedTokens: 100,
    },
    ...(result ? {} : { resultFiles: [] }),
  });
  return { context, rawFiles: [], ...(result ? { summary: makeResultSummary() } : {}) };
}

/** Writes the bundle of a run on {@link RUN_DATE}. */
export function writeTestBundle(runDir: string, { types = {}, digests = ['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe'], election }: TestBundle): void {
  writeBundleFolder(runDir, {
    header: {
      bundleId: 'run-1',
      runDate: RUN_DATE,
      window: { start: '2026-12-14', end: '2026-12-14', basisDate: RUN_DATE },
      electionMode: election !== undefined,
      createdAt: '2026-12-15T05:30:00.000Z',
    },
    sets: DOCUMENT_TYPES.map((documentType) => {
      const { included = [], leftOut: refs = [] } = types[documentType] ?? {};
      return { set: makeDocumentSet({ documentType, included, leftOut: refs, foundCount: included.length + refs.length }), truncated: false };
    }),
    contextFiles: digests.map((name) => makeContextFile({ name, digest: `Digest of ${name}: 1.9` })),
    contextSources: digests.map((name) => makeContextSource({ name, file: `context/${name}.json` })),
    ...(election === undefined ? {} : { election: electionFiles(election) }),
  });
}
