/**
 * @module scripts/newsroom/collect/fill
 * @description Estimating, ranking and filling a document set (BR2.2,
 * NFR2.4). The estimate is characters / 3 of a document's JSON, which needs
 * no API call and is cautious for Swedish and English text. Documents are
 * added by significance while the set stays within its budget; the rest are
 * listed, never dropped silently. Pure functions only.
 */

import {
  DOCUMENT_SET_TOKEN_BUDGET,
  type BundleDocument,
  type DocumentRef,
  type DocumentSet,
  type DocumentType,
} from '../bundle/types.js';

/** Full text is cut to this many characters before estimating (BR2.2). */
export const FULL_TEXT_MAX_CHARS = 4_000;

/** Details are fetched until the fetched estimate reaches 1.5 x the set budget (NFR2.4). */
export const DETAILS_FETCH_TARGET_TOKENS = 27_000;

/** Estimated tokens of a text: ceil(characters / 3). */
export function estimateTextTokens(text: string): number {
  return Math.ceil(text.length / 3);
}

/** Cuts full text to its first 4,000 characters. */
export function cutFullText(text: string): string {
  return text.slice(0, FULL_TEXT_MAX_CHARS);
}

/** Estimated tokens of a document's JSON, with its full text cut first. */
export function estimateTokens(doc: BundleDocument): number {
  const cut = doc.fullTextExcerpt === undefined ? doc : { ...doc, fullTextExcerpt: cutFullText(doc.fullTextExcerpt) };
  return estimateTextTokens(JSON.stringify(cut));
}

/** The fields ranking reads. */
export interface Rankable {
  dokId: string;
  significance: number;
  published: string;
}

/** Highest significance first, then newest, then dokId. */
export function compareRank(a: Rankable, b: Rankable): number {
  if (a.significance !== b.significance) return b.significance - a.significance;
  if (a.published !== b.published) return a.published < b.published ? 1 : -1;
  return a.dokId < b.dokId ? -1 : a.dokId > b.dokId ? 1 : 0;
}

/** Returns a ranked copy. */
export function rankDocuments<T extends Rankable>(docs: readonly T[]): T[] {
  return [...docs].sort(compareRank);
}

/** A document's left-out reference. */
export function refOf(doc: BundleDocument): DocumentRef {
  return { dokId: doc.dokId, title: doc.title, sourceUrl: doc.sourceUrl };
}

/** What a fill produced. */
export interface FillResult {
  included: BundleDocument[];
  leftOut: DocumentRef[];
  estimatedTokens: number;
}

/** Options of {@link fillSet}. */
export interface FillOptions {
  budget?: number;
  /** Documents whose details were not fetched; they go to leftOut (NFR2.4). */
  notFetched?: readonly DocumentRef[];
}

/**
 * Adds documents in rank order while the total stays within the budget. A
 * document that does not fit is left out, and a later smaller one may still
 * fit (BR2.2).
 */
export function fillSet(docs: readonly BundleDocument[], options: FillOptions = {}): FillResult {
  const budget = options.budget ?? DOCUMENT_SET_TOKEN_BUDGET;
  const result: FillResult = { included: [], leftOut: [], estimatedTokens: 0 };
  for (const doc of rankDocuments(docs)) {
    const cost = estimateTokens(doc);
    if (result.estimatedTokens + cost <= budget) {
      result.included.push(doc);
      result.estimatedTokens += cost;
    } else {
      result.leftOut.push(refOf(doc));
    }
  }
  result.leftOut.push(...(options.notFetched ?? []));
  return result;
}

/** The whole content of one type's `documents.json`. */
export function buildDocumentSet(documentType: DocumentType, fill: FillResult): DocumentSet {
  return {
    bundleVersion: 1,
    documentType,
    folder: documentType,
    foundCount: fill.included.length + fill.leftOut.length,
    included: fill.included,
    leftOut: fill.leftOut,
    estimatedTokens: fill.estimatedTokens,
  };
}
