/**
 * @module tests/newsroom/publish/git
 * @description The date's branch, against a real repository in a temporary
 * folder (US-0207, U5: BR1.6, BR3.2 to BR3.4, NFR3.2, NFR4.3, NFR4.8).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { CommandError, type RunCommand } from '../../../scripts/newsroom/publish/command.js';
import { createGit, keepArticles, type Git, type KeptArticles } from '../../../scripts/newsroom/publish/git.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import { failureOf } from './failures.js';
import { DATE } from './outcomes.js';
import { Repositories, putFiles, type Files } from './repositories.js';

const TOKEN = 'ghs_test-token-value';
const BRANCH = `newsroom/${DATE}`;
const folderOf = (type: ArticleType): string => `analysis/daily/${DATE}/${type}`;

/** A small article: its folder and both pages. */
const article = (type: ArticleType, text: string): Record<string, string> => ({
  [`${folderOf(type)}/article.md`]: text,
  [`${folderOf(type)}/documents/HD1-analysis.md`]: text,
  [`news/${DATE}-${type}-en.html`]: text,
  [`news/${DATE}-${type}-sv.html`]: text,
});

let repositories: Repositories;
let clock: TestClock;

beforeEach(() => {
  repositories = new Repositories({ 'README.md': 'readme', 'news/index.html': 'index' });
  clock = new TestClock();
});

afterEach(() => {
  repositories.remove();
});

const gitAt = (run: RunCommand = repositories.run): Git => createGit({ root: repositories.root, token: TOKEN, run, clock });

/** Puts files in the checkout and pushes them as one commit. */
async function publish(files: Files, tip?: string): Promise<void> {
  const git = gitAt();
  putFiles(repositories.root, files);
  await git.commit(await git.changedFiles(), 'Articles');
  await git.push(DATE, tip);
}

/** Takes over what the branch has, as the push step does for an open pull request. */
async function keep(prepared: readonly ArticleType[]): Promise<KeptArticles> {
  const tip = repositories.tip(BRANCH) ?? '';
  return keepArticles(gitAt(), { date: DATE, prepared, base: repositories.commonCommit(tip), tip });
}

describe('pushing the branch (BR3.4)', () => {
  it('makes a new one with one commit on the checked out commit', async () => {
    expect(await gitAt().remoteTip(DATE)).toBeUndefined();
    await publish(article('motions', 'new'));
    expect(await gitAt().remoteTip(DATE)).toBe(repositories.tip(BRANCH));
    expect(repositories.git(repositories.origin, 'rev-list', '--count', `main..${BRANCH}`)).toBe('1');
    expect(repositories.changes(BRANCH)).toEqual(Object.keys(article('motions', '')).sort());
    expect(repositories.git(repositories.origin, 'log', '-1', '--format=%an <%ae>', BRANCH)).toBe('github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>');
  });

  it('replaces the one that was read', async () => {
    const tip = repositories.commitTo(BRANCH, article('motions', 'old'), 'main');
    await publish(article('propositions', 'new'), tip);
    expect(repositories.show(BRANCH, `${folderOf('motions')}/article.md`)).toBeUndefined();
    expect(repositories.show(BRANCH, `${folderOf('propositions')}/article.md`)).toBe('new');
  });

  it.each(['moved', 'made'] as const)('changes nothing when the branch was %s meanwhile', async (what) => {
    const tip = what === 'moved' ? repositories.commitTo(BRANCH, article('motions', 'old'), 'main') : undefined;
    const theirs = repositories.commitTo(BRANCH, { 'x.md': 'theirs' }, what === 'moved' ? BRANCH : 'main');
    await expect(publish(article('motions', 'new'), tip)).rejects.toMatchObject({ code: 'branch-moved' });
    expect(repositories.tip(BRANCH)).toBe(theirs);
  });

  it('goes on when the push went through but its answer was lost', async () => {
    const lost: RunCommand = async (file, args, options) => {
      const result = await repositories.run(file, args, options);
      if (args.includes('push')) throw new CommandError('git', { stderr: 'the remote end hung up' });
      return result;
    };
    const git = gitAt(lost);
    putFiles(repositories.root, article('motions', 'new'));
    await git.commit(await git.changedFiles(), 'Articles');
    await git.push(DATE, undefined);
    expect(repositories.show(BRANCH, `${folderOf('motions')}/article.md`)).toBe('new');
  });

  it('says that the push failed when the branch did not move', async () => {
    const down: RunCommand = (file, args, options) => (
      args.includes('push') ? Promise.reject(new CommandError('git', { stderr: 'fatal: 500' })) : repositories.run(file, args, options)
    );
    const git = gitAt(down);
    putFiles(repositories.root, article('motions', 'new'));
    await git.commit(await git.changedFiles(), 'Articles');
    await expect(git.push(DATE, undefined)).rejects.toMatchObject({ code: 'push', message: expect.stringContaining('fatal: 500') as string });
  });
});

describe('reading the branch', () => {
  it('tries three times, and then says that nothing was pushed', async () => {
    let tries = 0;
    const down: RunCommand = () => { tries += 1; return Promise.reject(new CommandError('git', { stderr: 'could not resolve host' })); };
    expect(await failureOf(clock, gitAt(down).remoteTip(DATE))).toMatchObject({ code: 'branch-read' });
    expect(tries).toBe(3);
  });

  it('refuses a commit name that is none', async () => {
    await expect(keepArticles(gitAt(), { date: DATE, prepared: [], base: '--upload-pack=x', tip: 'HEAD' })).rejects.toMatchObject({ code: 'branch-read' });
  });
});

describe('articles that stay in the pull request (BR3.2)', () => {
  it('keeps another type with the maintainer\'s change, and replaces the same type', async () => {
    repositories.commitTo(BRANCH, { ...article('motions', 'first'), ...article('propositions', 'first') }, 'main');
    const tip = repositories.commitTo(BRANCH, { [`${folderOf('motions')}/article.sv.md`]: 'corrected', [`news/${DATE}-motions-sv.html`]: 'corrected' });
    putFiles(repositories.root, { ...article('propositions', 'second') });
    expect(await keep(['propositions'])).toEqual({ kept: ['motions'], removed: [], replaced: ['propositions'], notTaken: [] });
    await publish({}, tip);
    expect(repositories.show(BRANCH, `${folderOf('motions')}/article.sv.md`)).toBe('corrected');
    expect(repositories.show(BRANCH, `news/${DATE}-motions-sv.html`)).toBe('corrected');
    expect(repositories.show(BRANCH, `${folderOf('motions')}/documents/HD1-analysis.md`)).toBe('first');
    expect(repositories.show(BRANCH, `${folderOf('propositions')}/article.md`)).toBe('second');
  });

  it('keeps a removed article removed, also when main has it', async () => {
    repositories.commitTo('main', article('motions', 'published'));
    const tip = repositories.commitTo(BRANCH, Object.fromEntries(Object.keys(article('motions', '')).map((file) => [file, null])), 'main');
    repositories.checkOut();
    putFiles(repositories.root, article('propositions', 'new'));
    expect(await keep(['propositions'])).toMatchObject({ kept: [], removed: ['motions'] });
    await publish({}, tip);
    expect(repositories.show(BRANCH, `${folderOf('motions')}/article.md`)).toBeUndefined();
    expect(repositories.show(BRANCH, `news/${DATE}-motions-en.html`)).toBeUndefined();
  });

  it('does not take a type the branch never changed, although main moved on', async () => {
    const tip = repositories.commitTo(BRANCH, article('propositions', 'first'), 'main');
    repositories.commitTo('main', article('motions', 'published since'));
    repositories.checkOut();
    putFiles(repositories.root, article('interpellations', 'new'));
    expect(await keep(['interpellations'])).toMatchObject({ kept: ['propositions'], removed: [] });
    await publish({}, tip);
    expect(repositories.show(BRANCH, `${folderOf('motions')}/article.md`)).toBe('published since');
  });

  it('names every other file on the branch and takes none of them', async () => {
    const tip = repositories.commitTo(BRANCH, { ...article('motions', 'first'), 'notes.md': 'x', [`analysis/daily/${DATE}/extra/a.md`]: 'x', 'news/index.html': 'changed' }, 'main');
    putFiles(repositories.root, article('propositions', 'new'));
    expect((await keep(['propositions'])).notTaken).toEqual([`analysis/daily/${DATE}/extra/a.md`, 'news/index.html', 'notes.md']);
    await publish({}, tip);
    expect(repositories.show(BRANCH, 'notes.md')).toBeUndefined();
    expect(repositories.show(BRANCH, 'news/index.html')).toBe('index');
  });

  it('sees a moved file at both places', async () => {
    repositories.commitTo('main', { 'docs/long.md': 'the same text\n'.repeat(50) });
    repositories.commitTo(BRANCH, { 'docs/long.md': null, [`${folderOf('motions')}/long.md`]: 'the same text\n'.repeat(50) }, 'main');
    repositories.checkOut();
    expect(await keep(['propositions'])).toMatchObject({ kept: ['motions'], notTaken: ['docs/long.md'] });
  });

  it('fails on a link in an article, and names it', async () => {
    const folder = path.join(repositories.folder, 'maintainer', folderOf('motions'));
    fs.mkdirSync(folder, { recursive: true });
    fs.symlinkSync('/etc/passwd', path.join(folder, 'article.md'));
    repositories.commitTo(BRANCH, {}, 'main');
    await expect(keep(['propositions'])).rejects.toMatchObject({ code: 'branch-content', message: expect.stringContaining('motions/article.md') as string });
  });
});

describe('putting an article back (BR1.6)', () => {
  it.each<[string, Record<string, string>]>([
    ['a new article', {}],
    ['a replaced article', article('motions', 'published')],
    ['an article with only a page', { [`news/${DATE}-motions-en.html`]: 'published' }],
  ])('leaves the checkout as it was: %s', async (_name, before) => {
    if (Object.keys(before).length > 0) repositories.commitTo('main', before);
    repositories.checkOut();
    putFiles(repositories.root, { ...article('motions', 'new'), [`${folderOf('motions')}/extra.md`]: 'new' });
    const git = gitAt();
    await git.putBack(DATE, 'motions');
    expect(await git.changedFiles()).toEqual([]);
    expect(fs.existsSync(path.join(repositories.root, folderOf('motions')))).toBe(Object.keys(before).length === 4);
  });
});

describe('the changed files', () => {
  it('are new, changed and removed ones, with any name', async () => {
    putFiles(repositories.root, { 'README.md': 'changed', 'news/index.html': null, 'a b/å "q".md': 'new' });
    expect((await gitAt().changedFiles()).sort()).toEqual(['README.md', 'a b/å "q".md', 'news/index.html']);
  });

  it('cannot be committed when there are none', async () => {
    await expect(gitAt().commit([], 'Articles')).rejects.toMatchObject({ code: 'commit' });
  });
});

describe('the commands', () => {
  it('never hold the token, and only those that reach GitHub get it', async () => {
    const tip = repositories.commitTo(BRANCH, article('motions', 'first'), 'main');
    putFiles(repositories.root, article('propositions', 'new'));
    await gitAt().remoteTip(DATE);
    await keep(['propositions']);
    await publish({}, tip);

    const header = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${TOKEN}`).toString('base64')}`;
    for (const { args, input, env } of repositories.commands) {
      const remote = args.some((arg) => ['ls-remote', 'fetch', 'push'].includes(arg));
      expect([args.join(' '), env.GIT_CONFIG_VALUE_0]).toEqual([args.join(' '), remote ? header : undefined]);
      expect(`${args.join(' ')}${input ?? ''}`).not.toContain(TOKEN);
      expect(args.slice(0, 2)).toEqual(['-c', 'core.hooksPath=/dev/null']);
    }
    expect(fs.readFileSync(path.join(repositories.root, '.git/config'), 'utf8')).not.toContain('AUTHORIZATION');
  });

  it('push only to the date\'s branch, and never merge', async () => {
    const tip = repositories.commitTo(BRANCH, article('motions', 'first'), 'main');
    expect(await gitAt().remoteTip(DATE)).toBe(tip);
    await keep(['propositions']);
    await publish(article('propositions', 'new'), tip);
    await gitAt().putBack(DATE, 'interpellations');
    const words = new Set(repositories.commands.map(({ args }) => args.find((arg) => /^[a-z]+(?:-[a-z]+)*$/.test(arg))));
    expect([...words].sort()).toEqual(['add', 'checkout', 'commit', 'diff', 'fetch', 'ls-remote', 'ls-tree', 'push', 'status']);
    const pushes = repositories.commands.filter(({ args }) => args.includes('push'));
    expect(pushes.map(({ args }) => args.slice(args.indexOf('push')))).toEqual([
      ['push', `--force-with-lease=refs/heads/${BRANCH}:${tip}`, 'origin', `HEAD:refs/heads/${BRANCH}`],
    ]);
  });

  it('do not run a hook left in the repository', async () => {
    const hook = path.join(repositories.root, '.git/hooks/pre-push');
    fs.mkdirSync(path.dirname(hook), { recursive: true });
    fs.writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    await publish(article('motions', 'new'));
    expect(repositories.tip(BRANCH)).toBeDefined();
  });
});
