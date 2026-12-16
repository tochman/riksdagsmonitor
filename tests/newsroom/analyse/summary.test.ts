/**
 * @module tests/newsroom/analyse/summary
 * @description The job summary, where texts from replies can do nothing
 * (US-0207, U4: NFR8.5, security-design §6).
 */

import { describe, expect, it } from 'vitest';

import type { ArticleOutcome } from '../../../scripts/newsroom/analyse/outcome.js';
import { markdownCell, renderAnalyseSummary } from '../../../scripts/newsroom/analyse/summary.js';
import { makeCallRecord, makeRunLog } from '../helpers.js';
import { cleanReviews, makeFinding, makeReview, missingReview } from '../review/reviews.js';

const READY: ArticleOutcome = {
  articleId: '2026-12-15-motions',
  documentType: 'motions',
  status: 'ready',
  folder: 'articles/motions',
  files: ['article.md', 'article.sv.md', 'evidence.json'],
  title: 'More money | for `rail`, says @name',
  words: 2_140,
  specialists: [{ roleId: 'documents', status: 'answered' }, { roleId: 'economy', status: 'failed', failure: 'empty-reply' }],
  gate: [{ attempt: 1, passed: false, failures: [{ check: 'length', message: 'x' }], leftOut: 0 }, { attempt: 2, passed: true, failures: [], leftOut: 0 }],
  translation: { ok: true, attempts: 1 },
  reviews: cleanReviews(),
};
const SKIPPED: ArticleOutcome = { articleId: '2026-12-15-propositions', documentType: 'propositions', status: 'skipped', reason: 'cost', specialists: [], gate: [] };

describe('renderAnalyseSummary', () => {
  it('has one row per article, with its own cost', () => {
    const summary = renderAnalyseSummary(makeRunLog({
      articles: [READY, SKIPPED],
      callRecords: [
        makeCallRecord({ articleId: READY.articleId, costMicros: 400_000 }),
        makeCallRecord({ articleId: READY.articleId, costMicros: 120_000 }),
        makeCallRecord({ articleId: 'another', costMicros: 900_000 }),
      ],
    }));
    expect(summary.split('\n').filter((line) => line.startsWith('|'))).toEqual([
      '| Type | Title | Status | Reason | Specialists | Attempts | Words | Cost |',
      '|---|---|---|---|---|---|---|---|',
      "| motions | `More money \\| for 'rail', says @name` | ready | – | 1 of 2 | 2 | 2,140 | $0.52 |",
      '| propositions | – | skipped | cost | – | – | – | $0.00 |',
    ]);
  });

  it('has one line for the reviews of each ready article, where a missing one never looks clean (US-0209)', () => {
    const reviews = [missingReview('cold-reader', 'x | <b>'), makeReview('source-reviewer', { findings: [makeFinding({ grade: 'A' }), makeFinding(), makeFinding()] })];
    const summary = renderAnalyseSummary(makeRunLog({ articles: [READY, { ...READY, documentType: 'interpellations', folder: 'articles/interpellations', reviews }, SKIPPED] }));
    expect(summary.split('\n').filter((line) => line.startsWith('- '))).toEqual([
      '- Review of motions: cold reader 0 A, 0 B, 0 C; source reviewer 0 A, 0 B, 0 C',
      '- Review of interpellations: cold reader missing, `x \\| <b>`; source reviewer 1 A, 2 B, 0 C',
    ]);
  });

  it('says why there is no article', () => {
    expect(renderAnalyseSummary(makeRunLog({ stopReason: 'no-new-documents' }))).toContain('No article. Stop reason: no-new-documents.');
  });

  it('says that the job failed, with what was recorded', () => {
    const summary = renderAnalyseSummary(makeRunLog({ articles: [SKIPPED] }), { failed: true });
    expect(summary).toContain('The job ended with an error');
    expect(summary).toContain('| propositions |');
    expect(renderAnalyseSummary(undefined, { failed: true })).toContain('The job ended with an error');
  });
});

describe('markdownCell', () => {
  it.each([
    ['a link', '[x](https://evil.example)', '`[x](https://evil.example)`'],
    ['HTML', '<img src=x>', '`<img src=x>`'],
    ['a line break', 'a\nb | c', '`a b \\| c`'],
    ['a backslash before a pipe', 'a\\| b', '`a\\\\\\| b`'],
    ['two backslashes before a pipe', 'a\\\\| b', '`a\\\\\\\\\\| b`'],
    ['nothing', ' ', '–'],
  ])('keeps %s as text', (_name, text, cell) => {
    expect(markdownCell(text)).toBe(cell);
  });
});
