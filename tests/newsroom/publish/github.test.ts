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
  it('gives its number and text', async () => {
    expect(await github.findPullRequest(DATE)).toBeUndefined();
    fake.add(BRANCH, { body: null });
    expect(await github.findPullRequest(DATE)).toEqual({ number: 41, body: '' });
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

describe('opening and changing', () => {
  it('sends title and text on standard input only, and the token in the environment only', async () => {
    const number = await github.openPullRequest(DATE, TEXT);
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

  it('is never asked of a repository with an odd name', () => {
    expect(() => createGitHub({ repository: '../x', token: TOKEN, run: fake.run, clock })).toThrow('GITHUB_REPOSITORY');
  });
});
