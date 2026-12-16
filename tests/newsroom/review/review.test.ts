/**
 * @module tests/newsroom/review/review
 * @description Both reviewers at once, and what is kept of each (US-0209:
 * FR1.1, FR1.2, FR6.1, FR6.2, FR6.3, FR7.2).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { planArticles } from '../../../scripts/newsroom/analyse/plan.js';
import { nodeFileOps } from '../../../scripts/newsroom/analyse/files.js';
import { isReviewList, needsDraft, type ReviewOutcome } from '../../../scripts/newsroom/review/outcome.js';
import { readReviewGuides } from '../../../scripts/newsroom/review/guides.js';
import { reviewArticle, type ReviewDeps } from '../../../scripts/newsroom/review/review.js';
import { OUTCOMES, type Outcome } from '../../../scripts/newsroom/shared/types.js';
import { makeDocuments } from '../analyse/articles.js';
import { writeTestBundle } from '../analyse/bundles.js';
import { FakeGateway, blockOf, type Answer, type GatewayCall } from '../analyse/fake-claude.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';

const GUIDES = readReviewGuides();
const FAILED = OUTCOMES.filter((outcome): outcome is Exclude<Outcome, 'ok'> => outcome !== 'ok');

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
  writeTestBundle(runDir, { types: { motions: { included: makeDocuments(2) } } });
});

afterEach(() => {
  removeRunDir(runDir);
});

async function review(answer?: (call: GatewayCall) => Answer, deps: Partial<ReviewDeps> = {}): Promise<{ reviews: ReviewOutcome[]; gateway: FakeGateway }> {
  const gateway = new FakeGateway(answer);
  const [article] = planArticles(runDir);
  const reviews = await reviewArticle(
    { article, handoffs: [], title: 'More money for rail', markdown: '---\nlanguage: en\n---\nThe state would pay more.' },
    { gateway, runDir, guides: GUIDES, ...deps },
  );
  return { reviews, gateway };
}

const onlyOf = (kind: GatewayCall['kind'], answer: Answer) => (call: GatewayCall): Answer => (call.kind === kind ? answer : undefined);

describe('reviewArticle', () => {
  it('asks both reviewers at once, each in its own call and under its own name', async () => {
    const { reviews, gateway } = await review();
    expect(gateway.calls.map(({ kind, agent, articleId }) => [kind, agent, articleId])).toEqual([
      ['cold-review', 'cold-reader', '2026-12-15-motions'],
      ['source-review', 'source-reviewer', '2026-12-15-motions'],
    ]);
    expect(gateway.mostOpen).toBe(2);
    for (const { request } of gateway.calls) expect(blockOf(request, 'ARTICLE')).toBe('# More money for rail\n\nThe state would pay more.');
    expect(isReviewList(reviews)).toBe(true);
    expect(needsDraft(reviews)).toBe(false);
  });

  it('keeps each whole report in the run folder, also the findings beyond 15', async () => {
    const findings = Array.from({ length: 17 }, (_value, index) => ({ grade: 'C', kind: 'unclear', quote: 'The state would pay more.', explanation: `Number ${index}.` }));
    const { reviews } = await review(onlyOf('source-review', JSON.stringify({ findings })));
    expect(reviews[1].leftOut.C).toBe(2);
    const file = readJson(runDir, 'reviews/motions/source-reviewer.json') as { findings: unknown[] };
    expect(file).toMatchObject({ articleId: '2026-12-15-motions', reviewer: 'source-reviewer', status: 'reported' });
    expect(file.findings).toHaveLength(17);
    expect(readJson(runDir, 'reviews/motions/cold-reader.json')).toMatchObject({ status: 'reported', understood: 'The state would pay more for rail upkeep from 2027.', findings: [] });
  });

  it.each(FAILED)('gives a missing review with a plain reason after %s, and still the other one', async (outcome) => {
    const { reviews } = await review(onlyOf('cold-review', { outcome }));
    expect(reviews.map(({ status }) => status)).toEqual(['missing', 'reported']);
    expect(reviews[0].detail).toContain(`(${outcome})`);
    expect(isReviewList(reviews)).toBe(true);
    expect(needsDraft(reviews)).toBe(true);
    expect(readJson(runDir, 'reviews/motions/cold-reader.json')).toMatchObject({ status: 'missing', detail: reviews[0].detail });
  });

  it.each([['an empty reply', ' ', 'the reply is empty'], ['a reply without a report', 'All good!', 'the reply holds no JSON object']])('never takes %s for "no findings"', async (_name, text, detail) => {
    const { reviews } = await review(onlyOf('source-review', text));
    expect(reviews[1]).toMatchObject({ status: 'missing', detail: `its answer cannot be used: ${detail}` });
  });

  it('throws a fault in the code on, after both calls have ended', async () => {
    const gateway = new FakeGateway(onlyOf('cold-review', new Error('broken')));
    const [article] = planArticles(runDir);
    await expect(reviewArticle({ article, handoffs: [], title: 't', markdown: 'x' }, { gateway, runDir, guides: GUIDES })).rejects.toThrow('broken');
    expect(gateway.calls).toHaveLength(2);
    expect(gateway.open).toBe(0);
  });

  it('throws a file error on', async () => {
    const ops = { ...nodeFileOps, writeFileSync: () => { throw new Error('ENOSPC'); } };
    await expect(review(undefined, { ops })).rejects.toThrow('ENOSPC');
  });
});
