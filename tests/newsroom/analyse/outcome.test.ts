/**
 * @module tests/newsroom/analyse/outcome
 * @description The article outcomes in the run log and their guard, which U5
 * reads them through (US-0207, U4: BR4.7, NFR8.1, NFR8.2).
 */

import { describe, expect, it } from 'vitest';

import {
  DROP_REASONS,
  SKIP_REASONS,
  isArticleOutcome,
  outcomeText,
  readArticleOutcomes,
  type ArticleOutcome,
} from '../../../scripts/newsroom/analyse/outcome.js';
import { FAKE_KEY, makeRunLog } from '../helpers.js';
import { cleanReviews } from '../review/reviews.js';

const READY: ArticleOutcome = {
  articleId: '2026-12-15-motions',
  documentType: 'motions',
  status: 'ready',
  folder: 'articles/motions',
  files: ['executive-brief.md', 'documents/HD024001-analysis.md', 'article.md', 'article.sv.md', 'evidence.json'],
  title: 'Opposition parties want more money for rail upkeep',
  words: 2_140,
  specialists: [{ roleId: 'documents', status: 'answered' }, { roleId: 'economy', status: 'failed', failure: 'call-failed', detail: 'timeout' }],
  gate: [
    { attempt: 1, passed: false, failures: [{ check: 'length', message: 'too long' }], leftOut: 0 },
    { attempt: 2, passed: true, failures: [], leftOut: 0 },
  ],
  translation: { ok: true, attempts: 1 },
  reviews: cleanReviews(),
};

const without = (...keys: (keyof ArticleOutcome)[]): Record<string, unknown> => (
  Object.fromEntries(Object.entries(READY).filter(([key]) => !(keys as string[]).includes(key)))
);
const dropped = (change: Record<string, unknown> = {}): Record<string, unknown> => ({ ...without('folder', 'files', 'reviews'), status: 'dropped', reason: 'gate-failed', ...change });

describe('isArticleOutcome', () => {
  it('accepts a ready outcome', () => {
    expect(isArticleOutcome(READY)).toBe(true);
  });

  it.each(SKIP_REASONS)('accepts an article skipped for %s', (reason) => {
    expect(isArticleOutcome({ articleId: 'a', documentType: 'motions', status: 'skipped', reason, specialists: [], gate: [] })).toBe(true);
  });

  it.each(DROP_REASONS)('accepts an article dropped for %s', (reason) => {
    const translation = { ok: false, attempts: 2, reason: 'check-failed', mismatches: ['figures: missing 4'] };
    expect(isArticleOutcome(dropped({ reason, detail: 'why', translation }))).toBe(true);
  });

  it.each<[string, unknown]>([
    ['no record', 'ready'],
    ['an unknown type', { ...READY, documentType: 'debates' }],
    ['ready without files', without('files')],
    ['ready with no files', { ...READY, files: [] }],
    ['ready without the Swedish article', { ...READY, files: ['article.md', 'evidence.json'] }],
    ['ready without the evidence', { ...READY, files: ['article.md', 'article.sv.md'] }],
    ['ready with another data file', { ...READY, files: [...(READY.files ?? []), 'notes.json'] }],
    ['ready with evidence of a document', { ...READY, files: [...(READY.files ?? []), 'documents/evidence.json'] }],
    ['ready with a path that leaves the folder', { ...READY, files: [...(READY.files ?? []), '../../x.md'] }],
    ['ready with another folder', { ...READY, folder: 'articles/propositions' }],
    ['ready with a reason', { ...READY, reason: 'cost' }],
    ['ready without a title', without('title')],
    ['ready without a passed check', { ...READY, gate: [READY.gate[0]] }],
    ['ready without a passed translation', { ...READY, translation: { ok: false, attempts: 2 } }],
    ['ready without its reviews', without('reviews')],
    ['ready with one review only', { ...READY, reviews: cleanReviews().slice(0, 1) }],
    ['dropped with reviews', dropped({ reviews: cleanReviews() })],
    ['dropped without a reason', dropped({ reason: undefined })],
    ['dropped with a reason of a skipped one', dropped({ reason: 'cost' })],
    ['a detail that is too long', dropped({ detail: 'x'.repeat(201) })],
    ['a title that is too long', { ...READY, title: 'x'.repeat(201) }],
    ['a word count below zero', { ...READY, words: -1 }],
    ['a failed specialist without its failure', { ...READY, specialists: [{ roleId: 'documents', status: 'failed' }] }],
    ['an answered specialist with a failure', { ...READY, specialists: [{ roleId: 'documents', status: 'answered', failure: 'empty-reply' }] }],
    ['three gate results', { ...READY, gate: [READY.gate[0], READY.gate[0], READY.gate[1]] }],
    ['a passed check with failures', { ...READY, gate: [{ ...READY.gate[0], passed: true }] }],
    ['31 failures', dropped({ gate: [{ attempt: 1, passed: false, leftOut: 0, failures: Array.from({ length: 31 }, () => ({ check: 'reply', message: 'x' })) }] })],
    ['a failure that is too long', dropped({ gate: [{ attempt: 1, passed: false, leftOut: 0, failures: [{ check: 'reply', message: 'x'.repeat(301) }] }] })],
    ['52 mismatches', dropped({ translation: { ok: false, attempts: 2, mismatches: Array.from({ length: 52 }, () => 'x') } })],
    ['an unknown call outcome', dropped({ translation: { ok: false, attempts: 1, callOutcome: 'boom' } })],
  ])('refuses %s', (_name, value) => {
    expect(isArticleOutcome(value)).toBe(false);
  });
});

describe('readArticleOutcomes', () => {
  it('returns every outcome of the run log', () => {
    const articles = [READY, dropped()];
    expect(readArticleOutcomes(makeRunLog({ articles }))).toEqual(articles);
  });

  it('fails on the first bad entry and names it', () => {
    const record = makeRunLog({ articles: [READY, { articleId: 'x' }, 3] });
    expect(() => readArticleOutcomes(record)).toThrow('run log: articles[1] is no valid article outcome');
  });
});

describe('outcomeText', () => {
  it('gives one redacted line of at most the given length', () => {
    expect(outcomeText(`a\nb${'c'.repeat(300)}`, 200)).toMatch(/^a bc{196}…$/);
    expect(outcomeText(`${'x'.repeat(190)}${FAKE_KEY}`, 200)).toBe('[redacted]');
  });
});
