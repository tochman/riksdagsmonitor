/**
 * @module tests/newsroom/analyse/article
 * @description One article from specialists to translation: how many calls are
 * made and how it ends, for every end of every call (US-0207, U4: BR1.7,
 * BR2.5, BR4.6, NFR1.2, NFR1.4, NFR2.6, NFR3.1, NFR3.3, NFR3.5). The gate and
 * the translator are the real ones.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseEvidence } from '../../../scripts/article-feed/evidence.js';
import { produceArticle } from '../../../scripts/newsroom/analyse/article.js';
import { nodeFileOps, type FileOps } from '../../../scripts/newsroom/analyse/files.js';
import type { Handoff } from '../../../scripts/newsroom/analyse/handoff.js';
import { isArticleOutcome,type ArticleOutcome, type RoleId } from '../../../scripts/newsroom/analyse/outcome.js';
import { planArticles } from '../../../scripts/newsroom/analyse/plan.js';
import { readGuides } from '../../../scripts/newsroom/analyse/roles.js';
import { readReviewGuides } from '../../../scripts/newsroom/review/guides.js';
import { OUTCOMES, type Outcome } from '../../../scripts/newsroom/shared/types.js';
import { loadBannedPhrases } from '../../../scripts/validators/article/index.js';
import { FAKE_KEY, makeRunDir, readJson, readText, removeRunDir } from '../helpers.js';
import { makeDocuments } from './articles.js';
import { writeTestBundle } from './bundles.js';
import { FakeGateway, blockOf, goodArticle, goodHandoff, messageOf, type Answer, type GatewayCall } from './fake-claude.js';

const GUIDES = readGuides();
const REVIEW_GUIDES = readReviewGuides();
/** The calls that follow every finished article. */
const REVIEWS = { 'cold-review': 1, 'source-review': 1 };
const FAILED = OUTCOMES.filter((outcome): outcome is Exclude<Outcome, 'ok'> => outcome !== 'ok');
/** After these, U1 refuses every later call of the run. */
const FINAL: readonly Outcome[] = ['refused-by-budget', 'monthly-limit', 'out-of-time'];

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

interface Run {
  outcome: ArticleOutcome;
  gateway: FakeGateway;
}

async function run(answer?: (call: GatewayCall) => Answer, { election = false, ops }: { election?: boolean; ops?: FileOps } = {}): Promise<Run> {
  const documents = makeDocuments(6);
  writeTestBundle(runDir, election ? { election: { included: documents } } : { types: { motions: { included: documents } } });
  const gateway = new FakeGateway(answer);
  const [article] = planArticles(runDir);
  const outcome = await produceArticle(article, {
    gateway, runDir, guides: GUIDES, reviewGuides: REVIEW_GUIDES, bannedPhrases: loadBannedPhrases() ?? [], repoRoot: runDir, ...(ops === undefined ? {} : { ops }),
  });
  expect(isArticleOutcome(outcome)).toBe(true);
  return { outcome, gateway };
}

/** An article whose title is too long. */
const badArticle = ({ request }: GatewayCall): string => goodArticle(request).replace('# Opposition', `# ${'Very long '.repeat(6)}Opposition`);

describe('a good run', () => {
  it('makes nine calls and leaves a ready article', async () => {
    const { outcome, gateway } = await run();
    expect(gateway.kinds).toEqual({ specialist: 5, writer: 1, translation: 1, ...REVIEWS });
    expect(gateway.mostOpen).toBe(5);
    expect(outcome).toMatchObject({
      articleId: '2026-12-15-motions',
      documentType: 'motions',
      status: 'ready',
      folder: 'articles/motions',
      title: 'Opposition parties want more money for rail upkeep and nurses',
      gate: [{ attempt: 1, passed: true, failures: [], leftOut: 0 }],
      translation: { ok: true, attempts: 1 },
    });
    expect(outcome.specialists).toHaveLength(5);
    expect(outcome.files).toHaveLength(13);
    for (const file of outcome.files ?? []) expect(readText(runDir, `articles/motions/${file}`)).not.toBe('');
    expect(readJson(runDir, 'handoffs/motions/documents.json')).toMatchObject({ roleId: 'documents', articleId: '2026-12-15-motions' });
  });

  it('runs six specialists at once in an election run', async () => {
    const { outcome, gateway } = await run(undefined, { election: true });
    expect(outcome.status).toBe('ready');
    expect(outcome.files).toHaveLength(18);
    expect(gateway.kinds).toEqual({ specialist: 6, writer: 1, translation: 1, ...REVIEWS });
    expect(gateway.mostOpen).toBe(6);
  });
});

describe('the evidence for the article feed (US-0210: FR3.1)', () => {
  it('is saved with the article: the period, the documents and what each specialist found', async () => {
    const { outcome } = await run();
    expect(outcome.files).toContain('evidence.json');
    const evidence = parseEvidence(readText(runDir, 'articles/motions/evidence.json'), '2026-12-15-motions');
    expect(evidence.covers).toEqual({ start: '2026-12-14', end: '2026-12-14' });
    expect(evidence.documents).toHaveLength(6);
    expect(evidence.documents[0]).toEqual({
      id: 'HD03101', title: 'Proposition 2026/27:101 om järnvägsunderhåll', published: '2026-12-14', url: 'https://data.riksdagen.se/dokument/HD03101.html',
    });
    expect(evidence.specialists).toHaveLength(5);
    const { findings, openQuestions, confidence, summary } = readJson(runDir, 'handoffs/motions/documents.json') as Handoff;
    expect(evidence.specialists[0]).toEqual({ role: 'documents', summary, confidence, findings, openQuestions });
  });

  it('never holds a key', async () => {
    const { outcome } = await run(({ kind, request }) => (
      kind === 'specialist' ? goodHandoff(request).replace('Who pays for the buses?', `Who has ${FAKE_KEY}?`) : undefined
    ));
    expect(outcome.status).toBe('ready');
    const text = readText(runDir, 'articles/motions/evidence.json');
    expect(text).not.toContain(FAKE_KEY);
    expect(text).toContain('[redacted]');
  });
});

describe('the least number of specialists (BR1.7)', () => {
  const failing = (...roles: RoleId[]) => ({ agent }: GatewayCall): Answer => ((roles as string[]).includes(agent) ? 'no handoff' : undefined);

  it.each<[string, RoleId[], boolean, string]>([
    ['two answers', ['economy', 'outlook-risks', 'stakeholders'], false, '2 of 5 specialists answered'],
    ['four without the documents', ['documents'], false, 'the documents specialist gave no answer'],
    ['five without the election', ['election'], true, 'the election specialist gave no answer'],
  ])('drops the article for %s, before the writer', async (_name, roles, election, detail) => {
    const { outcome, gateway } = await run(failing(...roles), { election });
    expect(outcome).toMatchObject({ status: 'dropped', reason: 'too-few-specialists', detail, gate: [] });
    expect(gateway.kinds).toEqual({ specialist: election ? 6 : 5 });
  });

  it('writes the article with three, the documents among them, without naming the others', async () => {
    const { outcome, gateway } = await run(failing('outlook-risks', 'stakeholders'));
    expect(outcome.status).toBe('ready');
    expect(outcome.specialists.filter(({ status }) => status === 'failed')).toHaveLength(2);
    const writer = gateway.calls.find(({ kind }) => kind === 'writer');
    expect(messageOf(writer?.request ?? { messages: [] })).not.toContain('outlook-risks');
  });

  it.each(FAILED)('drops the article when every specialist ends with %s', async (outcome) => {
    const result = await run(({ kind }) => (kind === 'specialist' ? { outcome } : undefined));
    const stopped = outcome === 'monthly-limit' || outcome === 'out-of-time';
    expect(result.outcome).toMatchObject({ status: 'dropped', reason: 'too-few-specialists', detail: stopped ? outcome : '0 of 5 specialists answered' });
    expect(result.gateway.kinds).toEqual({ specialist: 5 });
  });
});

describe('the writer and its one repair (BR2.5)', () => {
  it.each(FAILED)('after %s tries again only when a call can still be made', async (outcome) => {
    const { outcome: article, gateway } = await run(({ kind }) => (kind === 'writer' ? { outcome } : undefined));
    const final = FINAL.includes(outcome);
    expect(gateway.kinds).toEqual(final ? { specialist: 5, writer: 1 } : { specialist: 5, writer: 1, 'writer-repair': 1, translation: 1, ...REVIEWS });
    if (final) expect(article).toMatchObject({ status: 'dropped', reason: 'writer-failed', detail: outcome, gate: [] });
    else expect(article).toMatchObject({ status: 'ready', gate: [{ attempt: 2, passed: true }] });
  });

  it('repairs an article that failed the gate', async () => {
    const { outcome, gateway } = await run((call) => (call.kind === 'writer' ? badArticle(call) : undefined));
    expect(outcome).toMatchObject({ status: 'ready', gate: [{ attempt: 1, passed: false }, { attempt: 2, passed: true }] });
    const repair = gateway.calls.find(({ kind }) => kind === 'writer-repair');
    expect(messageOf(repair?.request ?? { messages: [] })).toContain('reply: executive-brief.md: the title has');
  });

  it('drops an article that failed the gate twice, and never translates it', async () => {
    const { outcome, gateway } = await run((call) => (call.kind.startsWith('writer') ? badArticle(call) : undefined));
    expect(outcome).toMatchObject({ status: 'dropped', reason: 'gate-failed', gate: [{ attempt: 1 }, { attempt: 2 }] });
    expect(outcome.detail).toBe('1 failure after the repair');
    expect(outcome.title).toContain('Very long');
    expect(gateway.kinds).toEqual({ specialist: 5, writer: 1, 'writer-repair': 1 });
  });

  it.each(FAILED)('drops the article when the repair ends with %s', async (outcome) => {
    const result = await run((call) => {
      if (call.kind === 'writer') return badArticle(call);
      return call.kind === 'writer-repair' ? { outcome } : undefined;
    });
    expect(result.outcome).toMatchObject({ status: 'dropped', reason: 'writer-failed', detail: outcome, gate: [{ attempt: 1, passed: false }] });
    expect(result.gateway.kinds).toEqual({ specialist: 5, writer: 1, 'writer-repair': 1 });
  });
});

describe('the translation (BR4.6)', () => {
  it('gets the Swedish words of the documents that the specialists copied', async () => {
    writeTestBundle(runDir, { types: { motions: { included: makeDocuments(6) } } });
    const excerpt = 'Riksdagen godkänner medel för underhåll';
    const gateway = new FakeGateway(({ kind, request }) => (
      kind === 'specialist' ? goodHandoff(request).replaceAll('Regeringen föreslår 4,5 miljarder kronor till underhåll.', excerpt) : undefined
    ));
    const [article] = planArticles(runDir);
    await produceArticle(article, { gateway, runDir, guides: GUIDES, reviewGuides: REVIEW_GUIDES, bannedPhrases: [], repoRoot: runDir });
    const { request } = gateway.calls.find(({ kind }) => kind === 'translation') as GatewayCall;
    expect(blockOf(request, 'ORIGINAL QUOTATIONS')?.split('\n')).toContain(`HD03101: ${excerpt}`);
  });

  it.each(FAILED)('drops the article when both attempts end with %s', async (outcome) => {
    const result = await run(({ kind }) => (kind.startsWith('translation') ? { outcome } : undefined));
    expect(result.outcome).toMatchObject({
      status: 'dropped', reason: 'translation-failed', detail: outcome, translation: { ok: false, reason: 'call-failed', callOutcome: outcome },
    });
    expect(result.outcome.files).toBeUndefined();
    expect(result.gateway.calls.length).toBe(FINAL.includes(outcome) ? 9 : 10);
  });

  it('keeps the mismatches of a Swedish text that failed its check', async () => {
    const { outcome } = await run(({ kind }) => (kind.startsWith('translation') ? 'no markers' : undefined));
    expect(outcome).toMatchObject({ status: 'dropped', reason: 'translation-failed', detail: 'check-failed', translation: { ok: false, attempts: 2, reason: 'check-failed' } });
    expect(outcome.translation?.mismatches?.length).toBeGreaterThan(0);
  });
});

describe('the reviews (US-0209)', () => {
  const isReview = ({ kind }: GatewayCall): boolean => kind.endsWith('-review');

  it('come before the translation, so that the Swedish article is made from the corrected text', async () => {
    const { outcome, gateway } = await run();
    expect(gateway.calls.slice(-3).map(({ kind }) => kind)).toEqual(['cold-review', 'source-review', 'translation']);
    expect(outcome.reviews?.map(({ reviewer, status }) => [reviewer, status])).toEqual([['cold-reader', 'reported'], ['source-reviewer', 'reported']]);
    const [cold, source] = gateway.calls.slice(-3).map(({ request }) => request);
    expect(blockOf(cold, 'ARTICLE')).toContain(outcome.title);
    expect(blockOf(cold, 'DOCUMENTS')).toBeUndefined();
    const stored = readJson(runDir, 'handoffs/motions/economy.json');
    expect(JSON.parse(blockOf(source, 'HANDOFF economy') ?? '')).toEqual(stored);
  });

  it('never stop the article, also with a failed call', async () => {
    const { outcome } = await run(({ kind }) => (kind === 'cold-review' ? { outcome: 'timeout' } : undefined));
    expect(outcome).toMatchObject({ status: 'ready', reviews: [{ status: 'missing' }, { status: 'reported', findings: [] }] });
    expect(readJson(runDir, 'reviews/motions/source-reviewer.json')).toMatchObject({ status: 'reported' });
  });

  it.each<[string, (call: GatewayCall) => Answer]>([
    ['the specialists', ({ kind }) => (kind === 'specialist' ? 'no handoff' : undefined)],
    ['the gate', (call) => (call.kind.startsWith('writer') ? badArticle(call) : undefined)],
  ])('are not made for an article that was dropped at %s', async (_name, answer) => {
    const { outcome, gateway } = await run(answer);
    expect(outcome.status).toBe('dropped');
    expect(outcome.reviews).toBeUndefined();
    expect(gateway.calls.some(isReview)).toBe(false);
  });
});

describe('the correction after the reviews (US-0209)', () => {
  const PASSAGE = 'The documents give no figure for the regions\' part.';
  const CORRECTED = 'HD03101 gives no figure for the regions\' part.';
  const FILE = 'intelligence-assessment.md';
  const finding = { grade: 'A', fault: 'real', kind: 'unsupported', quote: PASSAGE, explanation: 'HD03101 gives one.' };
  const correction = (change: object): string => JSON.stringify({ answers: [{ findings: [1], reason: 'The document was misread.', decision: 'corrected', alsoIn: [], changes: [change] }] });
  const good = correction({ file: FILE, find: PASSAGE, replace: CORRECTED });
  const reviewed = (answer: Answer) => ({ kind }: GatewayCall): Answer => {
    if (kind === 'source-review') return JSON.stringify({ findings: [finding] });
    return kind === 'correction' ? answer : undefined;
  };
  const english = (): string => readText(runDir, 'articles/motions/article.md');
  const answerOf = (outcome: ArticleOutcome): unknown => outcome.reviews?.[1].findings[0].answer;

  it('is not asked for without an A or B finding', async () => {
    const { gateway } = await run(({ kind }) => (kind === 'source-review' ? JSON.stringify({ findings: [{ ...finding, grade: 'C' }] }) : undefined));
    expect(gateway.kinds.correction).toBeUndefined();
  });

  it('changes the article, its file and what is translated, and keeps the finding with its answer', async () => {
    const { outcome, gateway } = await run(reviewed(good));
    expect(outcome).toMatchObject({ status: 'ready', gate: [{ attempt: 1, passed: true }] });
    expect(outcome.files).toHaveLength(13);
    expect(answerOf(outcome)).toEqual({ decision: 'corrected', reason: 'The document was misread.' });
    expect(english()).toContain(CORRECTED);
    expect(english()).not.toContain(PASSAGE);
    expect(readText(runDir, `articles/motions/${FILE}`)).toContain(CORRECTED);
    expect(gateway.calls.slice(-2).map(({ kind }) => kind)).toEqual(['correction', 'translation']);
    expect(blockOf(gateway.calls.at(-1)?.request ?? { messages: [] }, 'ARTICLE')).toContain(CORRECTED);
    expect(readJson(runDir, 'reviews/motions/correction.json')).toMatchObject({ status: 'changed', answers: [{ changes: [{ find: PASSAGE }] }] });
  });

  it('keeps the article when the writer rejects the finding', async () => {
    const { outcome } = await run(reviewed(undefined));
    expect(answerOf(outcome)).toEqual({ decision: 'rejected', reason: 'HD03101 says so.' });
    expect(english()).toContain(PASSAGE);
  });

  it('keeps the article as it was reviewed when the corrected one does not pass the check', async () => {
    const { outcome } = await run(reviewed(correction({ file: FILE, find: PASSAGE, replace: 'HD09999 gives the figure.' })));
    expect(outcome).toMatchObject({ status: 'ready', gate: [{ passed: true }] });
    expect(outcome.gate).toHaveLength(1);
    expect(answerOf(outcome)).toMatchObject({ decision: 'open', reason: expect.stringMatching(/did not pass the check: .*HD09999/) as string });
    expect(english()).toContain(PASSAGE);
    expect(readText(runDir, `articles/motions/${FILE}`)).toContain(PASSAGE);
    expect(readText(runDir, 'articles/motions/article.sv.md')).not.toContain('HD09999');
  });

  it.each<[string, Answer]>([
    ['an answer that cannot be read', 'I changed it.'],
    ...FAILED.map((outcome): [string, Answer] => [`a call that ends with ${outcome}`, { outcome }]),
  ])('leaves the article and the open finding after %s', async (_name, answer) => {
    const { outcome, gateway } = await run(reviewed(answer));
    expect(outcome.status).toBe('ready');
    expect(answerOf(outcome)).toMatchObject({ decision: 'open' });
    expect(gateway.kinds.correction).toBe(1);
    expect(english()).toContain(PASSAGE);
  });
});

describe('exceptions', () => {
  it('wait until every specialist has ended', async () => {
    writeTestBundle(runDir, { types: { motions: { included: makeDocuments(3) } } });
    const gateway = new FakeGateway(({ agent }) => (agent === 'documents' ? new Error('broken') : undefined));
    const [article] = planArticles(runDir);
    await expect(produceArticle(article, { gateway, runDir, guides: GUIDES, reviewGuides: REVIEW_GUIDES, bannedPhrases: [], repoRoot: runDir })).rejects.toThrow('broken');
    expect(gateway.open).toBe(0);
    expect(gateway.calls).toHaveLength(5);
  });

  it('are thrown for a file that cannot be written', async () => {
    const ops: FileOps = {
      ...nodeFileOps,
      writeFileSync: (file, data) => {
        if (String(file).endsWith(`${path.sep}article.md`)) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC', syscall: 'write' });
        fs.writeFileSync(file, data);
      },
    };
    await expect(run(undefined, { ops })).rejects.toThrow('ENOSPC');
  });
});
