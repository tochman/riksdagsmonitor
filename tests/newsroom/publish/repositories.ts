/**
 * @module tests/newsroom/publish/repositories
 * @description Git repositories in a temporary folder for the publish tests:
 * a bare one that stands in for GitHub, and a checkout like the workflow's,
 * one commit deep and on no branch. Every command here names the folder it
 * runs in, and neither the project's repository nor the person's git
 * settings are read or changed.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { runCommand, type RunCommand } from '../../../scripts/newsroom/publish/command.js';

/** Files by their path in the repository; null removes one. */
export type Files = Readonly<Record<string, string | null>>;

/** One command the code under test ran. */
export interface RecordedCommand {
  file: string;
  args: readonly string[];
  input: string | undefined;
  env: Readonly<Record<string, string | undefined>>;
}

const MAINTAINER = { GIT_AUTHOR_NAME: 'Maintainer', GIT_AUTHOR_EMAIL: 'm@example.org', GIT_COMMITTER_NAME: 'Maintainer', GIT_COMMITTER_EMAIL: 'm@example.org' };

/** Writes files below a folder; null removes one. */
export function putFiles(folder: string, files: Files): void {
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(folder, name);
    if (text === null) {
      fs.rmSync(file, { recursive: true, force: true });
      continue;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}

/** The stand-in for GitHub, the workflow's checkout, and a maintainer who works beside it. */
export class Repositories {
  readonly folder = fs.mkdtempSync(path.join(os.tmpdir(), 'newsroom-u5-'));
  readonly origin = path.join(this.folder, 'origin.git');
  /** The workflow's checkout; the code under test works here. */
  root = path.join(this.folder, 'checkout');
  readonly commands: RecordedCommand[] = [];
  private readonly maintainer = path.join(this.folder, 'maintainer');
  private checkouts = 0;
  private readonly environment = { GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_SYSTEM: process.env.GIT_CONFIG_SYSTEM };

  constructor(files: Files) {
    // Also for the commands of the code under test, which inherit the environment.
    process.env.GIT_CONFIG_GLOBAL = '/dev/null';
    process.env.GIT_CONFIG_SYSTEM = '/dev/null';
    this.git(this.folder, 'init', '-q', '--bare', '--initial-branch=main', this.origin);
    this.git(this.folder, 'clone', '-q', this.origin, this.maintainer);
    this.commitTo('main', files);
    this.checkOut();
  }

  /** Runs git in one of the temporary folders and returns what it printed. */
  git(folder: string, ...args: string[]): string {
    if (!folder.startsWith(this.folder)) throw new Error(`not a test folder: ${folder}`);
    return execFileSync('git', args, { cwd: folder, encoding: 'utf8', env: { ...process.env, ...MAINTAINER }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  }

  /** Commits files to a branch of the stand-in for GitHub, as the maintainer, and returns the commit. */
  commitTo(branch: string, files: Files, from = branch): string {
    const exists = this.tip(from) !== undefined;
    if (exists) {
      this.git(this.maintainer, 'fetch', '-q', 'origin', `refs/heads/${from}`);
      this.git(this.maintainer, 'checkout', '-q', '--detach', 'FETCH_HEAD');
    }
    putFiles(this.maintainer, files);
    this.git(this.maintainer, 'add', '-A');
    this.git(this.maintainer, 'commit', '-q', '-m', 'Work by the maintainer');
    this.git(this.maintainer, 'push', '-q', 'origin', `HEAD:refs/heads/${branch}`);
    return this.git(this.maintainer, 'rev-parse', 'HEAD');
  }

  /** A fresh checkout of a commit, as each start of the job has. */
  checkOut(commit = 'main'): string {
    this.checkouts += 1;
    this.root = path.join(this.folder, `checkout-${this.checkouts}`);
    this.git(this.folder, 'clone', '-q', '--no-checkout', '--depth', '1', '--no-single-branch', `file://${this.origin}`, this.root);
    this.git(this.root, 'fetch', '-q', '--depth', '1', 'origin', commit);
    this.git(this.root, 'checkout', '-q', '--detach', 'FETCH_HEAD');
    return this.root;
  }

  /** Where a branch of the stand-in for GitHub is. */
  tip(branch: string): string | undefined {
    const found = this.git(this.folder, 'ls-remote', this.origin, `refs/heads/${branch}`).split('\t')[0];
    return found === '' ? undefined : found;
  }

  /** A file on a branch, or undefined. */
  show(branch: string, file: string): string | undefined {
    try {
      return execFileSync('git', ['show', `refs/heads/${branch}:${file}`], { cwd: this.origin, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch {
      return undefined;
    }
  }

  /** The files a branch changes compared with another commit. */
  changes(branch: string, from = 'main'): string[] {
    return this.git(this.origin, 'diff', '--name-only', '--no-renames', from, `refs/heads/${branch}`).split('\n').filter((line) => line !== '');
  }

  /** The commit both branches come from, as GitHub's comparison gives it. */
  commonCommit(branchOrCommit: string): string {
    return this.git(this.origin, 'merge-base', 'main', branchOrCommit);
  }

  /** The real command runner, which also writes down each command. */
  readonly run: RunCommand = (file, args, options = {}) => {
    this.commands.push({ file, args, input: options.input, env: options.env ?? {} });
    return runCommand(file, args, options);
  };

  remove(): void {
    for (const [name, value] of Object.entries(this.environment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    fs.rmSync(this.folder, { recursive: true, force: true });
  }
}
