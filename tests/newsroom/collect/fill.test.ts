/**
 * @module tests/newsroom/collect/fill.test
 * @description Estimating, ranking and filling a document set (US-0207, U2:
 * BR2.2, NFR2.4).
 */

import { describe, expect, it } from 'vitest';

import {
  FULL_TEXT_MAX_CHARS,
  buildDocumentSet,
  estimateTokens,
  fillSet,
  rankDocuments,
} from '../../../scripts/newsroom/collect/fill.js';
import { scoreDocument } from '../../../scripts/newsroom/collect/significance.js';
import { isDocumentSet } from '../../../scripts/newsroom/bundle/guards.js';
import { makeBundleDocument, makeDocumentRef } from '../bundle/builders.js';

describe('estimateTokens', () => {
  it('is ceil(characters of the JSON / 3)', () => {
    const doc = makeBundleDocument();
    expect(estimateTokens(doc)).toBe(Math.ceil(JSON.stringify(doc).length / 3));
  });

  it('cuts the full text to 4,000 characters before estimating', () => {
    const long = makeBundleDocument({ fullTextExcerpt: 'x'.repeat(9_000) });
    const cut = makeBundleDocument({ fullTextExcerpt: 'x'.repeat(FULL_TEXT_MAX_CHARS) });
    expect(FULL_TEXT_MAX_CHARS).toBe(4_000);
    expect(estimateTokens(long)).toBe(estimateTokens(cut));
  });
});

describe('rankDocuments', () => {
  it('ranks by score, then newest, then dokId', () => {
    const ranked = rankDocuments([
      makeBundleDocument({ dokId: 'C', significance: 1, published: '2026-10-05' }),
      makeBundleDocument({ dokId: 'B', significance: 2, published: '2026-10-02' }),
      makeBundleDocument({ dokId: 'A', significance: 2, published: '2026-10-02' }),
      makeBundleDocument({ dokId: 'D', significance: 2, published: '2026-10-04' }),
    ]);
    expect(ranked.map((doc) => doc.dokId)).toEqual(['D', 'A', 'B', 'C']);
  });

  it('re-ranks with the full-text point', () => {
    const fetched = scoreDocument({ documentType: 'motions', signerParties: ['S', 'V'], hasFullText: true });
    const metadataOnly = scoreDocument({ documentType: 'motions', signerParties: ['S', 'V', 'MP'], hasFullText: false });
    const ranked = rankDocuments([
      makeBundleDocument({ dokId: 'META', significance: metadataOnly.significance, published: '2026-10-02' }),
      makeBundleDocument({ dokId: 'FULL', significance: fetched.significance, published: '2026-10-05' }),
    ]);
    expect(ranked.map((doc) => doc.dokId)).toEqual(['FULL', 'META']);
  });
});

describe('fillSet', () => {
  it('respects the budget, and a smaller document fits after a big one is left out', () => {
    const big = makeBundleDocument({ dokId: 'BIG', significance: 3, summary: 'b'.repeat(3_000) });
    const middle = makeBundleDocument({ dokId: 'MID', significance: 2, summary: 'm'.repeat(1_200) });
    const small = makeBundleDocument({ dokId: 'SMALL', significance: 1, summary: 's' });
    const budget = estimateTokens(middle) + estimateTokens(small);
    const result = fillSet([small, big, middle], { budget });
    expect(result.included.map((doc) => doc.dokId)).toEqual(['MID', 'SMALL']);
    expect(result.leftOut.map((ref) => ref.dokId)).toEqual(['BIG']);
    expect(result.estimatedTokens).toBe(budget);
  });

  it('keeps the default budget of 18,000', () => {
    const docs = Array.from({ length: 60 }, (_, index) => makeBundleDocument({ dokId: `D${index}`, summary: 'z'.repeat(1_500) }));
    const result = fillSet(docs);
    expect(result.estimatedTokens).toBeLessThanOrEqual(18_000);
    expect(result.included.length).toBeGreaterThan(0);
    expect(result.leftOut.length).toBeGreaterThan(0);
  });

  it('puts documents that were not fetched in leftOut, and the counts add up', () => {
    const notFetched = [makeDocumentRef({ dokId: 'NF1' }), makeDocumentRef({ dokId: 'NF2' })];
    const result = fillSet([makeBundleDocument()], { notFetched });
    const set = buildDocumentSet('committeeReports', result);
    expect(set.leftOut.map((ref) => ref.dokId)).toEqual(['NF1', 'NF2']);
    expect(set.foundCount).toBe(3);
    expect(set.foundCount).toBe(set.included.length + set.leftOut.length);
    expect(isDocumentSet(set)).toBe(true);
  });

  it('builds an empty set for a type with no documents', () => {
    const set = buildDocumentSet('interpellations', fillSet([]));
    expect(set).toEqual({
      bundleVersion: 1,
      documentType: 'interpellations',
      folder: 'interpellations',
      foundCount: 0,
      included: [],
      leftOut: [],
      estimatedTokens: 0,
    });
  });
});
