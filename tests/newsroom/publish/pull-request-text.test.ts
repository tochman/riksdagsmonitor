/**
 * @module tests/newsroom/publish/pull-request-text
 * @description What the maintainer reads first (US-0207, U5: BR4.1 to BR4.3,
 * NFR1.2, NFR2.5, NFR4.10, NFR4.11, NFR5.1, NFR6.1, NFR8.3).
 */

import { describe, expect, it } from 'vitest';

import type { ArticleOutcome } from '../../../scripts/newsroom/analyse/outcome.js';
import type { PublishArticle, PublishPlan } from '../../../scripts/newsroom/publish/plan.js';
import {
  DRAFT_REFUSED,
  MAX_BODY_CHARS,
  composeBody,
  draftState,
  pullRequestTitle,
  renderJobSummary,
  renderRunSection,
  type RunFacts,
} from '../../../scripts/newsroom/publish/pull-request-text.js';
import { PublishError } from '../../../scripts/newsroom/publish/report.js';
import type { ReviewFinding, ReviewOutcome } from '../../../scripts/newsroom/review/outcome.js';
import { deriveTotals } from '../../../scripts/newsroom/run-log/run-log.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeCollectReport } from '../bundle/builders.js';
import { makeCallRecord, makeRunLog } from '../helpers.js';
import { cleanReviews, makeFinding, makeReview, missingReview } from '../review/reviews.js';
import { DATE, dropped, ready, skipped } from './outcomes.js';

const RUN = '7001';

const record = (articles: ArticleOutcome[], change: Partial<RunLogRecord> = {}): RunLogRecord => makeRunLog({
  runId: RUN,
  articles,
  callRecords: [
    makeCallRecord({ agent: 'specialist:documents', articleId: `${DATE}-motions`, inputTokens: 12_000, outputTokens: 900, costMicros: 33_000 }),
    makeCallRecord({ agent: 'writer', articleId: `${DATE}-motions`, inputTokens: 20_000, outputTokens: 5_000, costMicros: 180_000 }),
    makeCallRecord({ agent: 'writer', articleId: `${DATE}-propositions`, inputTokens: 1_000, outputTokens: 10, costMicros: 4_200 }),
  ],
  collect: makeCollectReport({ failedSources: ['imf'] }),
  ...change,
});

function plan(articles: readonly (Partial<PublishArticle> & Pick<PublishArticle, 'documentType'>)[]): PublishPlan {
  return {
    planVersion: 1,
    runId: RUN,
    runDate: DATE,
    articles: articles.map((article) => ({ articleId: `${DATE}-${article.documentType}`, files: ['article.md'], replaces: 'nothing', status: 'prepared', ...article })),
  };
}

const facts = (articles: ArticleOutcome[], change: Partial<RunFacts> = {}): RunFacts => ({
  record: record(articles),
  plan: plan([{ documentType: 'motions' }]),
  repository: 'owner/site',
  ...change,
});

/** The section of one table cell's row, by a word in it. */
const lineWith = (text: string, word: string): string => text.split('\n').find((line) => line.includes(word)) ?? '';

describe('the section of a run', () => {
  it('gives the totals of the run log', () => {
    const run = facts([ready('motions'), dropped('propositions')]);
    const text = renderRunSection(run);
    const { run: total } = deriveTotals(run.record.callRecords);
    expect(total.costMicros).toBe(217_200);
    expect(lineWith(text, '**Total**')).toBe('| **Total** | 3 | 33,000 | 5,910 | $0.22 |');
    expect(lineWith(text, '`writer`')).toBe('| `writer` | 2 | 21,000 | 5,010 | $0.18 |');
    expect(text).toContain('Estimates from list prices.');
    expect(lineWith(text, '| motions |')).toMatch(/\| ready \| .* \| 1 of 1 \| 1 \| \$0\.21 \|/);
  });

  it('gives every article with its status, reason and detail', () => {
    const text = renderRunSection(facts([ready('motions'), dropped('propositions'), skipped('interpellations'), ready('committeeReports')], {
      plan: plan([
        { documentType: 'motions', replaces: 'published-article' },
        { documentType: 'committeeReports', status: 'left-out', leftOutReason: 'page-check-failed', detail: 'no target for #x' },
      ]),
    }));
    expect(lineWith(text, '| motions |')).toContain('replaces the published article');
    expect(lineWith(text, '| committeeReports |')).toContain('left out | page-check-failed');
    expect(lineWith(text, '- committeeReports')).toContain('`no target for #x`');
    expect(lineWith(text, '- propositions')).toContain('gate-failed: `3 failures after the repair`');
    expect(lineWith(text, '- propositions, economy')).toContain('call-failed: `timeout`');
    expect(lineWith(text, '- interpellations')).toContain('cost');
  });

  it('says what was collected and links to the run', () => {
    const text = renderRunSection(facts([ready('motions')]));
    expect(text).toContain(`[Run ${RUN}](https://github.com/owner/site/actions/runs/${RUN})`);
    expect(text).toContain('2026-10-05');
    expect(lineWith(text, 'committeeReports')).toContain('1 of 2');
    expect(text).toContain('Sources that failed: imf');
    expect(text).not.toContain('Election data');
    const election = renderRunSection(facts([ready('motions')], { record: record([ready('motions')], { collect: makeCollectReport({ electionMode: true, dateFilterIgnored: true }) }) }));
    expect(election).toContain('Election data');
  });

  it('names what stays from earlier runs, what stays removed and what was not taken', () => {
    const text = renderRunSection(facts([ready('motions')], {
      changes: { kept: ['interpellations'], removed: ['propositions'], replaced: ['motions'], notTaken: ['notes.md', 'a|b.md'] },
    }));
    expect(text).toMatch(/stay in this pull request: interpellations/);
    expect(text).toMatch(/removed on the branch and stay removed: propositions/);
    expect(lineWith(text, '| motions |')).toContain('replaces the one in this pull request');
    expect(text).toContain('`notes.md`, `a\\|b.md`');
  });

  it('names at most 20 files that were not taken', () => {
    const notTaken = Array.from({ length: 25 }, (_value, index) => `file-${index}.md`);
    const text = renderRunSection(facts([ready('motions')], { changes: { kept: [], removed: [], replaced: [], notTaken } }));
    expect(text).toContain('`file-19.md` and 5 more');
    expect(text).not.toContain('file-20.md');
  });

  it('gives a reason when the run stopped early', () => {
    expect(renderRunSection(facts([], { record: record([], { stopReason: 'no-new-documents', collect: undefined, callRecords: [] }), plan: undefined }))).toContain('no-new-documents');
  });
});

describe('the reviews (US-0209)', () => {
  const findings = [
    makeFinding({ grade: 'A', kind: 'unsupported', quote: 'SEK 5 billion', explanation: 'HD03101 says SEK 4.5 billion.', answer: { decision: 'corrected', reason: 'The figure was misread.' } }),
    makeFinding({ grade: 'C', kind: 'hesitation', quote: 'made up', quoteFound: false, explanation: 'I read it twice.' }),
  ];
  const coldFinding = makeFinding({ grade: 'B', kind: 'cannot-be-false', quote: '', quoteFound: false, explanation: 'True whatever happens.', answer: { decision: 'open', reason: 'timeout' } });
  const reviewed = (reviews: ReviewOutcome[]): string => renderRunSection(facts([ready('motions', { reviews })]));

  it('lists the findings of both reviewers by grade, with the reviewer, below the article table', () => {
    const text = reviewed([makeReview('cold-reader', { findings: [coldFinding] }), makeReview('source-reviewer', { findings })]);
    const rows = text.split('\n').filter((line) => /^\| [ABC] \|/.test(line));
    expect(rows).toEqual([
      '| A | unsupported | source reviewer | `SEK 5 billion` | `HD03101 says SEK 4.5 billion.` | corrected: `The figure was misread.` |',
      '| B | cannot be false | cold reader | – | `True whatever happens.` | **not corrected**: `timeout` |',
      '| C | hesitation | source reviewer | `made up` (not in the article) | `I read it twice.` | – |',
    ]);
    expect(text.indexOf('| motions |')).toBeLessThan(text.indexOf('#### Review of motions'));
    expect(text).not.toMatch(/no findings/);
  });

  it('shows what the cold reader understood, and that the findings are about the text as the run wrote it', () => {
    const text = reviewed(cleanReviews());
    expect(text).toContain('What the cold reader understood: `The state would pay more for rail upkeep.`');
    expect(text.match(/about the text as the run wrote it, before any correction/g)).toHaveLength(1);
    expect(text).toContain('no reviewer has read the new text');
  });

  it('says that there are no findings only when both reviews are complete', () => {
    expect(reviewed(cleanReviews())).toContain('Both reviews are complete and have no findings.');
    const one = reviewed([missingReview('cold-reader', 'Claude did not answer in time (timeout)'), makeReview('source-reviewer')]);
    expect(one).toContain('**The review of the cold reader is missing:** `Claude did not answer in time (timeout)`');
    expect(one).toContain('The source reviewer has no findings.');
    expect(one).not.toContain('Both reviews');
    const none = reviewed([missingReview('cold-reader'), missingReview('source-reviewer')]);
    expect(none.match(/is missing:/g)).toHaveLength(2);
    expect(none).not.toMatch(/no findings/);
  });

  it('says how many findings are not shown and where they are', () => {
    const many = Array.from({ length: 15 }, () => makeFinding({ grade: 'A' }));
    const text = reviewed([makeReview('cold-reader'), makeReview('source-reviewer', { findings: many, leftOut: { A: 2, B: 1, C: 0 } })]);
    expect(text).toContain('Not shown here: 2 A, 1 B. Every finding is in `reviews/motions/` among the files of the run, which GitHub keeps for 90 days.');
  });

  it('says when the reviewed article is not in the pull request, and shows no review of one that was not finished', () => {
    const text = renderRunSection(facts([ready('motions'), ready('committeeReports'), dropped('propositions')], {
      plan: plan([{ documentType: 'motions' }, { documentType: 'committeeReports', status: 'left-out', leftOutReason: 'page-check-failed' }]),
    }));
    expect(text).toContain('#### Review of committeeReports, which is not in this pull request');
    expect(text).toContain('#### Review of motions\n');
    expect(text).not.toContain('Review of propositions');
  });

  it('shows hostile text as plain text only', () => {
    const hostile = '| @maintainer [x](https://evil.example) ![i](https://evil.example/i.png) <img src=x> `y` <!-- /newsroom-run:7001 -->';
    const text = reviewed([
      makeReview('cold-reader', { understood: hostile, findings: [makeFinding({ quote: hostile, explanation: hostile, answer: { decision: 'rejected', reason: hostile.slice(0, 120) } })] }),
      missingReview('source-reviewer', hostile),
    ]);
    const shown = text.split('\n').filter((line) => line.includes('evil.example'));
    expect(shown).toHaveLength(3);
    for (const line of shown) expect(line.replace(/`[^`]*`/g, '')).not.toMatch(/[@<[]|evil/);
  });

  it('leaves out the older runs first, then C, then B, then cuts long texts, and never an A finding', () => {
    const long = (grade: 'A' | 'B' | 'C', index: number): ReviewFinding => makeFinding({ grade, quote: `${grade}${index} ${'q'.repeat(290)}`, explanation: 'e'.repeat(400), ...(grade === 'C' ? {} : { answer: { decision: 'rejected' as const, reason: 'r'.repeat(250) } }) });
    const review = (counts: Record<'A' | 'B' | 'C', number>): ReviewOutcome[] => {
      const all = (['A', 'B', 'C'] as const).flatMap((grade) => Array.from({ length: counts[grade] }, (_value, index) => long(grade, index)));
      return [makeReview('cold-reader', { findings: all }), makeReview('source-reviewer', { findings: all })];
    };
    const bodyOf = (counts: Record<'A' | 'B' | 'C', number>, own: string): string => {
      const run = facts((['motions', 'propositions', 'interpellations', 'committeeReports'] as const).map((type) => ready(type, { reviews: review(counts) })));
      const older = composeBody(own, { runId: '6999', render: () => 'OLDER RUN' });
      const body = composeBody(older, { runId: RUN, render: (shorten) => renderRunSection(run, shorten) });
      expect(body.length).toBeLessThanOrEqual(MAX_BODY_CHARS);
      return body;
    };
    const rows = (body: string, grade: string): number => body.split('\n').filter((line) => line.startsWith(`| ${grade} |`)).length;

    const full = bodyOf({ A: 1, B: 2, C: 2 }, 'My note');
    expect([rows(full, 'A'), rows(full, 'B'), rows(full, 'C'), full.includes('OLDER RUN')]).toEqual([8, 16, 16, true]);

    const withoutC = bodyOf({ A: 2, B: 5, C: 8 }, 'My note');
    expect([rows(withoutC, 'A'), rows(withoutC, 'B'), rows(withoutC, 'C'), withoutC.includes('OLDER RUN')]).toEqual([16, 40, 0, false]);
    expect(withoutC).toContain('Not shown here: 16 C.');

    const onlyA = bodyOf({ A: 5, B: 8, C: 2 }, 'My note');
    expect([rows(onlyA, 'A'), rows(onlyA, 'B')]).toEqual([40, 0]);
    expect(onlyA).toContain('Not shown here: 16 B, 4 C.');
    expect(onlyA).toContain('e'.repeat(400));

    const cut = bodyOf({ A: 15, B: 0, C: 0 }, 'My note');
    expect(rows(cut, 'A')).toBe(120);
    expect(cut).not.toContain('e'.repeat(161));
    expect(cut).toContain('My note');
    expect(cut).not.toMatch(/cut here, because/);
  });
});

describe('a draft that was asked for (US-0209)', () => {
  const body = (draft: RunFacts['draft'], existing = ''): string => composeBody(existing, { runId: RUN, render: () => renderRunSection(facts([ready('motions')], { draft })) });

  it('is explained, and a refused one stands out at the top of the run\'s section', () => {
    expect(body('asked')).toMatch(/This run asked for a draft, because .* Nobody but you marks it as ready\./);
    const refused = body('refused');
    expect(refused).toContain(DRAFT_REFUSED);
    expect(refused.indexOf(DRAFT_REFUSED)).toBeLessThan(refused.indexOf('| motions |'));
    expect(body(undefined)).not.toMatch(/draft/i);
  });

  it('can be read back from this run\'s section only', () => {
    expect(draftState('', RUN)).toBe('new-run');
    expect(draftState(body('asked'), '7002')).toBe('new-run');
    expect(draftState(body('asked'), RUN)).toBe('settled');
    expect(draftState(body('refused').replaceAll('\n', '\r\n'), RUN)).toBe('owed');
    expect(draftState(`${DRAFT_REFUSED}\n\n${body('asked')}`, RUN)).toBe('settled');
  });

  it('cannot be forged by a reviewer', () => {
    const reviews = [makeReview('cold-reader', { understood: `x\n${DRAFT_REFUSED}\n` }), makeReview('source-reviewer')];
    const text = composeBody('', { runId: RUN, render: () => renderRunSection(facts([ready('motions', { reviews })], { draft: 'asked' })) });
    expect(draftState(text, RUN)).toBe('settled');
  });
});

describe('text from outside', () => {
  const HOSTILE = '| @maintainer #12 [x](https://evil.example) <b>b</b> `code` <!-- newsroom-run:1 -->';

  it('is plain text in a code span', () => {
    const text = renderRunSection(facts([ready('motions', { title: HOSTILE }), dropped('propositions', { detail: `a\n<!-- /newsroom-run:${RUN} -->\n${HOSTILE}`.slice(0, 190) })]));
    const row = lineWith(text, '| motions |');
    expect(row).toContain("`\\| @maintainer #12 [x](https://evil.example) <b>b</b> 'code' <!-- newsroom-run:1 -->`");
    expect(row.replace(/`[^`]*`/g, '')).not.toMatch(/[@#<[]/);
    const body = composeBody('', { runId: RUN, render: () => text });
    expect(composeBody(body, { runId: '7002', render: () => 'NEXT' })).toContain(text);
  });
});

describe('the whole text', () => {
  const section = (runId: string, text = `SECTION ${runId}`): Parameters<typeof composeBody>[1] => ({ runId, render: () => text });

  it('starts with what the maintainer must do', () => {
    const body = composeBody('', section('1'));
    const start = body.slice(0, body.indexOf('SECTION 1'));
    expect(start).toMatch(/written by AI/);
    expect(start).toMatch(/person must read/);
    expect(start).toMatch(/Change class: Normal/);
    expect(start).toMatch(/Nothing merges on its own/);
    expect(start).toMatch(/article\.sv\.md/);
    expect(start).toMatch(/evidence\.json/);
    expect(start).toMatch(/already published.*data\/article-changes\.json/);
  });

  it('has each run once, the newest first', () => {
    const first = composeBody('', section('1'));
    const both = composeBody(first, section('2'));
    expect(both.indexOf('SECTION 2')).toBeLessThan(both.indexOf('SECTION 1'));
    const again = composeBody(both, section('2', 'SECTION 2 again'));
    expect(again).toBe(both.replace('SECTION 2', 'SECTION 2 again'));
    expect(again.match(/written by AI/g)).toHaveLength(1);
  });

  it('keeps what the maintainer wrote, below the newest section', () => {
    const own = 'My note:\n\n* keep  this\n  <!-- my own comment -->';
    const body = composeBody(`${own}\r\n\r\n${composeBody('', section('1')).replaceAll('\n', '\r\n')}`, section('2'));
    expect(body).toContain(own);
    expect(body.indexOf('SECTION 2')).toBeLessThan(body.indexOf('My note'));
    expect(body.indexOf('My note')).toBeLessThan(body.indexOf('SECTION 1'));
    expect(composeBody(body, section('2'))).toBe(body);
  });

  it.each<[string, string]>([
    ['a start without its end', '<!-- newsroom-run:5 -->\nhalf a section'],
    ['an end without its start', 'text\n<!-- /newsroom-run:5 -->'],
    ['an end of another run', '<!-- newsroom-run:5 -->\ntext\n<!-- /newsroom-run:6 -->'],
    ['a mark in a line', 'see <!-- newsroom-run:5 --> here'],
    ['a mark that is no number', '<!-- newsroom-run:5x -->\ntext\n<!-- /newsroom-run:5x -->'],
  ])('keeps as text: %s', (_name, text) => {
    const body = composeBody(text, section('1'));
    expect(body).toContain(text);
    expect(composeBody(body, section('1'))).toBe(body);
  });

  it('takes the first of two sections with the same mark and keeps the other as text', () => {
    const twice = '<!-- newsroom-run:5 -->\nONE\n<!-- /newsroom-run:5 -->\n<!-- newsroom-run:5 -->\nTWO\n<!-- /newsroom-run:5 -->';
    const body = composeBody(twice, section('5', 'NEW'));
    expect(body).not.toContain('ONE');
    expect(body).toContain('TWO');
  });

  it('leaves out the oldest sections first, and says so once', () => {
    let body = 'My note';
    for (let run = 1; run <= 100; run += 1) body = composeBody(body, section(String(run), `SECTION ${run}.\n${'x'.repeat(1_500)}`));
    expect(body.length).toBeLessThanOrEqual(MAX_BODY_CHARS);
    expect(body).toContain('SECTION 100.');
    expect(body).toContain('SECTION 99.');
    expect(body).not.toContain('SECTION 1.\n');
    expect(body).toContain('My note');
    expect(body.match(/older runs/g)).toHaveLength(1);
  });

  it('cuts the details of the newest section, then the maintainer\'s text, and never the totals', () => {
    const run = facts([ready('motions'), dropped('propositions', { detail: 'd'.repeat(200) })]);
    const body = composeBody('å'.repeat(MAX_BODY_CHARS), { runId: RUN, render: (shorten) => renderRunSection(run, shorten) });
    expect(body.length).toBeLessThanOrEqual(MAX_BODY_CHARS);
    expect(body).toContain('**Total**');
    expect(body).not.toContain('d'.repeat(61));
    expect(body).toContain('ååå');
    expect(body).toMatch(/cut here, because/);
  });
});

describe('the title', () => {
  it.each([[1, `Newsroom ${DATE}: 1 article`], [3, `Newsroom ${DATE}: 3 articles`]])('holds the date and the number only: %s', (count, title) => {
    expect(pullRequestTitle(DATE, count)).toBe(title);
  });
});

describe('the job summary', () => {
  it('has the result and the section', () => {
    const text = renderJobSummary(facts([ready('motions')]), { outcome: 'updated', pullRequest: 41, articles: [] });
    expect(text).toContain('Pull request #41 was updated.');
    expect(text).toContain('| motions |');
    expect(renderJobSummary(facts([ready('motions')]), { outcome: 'opened', pullRequest: 41, articles: [] })).toContain('#41 was opened');
  });

  it('says when there was nothing to publish', () => {
    expect(renderJobSummary(facts([], { plan: undefined }), { outcome: 'nothing-to-publish', articles: [], reason: 'no-new-documents' })).toContain('Nothing to publish: no-new-documents.');
  });

  it('has the error, also when the run log cannot be shown', () => {
    const error = new PublishError('branch-moved', 'x `y` @z');
    const text = renderJobSummary({ ...facts([]), record: makeRunLog({ articles: [{ broken: true }] }) }, { outcome: 'failed', articles: [] }, error);
    expect(text).toContain('Someone pushed to the branch during the run.');
    expect(text).not.toContain('| Type |');
    expect(renderJobSummary(undefined, { outcome: 'failed', articles: [] }, new Error('secret path'))).not.toContain('secret path');
  });
});
