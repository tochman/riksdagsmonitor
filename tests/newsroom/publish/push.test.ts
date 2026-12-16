/**
 * @module tests/newsroom/publish/push
 * @description The second step of the publish job, against a repository in a
 * temporary folder and a GitHub in memory (US-0207, U5: BR3.1 to BR3.5,
 * NFR3.2, NFR3.3, NFR4.3, NFR4.13).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ArticleOutcome, ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { CommandError, type RunCommand } from '../../../scripts/newsroom/publish/command.js';
import { writePlan, type PublishArticle, type PublishPlan } from '../../../scripts/newsroom/publish/plan.js';
import { DRAFT_REFUSED } from '../../../scripts/newsroom/publish/pull-request-text.js';
import { main, pushRun } from '../../../scripts/newsroom/publish/push.js';
import type { StepResult } from '../../../scripts/newsroom/publish/step.js';
import { setRedactionSecret } from '../../../scripts/newsroom/run-log/redact.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeRunDir, makeRunLog, readJson, readText, removeRunDir, writeJson } from '../helpers.js';
import { makeFinding, makeReview, missingReview } from '../review/reviews.js';
import { FakeGitHub, REPOSITORY, type GitHubCall, type Trouble } from './fake-github.js';
import { DATE, ready } from './outcomes.js';
import { Repositories, putFiles } from './repositories.js';

const TOKEN = 'ghs_test-token-value';
const BRANCH = `newsroom/${DATE}`;
const RUN = '7001';

const article = (type: ArticleType, text: string): Record<string, string> => ({
  [`analysis/daily/${DATE}/${type}/article.md`]: text,
  [`news/${DATE}-${type}-en.html`]: text,
  [`news/${DATE}-${type}-sv.html`]: text,
});

/** A clock whose waits end at once, because the real `git` runs between them. */
class ImpatientClock extends TestClock {
  override sleep(ms: number): Promise<void> {
    this.sleeps.push(ms);
    this.setNow(this.now() + ms);
    return Promise.resolve();
  }
}

let runDir: string;
let repositories: Repositories;
let github: FakeGitHub;
let clock: ImpatientClock;
let lines: string[];

beforeEach(() => {
  runDir = makeRunDir();
  repositories = new Repositories({ 'README.md': 'readme' });
  github = new FakeGitHub(repositories.run);
  github.commonCommit = (commit) => repositories.commonCommit(commit);
  clock = new ImpatientClock();
  lines = [];
  vi.spyOn(console, 'log').mockImplementation((line: string) => { lines.push(line); });
});

afterEach(() => {
  vi.restoreAllMocks();
  setRedactionSecret(undefined);
  repositories.remove();
  removeRunDir(runDir);
});

const log = (): RunLogRecord => readJson(runDir, RUN_LOG_FILE) as RunLogRecord;

/** Leaves the run folder and the checkout as the first step does. */
function prepared(types: readonly ArticleType[], { text = 'new', runId = RUN, outcome = {} }: { text?: string; runId?: string; outcome?: Partial<ArticleOutcome> } = {}): void {
  repositories.checkOut();
  for (const type of types) putFiles(repositories.root, article(type, text));
  writeJson(runDir, RUN_LOG_FILE, makeRunLog({ runId, articles: types.map((type) => ready(type, outcome)) }));
  writePlan(runDir, {
    planVersion: 1,
    runId,
    runDate: DATE,
    articles: types.map((documentType): PublishArticle => ({
      articleId: `${DATE}-${documentType}`, documentType, files: ['executive-brief.md', 'article.md', 'article.sv.md', 'evidence.json'], replaces: 'nothing', status: 'prepared',
    })),
  });
}

const push = (run: RunCommand = github.run): Promise<StepResult> => (
  pushRun({ runDir, root: repositories.root, clock, repository: REPOSITORY, token: TOKEN, run })
);

/** Lets one command fail, the way git says it. */
const failing = (word: string): RunCommand => (file, args, options) => (
  file === 'git' && args.includes(word) ? Promise.reject(new CommandError('git', { stderr: `fatal: ${word} ${TOKEN}` })) : github.run(file, args, options)
);

describe('a first run', () => {
  it('pushes the branch and opens one pull request', async () => {
    prepared(['motions', 'propositions']);
    expect(await push()).toMatchObject({ exitCode: 0 });
    const [pullRequest] = github.open;
    expect(github.open).toHaveLength(1);
    expect(pullRequest).toMatchObject({ title: `Newsroom ${DATE}: 2 articles`, head: { ref: BRANCH }, base: { ref: 'main' } });
    expect(pullRequest.body).toContain(`<!-- newsroom-run:${RUN} -->`);
    expect(repositories.changes(BRANCH)).toEqual([...Object.keys(article('motions', '')), ...Object.keys(article('propositions', ''))].sort());
    expect(repositories.git(repositories.origin, 'log', '-1', '--format=%B', BRANCH)).toBe(
      `Newsroom articles of ${DATE}: motions, propositions\n\nRun ${RUN}\n\nSigned-off-by: github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>`,
    );
    expect(log().publish).toMatchObject({ outcome: 'opened', pullRequest: pullRequest.number });
    expect(lines.at(-1)).toBe(`newsroom publish: pull request ${pullRequest.number} opened (2 articles, 0 kept)`);
  });

  it('replaces a branch that was left without an open pull request', async () => {
    repositories.commitTo(BRANCH, article('interpellations', 'left over'), 'main');
    github.add(BRANCH, { state: 'closed' });
    prepared(['motions']);
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(repositories.changes(BRANCH)).toEqual(Object.keys(article('motions', '')).sort());
    expect(github.open).toHaveLength(1);
    expect(github.pullRequests[0].state).toBe('closed');
  });
});

describe('a later run for the same date', () => {
  it('updates the pull request and keeps the other article with the maintainer\'s change and text', async () => {
    prepared(['motions'], { text: 'first' });
    await push();
    repositories.commitTo(BRANCH, { [`news/${DATE}-motions-sv.html`]: 'corrected', 'notes.md': 'mine' });
    github.open[0].body = `${github.open[0].body}\n\nMy own words.`;
    prepared(['propositions'], { text: 'second', runId: '7002' });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.pullRequests).toHaveLength(1);
    const [{ title, body }] = github.open;
    expect(title).toBe(`Newsroom ${DATE}: 2 articles`);
    expect(body).toContain('My own words.');
    expect((body ?? '').indexOf('newsroom-run:7002')).toBeLessThan((body ?? '').indexOf('newsroom-run:7001'));
    expect(body).toContain('stay in this pull request: motions');
    expect(body).toContain('`notes.md`');
    expect(repositories.show(BRANCH, `news/${DATE}-motions-sv.html`)).toBe('corrected');
    expect(repositories.show(BRANCH, `news/${DATE}-propositions-sv.html`)).toBe('second');
    expect(repositories.show(BRANCH, 'notes.md')).toBeUndefined();
    expect(log().publish).toMatchObject({ outcome: 'updated' });
    expect(lines.at(-1)).toMatch(/updated \(1 article, 1 kept\)$/);
  });

  it('changes nothing for another person\'s pull request from the branch', async () => {
    const tip = repositories.commitTo(BRANCH, { 'x.md': 'theirs' }, 'main');
    const theirs = github.add(BRANCH, { user: { login: 'someone' }, body: 'theirs' });
    prepared(['motions']);
    const result = await push();
    expect(result.exitCode).toBe(1);
    expect(result.summary).toContain(`#${theirs.number}`);
    expect(repositories.tip(BRANCH)).toBe(tip);
    expect(theirs.body).toBe('theirs');
  });

  it('does not take a fork\'s pull request for its own', async () => {
    github.add(BRANCH, { head: { ref: BRANCH, repo: { full_name: 'other/site' } }, user: { login: 'other' } });
    prepared(['motions']);
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toHaveLength(2);
  });
});

describe('what stops the step before the push', () => {
  it('is a file outside the articles', async () => {
    prepared(['motions']);
    putFiles(repositories.root, { '.github/workflows/x.yml': 'x' });
    expect(await push()).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ reason: 'path-not-allowed' });
    expect(repositories.tip(BRANCH)).toBeUndefined();
  });

  it.each<[string, () => void]>([
    ['no plan', () => fs.rmSync(path.join(runDir, 'publish-plan.json'))],
    ['a plan of another run', () => writeJson(runDir, RUN_LOG_FILE, { ...log(), runId: '1' })],
    ['a plan with an article that is not ready', () => writeJson(runDir, RUN_LOG_FILE, { ...log(), articles: [ready('propositions')] })],
  ])('is %s', async (_name, change) => {
    prepared(['motions']);
    change();
    expect(await push()).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ outcome: 'failed', reason: 'plan-file' });
    expect(repositories.commands).toEqual([]);
  });
});

describe('a step that fails, and the repeated job', () => {
  const is = (method: string, part: string, trouble: Trouble) => (call: { method: string; path: string }): Trouble | undefined => (
    call.method === method && call.path.includes(part) ? trouble : undefined
  );

  /** Each step in turn: what fails, what the report names, and whether the branch has the articles. */
  it.each<[string, string | undefined, ReturnType<typeof is> | undefined, string, boolean]>([
    ['reading the branch', 'ls-remote', undefined, 'branch-read', false],
    ['looking for the pull request', undefined, is('GET', '/pulls?', { status: 502, message: 'Bad gateway' }), 'branch-read', false],
    ['the commit', 'commit', undefined, 'commit', false],
    ['the push', 'push', undefined, 'push', false],
    ['opening the pull request', undefined, is('POST', '/pulls', { status: 403, message: 'GitHub Actions is not permitted to create or approve pull requests.' }), 'pull-requests-not-permitted', true],
    ['the answer to opening it', undefined, is('POST', '/pulls', 'lost'), 'pull-request-open', true],
  ])('leaves one open pull request in the end: %s', async (_name, word, trouble, reason, pushed) => {
    prepared(['motions']);
    github.trouble = trouble ?? (() => undefined);
    const result = await push(word === undefined ? github.run : failing(word));
    expect(result.exitCode).toBe(1);
    expect(result.summary).toMatch(/failed job again/);
    expect(log().publish).toMatchObject({ outcome: 'failed', reason });
    expect(repositories.tip(BRANCH) !== undefined).toBe(pushed);

    github.trouble = () => undefined;
    prepared(['motions']);
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toHaveLength(1);
    expect(repositories.show(BRANCH, `news/${DATE}-motions-en.html`)).toBe('new');
    expect(github.open[0].body?.match(/<!-- newsroom-run:/g)).toHaveLength(1);
  });

  it.each<[string, Trouble, string, string]>([
    ['changing the text', { status: 500, message: 'oops' }, 'PATCH', '/pulls/'],
    ['the second look for the pull request', { status: 404, message: 'oops' }, 'GET', '/pulls?'],
  ])('says that the articles are already there: %s', async (_name, trouble, method, part) => {
    prepared(['motions'], { text: 'first' });
    await push();
    prepared(['motions'], { text: 'second', runId: '7002' });
    let seen = 0;
    github.trouble = (call) => {
      if (call.method !== method || !call.path.includes(part)) return undefined;
      seen += 1;
      return method === 'GET' && seen === 1 ? undefined : trouble;
    };
    const result = await push();
    expect(result).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ reason: 'pull-request-update' });
    expect(repositories.show(BRANCH, `news/${DATE}-motions-en.html`)).toBe('second');

    github.trouble = () => undefined;
    prepared(['motions'], { text: 'second', runId: '7002' });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toHaveLength(1);
    expect(github.open[0].body).toContain('newsroom-run:7002');
  });

  it('keeps a change that someone pushed meanwhile', async () => {
    prepared(['motions']);
    let theirs = '';
    const meanwhile: RunCommand = (file, args, options) => {
      if (file === 'git' && args.includes('commit')) theirs = repositories.commitTo(BRANCH, { 'x.md': 'theirs' }, 'main');
      return github.run(file, args, options);
    };
    expect(await push(meanwhile)).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ reason: 'branch-moved' });
    expect(repositories.tip(BRANCH)).toBe(theirs);
    expect(github.open).toHaveLength(0);
  });
});

describe('a draft (US-0209)', () => {
  const SERIOUS = { reviews: [makeReview('cold-reader'), makeReview('source-reviewer', { findings: [makeFinding({ grade: 'A', kind: 'unsupported' })] })] };
  const MINOR = { reviews: [makeReview('cold-reader', { findings: [makeFinding()] }), makeReview('source-reviewer')] };
  const MISSING = { reviews: [missingReview('cold-reader'), makeReview('source-reviewer')] };
  const isConvert = ({ path: target }: GitHubCall): boolean => target === 'graphql';
  const converted = (): number => github.calls.filter(isConvert).length;

  it.each<[string, Partial<ArticleOutcome>, boolean]>([
    ['an A finding', SERIOUS, true],
    ['a missing review', MISSING, true],
    ['only a B finding', MINOR, false],
  ])('of a new pull request with %s', async (_name, outcome, draft) => {
    prepared(['motions'], { outcome });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toMatchObject([{ draft }]);
    expect(/This run asked for a draft/.test(github.open[0].body ?? '')).toBe(draft);
    expect(converted()).toBe(0);
  });

  it('is made of an open pull request before its text is changed, and never unmade', async () => {
    prepared(['motions'], { outcome: MINOR });
    await push();
    expect(github.open[0].draft).toBe(false);
    prepared(['propositions'], { runId: '7002', outcome: SERIOUS });
    github.calls.length = 0;
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toMatchObject([{ draft: true }]);
    expect(github.calls.filter(({ method }) => method !== 'GET').map(({ method, path: target }) => `${method} ${target.split('/').at(-1)}`)).toEqual(['POST graphql', 'PATCH 41']);
    prepared(['interpellations'], { runId: '7003', outcome: MINOR });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toMatchObject([{ draft: true }]);
  });

  it('stays away when the same run is published again after the maintainer marked it ready, and comes back with a later run', async () => {
    prepared(['motions'], { outcome: SERIOUS });
    await push();
    github.open[0].draft = false;
    prepared(['motions'], { outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open[0].draft).toBe(false);
    prepared(['motions'], { runId: '7002', outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open[0].draft).toBe(true);
  });

  it('is not asked for by an article that is not in the pull request', async () => {
    prepared(['motions', 'propositions']);
    writeJson(runDir, RUN_LOG_FILE, { ...log(), articles: [ready('motions'), ready('propositions', SERIOUS)] });
    const plan = readJson(runDir, 'publish-plan.json') as PublishPlan;
    plan.articles[1] = { ...plan.articles[1], status: 'left-out', leftOutReason: 'page-check-failed' };
    writePlan(runDir, plan);
    await push();
    expect(github.open[0].draft).toBe(false);
  });

  it('that GitHub refuses for an open pull request fails the job with the findings in the text, until it is made', async () => {
    prepared(['motions'], { outcome: MINOR });
    await push();
    github.trouble = (call) => (isConvert(call) ? { status: 403, message: 'Resource not accessible by integration' } : undefined);
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      prepared(['motions'], { runId: '7002', outcome: SERIOUS });
      const result = await push();
      expect(result.exitCode).toBe(1);
      expect(result.summary).toContain('Do not merge it yet');
      expect(log().publish).toMatchObject({ outcome: 'failed', reason: 'pull-request-draft' });
      expect(github.open).toMatchObject([{ draft: false }]);
      expect(github.open[0].body).toContain(DRAFT_REFUSED);
      expect(github.open[0].body).toContain('| A | unsupported |');
      expect(converted()).toBe(attempt);
    }
    github.trouble = () => undefined;
    prepared(['motions'], { runId: '7002', outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toMatchObject([{ draft: true }]);
    expect(github.open[0].body).not.toContain(DRAFT_REFUSED);
  });

  it('whose answer was lost ends in the same place after the repeat', async () => {
    prepared(['motions'], { outcome: MINOR });
    await push();
    github.trouble = (call) => (isConvert(call) ? 'lost' : undefined);
    prepared(['motions'], { runId: '7002', outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 1 });
    prepared(['motions'], { runId: '7002', outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(converted()).toBe(1);
    expect(github.open[0].draft).toBe(true);
    expect(github.open[0].body).not.toContain(DRAFT_REFUSED);
  });

  it('that GitHub refuses for a new pull request opens an ordinary one with the warning, and fails', async () => {
    github.trouble = ({ body }) => (body?.draft === true ? { status: 422, message: 'Draft pull requests are not supported in this repository.' } : undefined);
    prepared(['motions'], { outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ reason: 'pull-request-draft' });
    expect(github.open).toMatchObject([{ draft: false }]);
    expect(github.open[0].body).toContain(DRAFT_REFUSED);
    prepared(['motions'], { outcome: SERIOUS });
    expect(await push()).toMatchObject({ exitCode: 0 });
    expect(github.open).toMatchObject([{ draft: true }]);
    expect(github.open[0].body).not.toContain(DRAFT_REFUSED);
  });

  it('that GitHub says yes to and does not make fails the job too', async () => {
    const run: RunCommand = async (file, args, options) => {
      const answer = await github.run(file, args, options);
      for (const pullRequest of github.open) pullRequest.draft = false;
      return file === 'gh' && args.includes('POST') ? { ...answer, stdout: answer.stdout.replace('"draft":true', '"draft":false') } : answer;
    };
    prepared(['motions'], { outcome: SERIOUS });
    expect(await push(run)).toMatchObject({ exitCode: 1 });
    expect(log().publish).toMatchObject({ reason: 'pull-request-draft' });
    expect(github.open).toHaveLength(1);
    expect(github.open[0].body).toContain(DRAFT_REFUSED);
  });
});

describe('secrets and text from outside', () => {
  it('never shows the token, also not from an error', async () => {
    prepared(['motions']);
    const result = await push(failing('push'));
    expect(result.summary).toContain('could not be pushed');
    for (const text of [result.summary, lines.join('\n'), JSON.stringify(log()), readText(runDir, 'publish-plan.json')]) expect(text).not.toContain(TOKEN);
  });

  it('gives the runner no command and puts no title in an argument', async () => {
    const title = '::error::$(touch x) @someone';
    prepared(['motions'], { outcome: { title } });
    await push();
    expect(lines.join('\n')).not.toMatch(/::/);
    expect(repositories.commands.flatMap(({ args }) => args).join(' ')).not.toContain('touch');
    expect(github.calls.flatMap(({ args }) => args).join(' ')).not.toContain('touch');
    expect(github.open[0].body).toContain(`\`${title}\``);
  });

  it('takes the token out of the environment before anything else', async () => {
    const env: Record<string, string | undefined> = { NEWSROOM_RUN_DIR: runDir, GH_TOKEN: TOKEN, GITHUB_REPOSITORY: REPOSITORY, GITHUB_STEP_SUMMARY: path.join(runDir, 'summary') };
    // Without a run log the step ends before its first command.
    expect(await main(env)).toBe(1);
    expect(env.GH_TOKEN).toBeUndefined();
    expect(readText(runDir, 'summary')).toContain('The run log is not valid');
  });

  it.each([{ GITHUB_REPOSITORY: REPOSITORY }, { GH_TOKEN: TOKEN }])('does not start without token and repository', async (part) => {
    prepared(['motions']);
    expect(await main({ NEWSROOM_RUN_DIR: runDir, ...part })).toBe(1);
    expect(log().publish).toMatchObject({ reason: 'no-token' });
  });
});
