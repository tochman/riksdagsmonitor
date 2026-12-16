/**
 * @module tests/newsroom/publish/github
 * @description The date's open pull request, at a GitHub in memory (US-0207,
 * U5: BR3.1, NFR3.4, NFR4.6).
 */

import { beforeEach, describe, expect, it } from 'vitest';

import { createGitHub, type GitHub } from '../../../scripts/newsroom/publish/github.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import { FakeGitHub, REPOSITORY } from './fake-github.js';
import { failureOf } from './failures.js';
import { DATE } from './outcomes.js';

const BRANCH = `newsroom/${DATE}`;
const TOKEN = 'ghs_test-token-value';
const COMMIT = 'a'.repeat(40);
const TEXT = { title: 'Newsroom 2026-12-15: 1 article', body: 'Text with `$(id)`' };

let fake: FakeGitHub;
let clock: TestClock;
let github: GitHub;

beforeEach(() => {
  fake = new FakeGitHub();
  clock = new TestClock();
  github = createGitHub({ repository: REPOSITORY, token: TOKEN, run: fake.run, clock });
});

describe('finding the open pull request', () => {
  it('gives its number and text, and whether it is a draft', async () => {
    expect(await github.findPullRequest(DATE)).toBeUndefined();
    const found = fake.add(BRANCH, { body: null });
    expect(await github.findPullRequest(DATE)).toEqual({ number: 41, body: '', draft: false, nodeId: 'PR_41' });
    found.draft = true;
    expect(await github.findPullRequest(DATE)).toMatchObject({ draft: true });
  });

  it('sees no closed one, and none from a fork', async () => {
    fake.add(BRANCH, { state: 'closed' });
    fake.add(BRANCH, { head: { ref: BRANCH, repo: { full_name: 'someone/site' } }, user: { login: 'someone' } });
    fake.add(BRANCH, { head: { ref: BRANCH, repo: null }, user: { login: 'someone' } });
    expect(await github.findPullRequest(DATE)).toBeUndefined();
  });

  it.each([
    ['by someone else', { user: { login: 'maintainer' } }],
    ['into another branch', { base: { ref: 'develop' } }],
  ])('stops at one %s, and names it', async (_name, change) => {
    fake.add(BRANCH, change);
    await expect(github.findPullRequest(DATE)).rejects.toMatchObject({ code: 'pull-request-by-someone-else', message: expect.stringContaining('#41') as string });
  });

  it.each(['network', { status: 502, message: 'Bad gateway' }] as const)('tries three times after %j', async (trouble) => {
    fake.trouble = () => trouble;
    expect(await failureOf(clock, github.findPullRequest(DATE))).toMatchObject({ code: 'branch-read' });
    expect(fake.calls).toHaveLength(3);
  });

  it('tries once after a refusal, and stops at an answer that is no list', async () => {
    fake.trouble = () => ({ status: 404, message: 'Not Found' });
    await expect(github.findPullRequest(DATE)).rejects.toMatchObject({ code: 'branch-read' });
    expect(fake.calls).toHaveLength(1);
    const odd = createGitHub({ repository: REPOSITORY, token: TOKEN, run: () => Promise.resolve({ stdout: '{}', stderr: '' }), clock });
    await expect(odd.findPullRequest(DATE)).rejects.toMatchObject({ code: 'branch-read' });
    const broken = createGitHub({ repository: REPOSITORY, token: TOKEN, run: () => Promise.resolve({ stdout: '<html>', stderr: '' }), clock });
    await expect(broken.findPullRequest(DATE)).rejects.toMatchObject({ code: 'branch-read' });
  });
});

describe('the common commit', () => {
  it('comes from the comparison with main', async () => {
    fake.commonCommit = (commit) => (commit === COMMIT ? 'b'.repeat(40) : undefined);
    expect(await github.commonCommit(COMMIT)).toBe('b'.repeat(40));
  });

  it('is an error when there is none', async () => {
    await expect(github.commonCommit(COMMIT)).rejects.toMatchObject({ code: 'branch-read' });
  });
});

describe('drafts (US-0209)', () => {
  it('opens one, and says what GitHub made of it', async () => {
    expect(await github.openPullRequest(DATE, { ...TEXT, draft: true })).toEqual({ number: 41, draft: true });
    expect(fake.open).toMatchObject([{ draft: true }]);
  });

  it('tells a refused draft from any other refusal', async () => {
    fake.trouble = () => ({ status: 422, message: 'Draft pull requests are not supported in this repository.' });
    await expect(github.openPullRequest(DATE, { ...TEXT, draft: true })).rejects.toMatchObject({ code: 'pull-request-draft' });
    await expect(github.openPullRequest(DATE, TEXT)).rejects.toMatchObject({ code: 'pull-request-open' });
    fake.trouble = () => ({ status: 422, message: 'Validation Failed' });
    await expect(github.openPullRequest(DATE, { ...TEXT, draft: true })).rejects.toMatchObject({ code: 'pull-request-open' });
  });

  it('makes an open one a draft, with everything on standard input', async () => {
    const { node_id: nodeId } = fake.add(BRANCH);
    await github.convertToDraft(nodeId);
    expect(fake.open[0].draft).toBe(true);
    const [{ args, body, env }] = fake.calls;
    expect(body).toMatchObject({ variables: { id: nodeId }, query: expect.stringContaining('convertPullRequestToDraft') as string });
    expect(args.join(' ')).not.toContain(nodeId);
    expect(env.GH_TOKEN).toBe(TOKEN);
  });

  it.each<[string, string]>([
    ['an error', '{"errors":[{"message":"Resource not accessible by integration"}]}'],
    ['a pull request that is no draft', '{"data":{"convertPullRequestToDraft":{"pullRequest":{"isDraft":false}}}}'],
    ['no JSON', '<html>'],
  ])('does not believe an answer with %s', async (_name, stdout) => {
    const odd = createGitHub({ repository: REPOSITORY, token: TOKEN, run: () => Promise.resolve({ stdout, stderr: '' }), clock });
    await expect(odd.convertToDraft('PR_41')).rejects.toMatchObject({ code: 'pull-request-draft' });
  });

  it('tries only once, and not at all without the pull request\'s id', async () => {
    fake.trouble = () => 'network';
    await expect(github.convertToDraft('PR_41')).rejects.toMatchObject({ code: 'pull-request-draft' });
    await expect(github.convertToDraft('')).rejects.toMatchObject({ code: 'pull-request-draft' });
    expect(fake.calls).toHaveLength(1);
  });
});

describe('opening and changing', () => {
  it('sends title and text on standard input only, and the token in the environment only', async () => {
    const { number, draft } = await github.openPullRequest(DATE, TEXT);
    expect(draft).toBe(false);
    await github.updatePullRequest(number, { ...TEXT, body: 'Second text' });
    expect(fake.open).toMatchObject([{ number, title: TEXT.title, body: 'Second text', base: { ref: 'main' }, head: { ref: BRANCH } }]);
    expect(fake.calls.map(({ method, path }) => `${method} ${path}`)).toEqual([`POST repos/${REPOSITORY}/pulls`, `PATCH repos/${REPOSITORY}/pulls/${number}`]);
    for (const { args, env } of fake.calls) {
      expect(args.join(' ')).not.toMatch(/\$\(id\)|Newsroom|ghs_/);
      expect(env.GH_TOKEN).toBe(TOKEN);
    }
  });

  it('names the setting when GitHub does not let Actions open pull requests', async () => {
    fake.trouble = () => ({ status: 403, message: 'GitHub Actions is not permitted to create or approve pull requests.' });
    await expect(github.openPullRequest(DATE, TEXT)).rejects.toMatchObject({ code: 'pull-requests-not-permitted' });
  });

  it.each(['network', { status: 500, message: 'x' }, { status: 403, message: 'Forbidden' }] as const)('tries a change only once, also after %j', async (trouble) => {
    fake.trouble = () => trouble;
    await expect(github.openPullRequest(DATE, TEXT)).rejects.toMatchObject({ code: 'pull-request-open' });
    await expect(github.updatePullRequest(41, TEXT)).rejects.toMatchObject({ code: 'pull-request-update' });
    expect(fake.calls).toHaveLength(2);
  });

  it('never marks a pull request as ready, closes it or merges it', async () => {
    await github.openPullRequest(DATE, { ...TEXT, draft: true });
    await github.convertToDraft('PR_41');
    expect(JSON.stringify(fake.calls.map(({ path, body }) => ({ path, body })))).not.toMatch(/ReadyForReview|closed|merge/i);
  });

  it('is never asked of a repository with an odd name', () => {
    expect(() => createGitHub({ repository: '../x', token: TOKEN, run: fake.run, clock })).toThrow('GITHUB_REPOSITORY');
  });
});
