/**
 * @module scripts/newsroom/publish/git
 * @description The checkout and the date's branch (US-0207, U5: BR1.6, BR3.2
 * to BR3.4, NFR3.2, NFR4.3, NFR4.8). Every `git` command of the job is made
 * here. Arguments are fixed words, names from `paths.ts`, checked commit
 * names, and file names after `--`. The only push goes to the date's branch,
 * and only while that branch stands where it was read. The token reaches
 * `git` through the environment, for the commands that talk to GitHub.
 */

import fs from 'node:fs';
import path from 'node:path';

import { ARTICLE_TYPES, type ArticleType } from '../analyse/outcome.js';
import type { Clock } from '../shared/clock.js';
import { runCommand, withRetry, type RunCommand } from './command.js';
import { articlePaths, articleTypeOf, branchName } from './paths.js';
import { PublishError, type PublishErrorCode } from './report.js';

/**
 * A hook left in the repository must not run beside the token, and a file
 * name is never a pattern.
 */
const ALWAYS = ['-c', 'core.hooksPath=/dev/null', '--literal-pathspecs'] as const;

const BOT = { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' } as const;

/** The line that ends every commit message of the job. */
export const SIGNED_OFF_BY = `Signed-off-by: ${BOT.name} <${BOT.email}>`;

const COMMIT = /^[0-9a-f]{40}$/;

/** The modes of regular files in a commit; a link has 120000 and a submodule 160000. */
const FILE_MODES: ReadonlySet<string> = new Set(['100644', '100755']);

export interface GitOptions {
  /** The checkout. Files below it are written and removed, so a test names a temporary folder. */
  root: string;
  /** Only the push step has it. */
  token?: string;
  run?: RunCommand;
  clock: Clock;
}

/** What the job does with `git`. */
export interface Git {
  /** The commit the date's remote branch is at, or undefined when there is no such branch. */
  remoteTip: (date: string) => Promise<string | undefined>;
  /** Files that differ between two commits of GitHub; a moved file is there twice. */
  compareCommits: (base: string, tip: string) => Promise<string[]>;
  /** Puts an article as a commit has it into the checkout; returns false when the commit has none of it. */
  takeArticle: (commit: string, date: string, type: ArticleType) => Promise<boolean>;
  /** Puts an article back as the checked out commit has it. */
  putBack: (date: string, type: ArticleType) => Promise<void>;
  /** Files of the checkout that differ from its commit: new, changed and removed ones. */
  changedFiles: () => Promise<string[]>;
  /** Makes one commit of these files. */
  commit: (files: readonly string[], message: string) => Promise<void>;
  /** Pushes the commit to the date's branch, which must still stand at `tip`, or not exist. */
  push: (date: string, tip: string | undefined) => Promise<void>;
}

const namesIn = (output: string): string[] => output.split('\0').filter((name) => name !== '');

function commitName(value: string): string {
  if (!COMMIT.test(value)) throw new PublishError('branch-read', 'GitHub gave no valid commit name.');
  return value;
}

/** An error's own words, for the end of the message. */
const wordsOf = (error: unknown): string => (error instanceof Error ? error.message : '');

/** The settings that send the token with each request, without writing it to a file or an argument. */
function tokenEnvironment(token: string): Record<string, string> {
  return {
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: authorizationHeader(token),
  };
}

/** The header `git` sends; it holds the token in another form, so it is a secret too. */
export function authorizationHeader(token: string): string {
  return `AUTHORIZATION: basic ${encodedToken(token)}`;
}

/** The token as it stands in the header. */
export function encodedToken(token: string): string {
  return Buffer.from(`x-access-token:${token}`).toString('base64');
}

export function createGit({ root, token, run = runCommand, clock }: GitOptions): Git {
  const local = async (args: readonly string[], options: { input?: string; env?: Record<string, string> } = {}): Promise<string> => (
    (await run('git', [...ALWAYS, ...args], { cwd: root, ...options })).stdout
  );
  const env = { GIT_TERMINAL_PROMPT: '0', ...(token === undefined ? {} : tokenEnvironment(token)) };
  const remote = (args: readonly string[]): Promise<string> => local(args, { env });
  /** Runs a step, and turns what went wrong into an error the maintainer can act on. */
  const as = async <T>(code: PublishErrorCode, step: () => Promise<T>): Promise<T> => {
    try {
      return await step();
    } catch (error) {
      throw error instanceof PublishError ? error : new PublishError(code, wordsOf(error));
    }
  };
  // git has one exit code for every failure, so each one is taken for a network error.
  const read = (args: readonly string[]): Promise<string> => as('branch-read', () => withRetry(() => remote(args), { clock, again: () => true }));

  async function remoteTip(date: string): Promise<string | undefined> {
    const line = await read(['ls-remote', '--refs', 'origin', `refs/heads/${branchName(date)}`]);
    return line === '' ? undefined : commitName(line.split('\t')[0]);
  }

  /** Files of a commit below these paths; anything but a regular file ends the job. */
  async function filesOf(commit: string, paths: readonly string[]): Promise<string[]> {
    return namesIn(await local(['ls-tree', '-r', '-z', '--full-tree', commit, '--', ...paths])).map((entry) => {
      const [details, file] = entry.split('\t');
      if (!FILE_MODES.has(details.split(' ')[0])) throw new PublishError('branch-content', file);
      return file;
    });
  }

  /** Empties the article's places, then fills them from a commit. */
  async function fillFrom(commit: string, date: string, type: ArticleType): Promise<boolean> {
    const files = await filesOf(commit, articlePaths(date, type));
    for (const place of articlePaths(date, type)) fs.rmSync(path.join(root, place), { recursive: true, force: true });
    if (files.length > 0) await local(['checkout', '-q', commit, '--', ...files]);
    return files.length > 0;
  }

  async function push(date: string, tip: string | undefined): Promise<void> {
    const ref = `refs/heads/${branchName(date)}`;
    try {
      await remote(['push', `--force-with-lease=${ref}:${tip === undefined ? '' : commitName(tip)}`, 'origin', `HEAD:${ref}`]);
    } catch (error) {
      const own = (await local(['rev-parse', 'HEAD'])).trim();
      // Where the branch stands tells what happened. When that cannot be read either, the push has failed.
      const now = await remote(['ls-remote', '--refs', 'origin', ref]).then((line) => line.split('\t')[0], () => tip ?? '');
      if (now === own) return;
      throw new PublishError(now === (tip ?? '') ? 'push' : 'branch-moved', wordsOf(error));
    }
  }

  return {
    remoteTip,
    async compareCommits(base, tip) {
      const commits = [commitName(base), commitName(tip)];
      await read(['fetch', '-q', '--no-tags', '--no-write-fetch-head', '--depth=1', 'origin', ...commits]);
      return as('branch-read', async () => namesIn(await local(['diff', '--name-only', '--no-renames', '-z', ...commits])));
    },
    takeArticle: (commit, date, type) => as('branch-read', () => fillFrom(commitName(commit), date, type)),
    async putBack(date, type) {
      await fillFrom('HEAD', date, type);
    },
    async changedFiles() {
      const entries = namesIn(await local(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames']));
      // Each entry is two letters for what changed, a space, and the name.
      return entries.map((entry) => entry.slice(3));
    },
    commit: (files, message) => as('commit', async () => {
      if (files.length === 0) throw new PublishError('commit', 'The articles are the same as the published ones.');
      await local(['add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'], { input: files.join('\0') });
      await local(['-c', `user.name=${BOT.name}`, '-c', `user.email=${BOT.email}`, 'commit', '-q', '--no-gpg-sign', '-F', '-'], { input: message });
    }),
    push,
  };
}

/** What became of the articles that the date's open pull request already had. */
export interface KeptArticles {
  /** Types taken over as they stand on the branch. */
  kept: ArticleType[];
  /** Types that someone removed on the branch; they stay removed. */
  removed: ArticleType[];
  /** Types this run has made again. */
  replaced: ArticleType[];
  /** Other files changed on the branch; they are not taken over. */
  notTaken: string[];
}

/** What the comparison needs. */
export interface BranchState {
  date: string;
  /** The types this run publishes. */
  prepared: readonly ArticleType[];
  /** The commit on main that the branch started from. */
  base: string;
  tip: string;
}

/**
 * Takes over from the branch what this run does not replace, with the
 * maintainer's changes. Only types the branch changed itself are taken: for
 * the others the checkout may have something newer.
 */
export async function keepArticles(git: Git, { date, prepared, base, tip }: BranchState): Promise<KeptArticles> {
  const changed = await git.compareCommits(base, tip);
  const types = new Set(changed.map((file) => articleTypeOf(date, file)));
  const result: KeptArticles = {
    kept: [],
    removed: [],
    replaced: prepared.filter((type) => types.has(type)),
    notTaken: changed.filter((file) => articleTypeOf(date, file) === undefined),
  };
  for (const type of ARTICLE_TYPES) {
    if (!types.has(type) || prepared.includes(type)) continue;
    (await git.takeArticle(tip, date, type) ? result.kept : result.removed).push(type);
  }
  return result;
}
