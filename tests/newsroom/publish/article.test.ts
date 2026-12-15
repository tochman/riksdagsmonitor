/**
 * @module tests/newsroom/publish/article
 * @description Preparing one article, with the real aggregator, renderer and
 * HTMLHint, in a checkout in a temporary folder (US-0207, U5: BR1.2 to
 * BR1.4, BR1.6, NFR4.7).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareArticle } from '../../../scripts/newsroom/publish/article.js';
import { createGit } from '../../../scripts/newsroom/publish/git.js';
import { readyArticles, type PublishArticle, type ReadyArticle } from '../../../scripts/newsroom/publish/plan.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';
import { finishRun } from './finished-run.js';
import { DATE } from './outcomes.js';
import { Repositories, type Files } from './repositories.js';

const TARGET = `analysis/daily/${DATE}/motions`;
const PAGES = [`news/${DATE}-motions-en.html`, `news/${DATE}-motions-sv.html`];

let finished: string;
let runDir: string;
let repositories: Repositories;
let article: ReadyArticle;

beforeAll(async () => {
  finished = makeRunDir();
  await finishRun(finished);
  [article] = readyArticles(readJson(finished, RUN_LOG_FILE) as RunLogRecord);
});

afterAll(() => {
  removeRunDir(finished);
});

beforeEach(() => {
  runDir = makeRunDir();
  fs.cpSync(finished, runDir, { recursive: true });
  repositories = new Repositories({ 'README.md': 'readme' });
});

afterEach(() => {
  repositories.remove();
  removeRunDir(runDir);
});

const source = (name: string): string => path.join(runDir, 'articles/motions', name);
const target = (name: string): string => path.join(repositories.root, name);
const git = (): ReturnType<typeof createGit> => createGit({ root: repositories.root, clock: new TestClock() });
const prepare = (change: Partial<ReadyArticle> = {}): Promise<PublishArticle> => (
  prepareArticle({ ...article, ...change }, { runDir, root: repositories.root, date: DATE, git: git() })
);

/** Expects the article to be left out and nothing to be changed. */
async function expectLeftOut(reason: string, detail: RegExp, change: Partial<ReadyArticle> = {}): Promise<void> {
  const result = await prepare(change);
  expect(result).toMatchObject({ status: 'left-out', leftOutReason: reason, replaces: 'nothing' });
  expect(result.detail).toMatch(detail);
  expect(result.detail).not.toContain(runDir);
  expect(await git().changedFiles()).toEqual([]);
}

/** Puts an older article on main and checks that out. */
function publishBefore(files: Files): void {
  repositories.commitTo('main', files);
  repositories.checkOut();
}

describe('a good article', () => {
  it('is copied with its named files and gets two pages', async () => {
    fs.writeFileSync(source('article.sv.md.tmp'), 'unfinished');
    fs.writeFileSync(source('notes.md'), 'not named');
    expect(await prepare()).toEqual({ ...article, status: 'prepared', replaces: 'nothing' });
    expect((await git().changedFiles()).sort()).toEqual([...article.files.map((file) => `${TARGET}/${file}`), ...PAGES].sort());
    expect(fs.readFileSync(target(`${TARGET}/article.md`), 'utf8')).toBe(fs.readFileSync(source('article.md'), 'utf8'));
    expect(fs.readFileSync(target(PAGES[1]), 'utf8')).toContain('<html lang="sv"');
  });

  it('replaces an older one whole', async () => {
    publishBefore({ [`${TARGET}/old-part.md`]: 'old', [PAGES[0]]: 'old', [PAGES[1]]: 'old' });
    expect(await prepare()).toMatchObject({ status: 'prepared', replaces: 'published-article' });
    expect(fs.existsSync(target(`${TARGET}/old-part.md`))).toBe(false);
    expect(fs.readFileSync(target(PAGES[0]), 'utf8')).not.toBe('old');
  });
});

describe('files that cannot be trusted', () => {
  it.each<[string, () => void]>([
    ['a missing one', () => fs.rmSync(source('article.md'))],
    ['a link', () => { fs.rmSync(source('article.md')); fs.symlinkSync('/etc/passwd', source('article.md')); }],
    ['a folder', () => { fs.rmSync(source('article.md')); fs.mkdirSync(source('article.md')); }],
  ])('leave the article out: %s', async (_name, change) => {
    change();
    await expectLeftOut('files-invalid', /article\.md/);
  });

  it('leave the article out when a folder on the way is a link', async () => {
    const outside = path.join(runDir, 'outside');
    fs.cpSync(source('documents'), outside, { recursive: true });
    fs.rmSync(source('documents'), { recursive: true });
    fs.symlinkSync(outside, source('documents'));
    await expectLeftOut('files-invalid', /documents/);
  });

  it('leave the article out when its own folder is a link', async () => {
    fs.renameSync(path.join(runDir, 'articles/motions'), path.join(runDir, 'elsewhere'));
    fs.symlinkSync(path.join(runDir, 'elsewhere'), path.join(runDir, 'articles/motions'));
    await expectLeftOut('files-invalid', /folder/);
  });

  it.each(['../../run-log.json', '/etc/passwd', 'documents/../../x.md'])('leave the article out when a name leads outside: %s', async (name) => {
    await expectLeftOut('files-invalid', /./, { files: [...article.files, name] });
  });
});

describe('evidence that does not fit (US-0210: FR3.5)', () => {
  const change = (edit: (text: string) => string): void => {
    const text = fs.readFileSync(source('evidence.json'), 'utf8');
    fs.writeFileSync(source('evidence.json'), edit(text));
    expect(edit(text)).not.toBe(text);
  };

  it.each<[string, (text: string) => string, RegExp]>([
    ['is no JSON', () => '{', /not JSON/],
    ['belongs to another article', (text) => text.replace(`"articleId": "${DATE}-motions"`, `"articleId": "${DATE}-propositions"`), /another article/],
    ['holds an unknown field', (text) => text.replace('"articleId"', '"token": "x", "articleId"'), /unknown field/],
  ])('leaves the article out when it %s', async (_name, edit, detail) => {
    change(edit);
    await expectLeftOut('files-invalid', detail);
  });

  it('leaves the article out when the file is not there, or not named', async () => {
    await expectLeftOut('files-invalid', /evidence\.json is missing/, { files: article.files.filter((name) => name !== 'evidence.json') });
    fs.rmSync(source('evidence.json'));
    await expectLeftOut('files-invalid', /evidence\.json is missing/);
  });
});

describe('an article that cannot be published', () => {
  it('is left out when the site build would make another English text', async () => {
    fs.appendFileSync(source('article.md'), '\nOne more line.\n');
    await expectLeftOut('assembly-differs', /article\.md/);
  });

  it('is left out when the front matter differs in more than its time', async () => {
    const text = fs.readFileSync(source('article.md'), 'utf8');
    fs.writeFileSync(source('article.md'), text.replace(/^---\n/, '---\nvotes: [1]\n'));
    await expectLeftOut('assembly-differs', /article\.md/);
  });

  it('is left out, naming the file, when the Swedish headings do not match', async () => {
    fs.appendFileSync(source('article.sv.md'), '\n### En till\n');
    await expectLeftOut('render-failed', /article\.sv\.md: heading \d+/);
  });

  it('is left out when a page does not pass the check', async () => {
    const file = source('article.sv.md');
    fs.appendFileSync(file, '\nSe [här](#finns-inte).\n');
    // The last section is one the page makes itself, so the link goes into the first.
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^(## .*)$/m, '$1\n\nSe [här](#finns-inte).'));
    await expectLeftOut('page-check-failed', /finns-inte/);
  });

  it('leaves an older one as it was', async () => {
    publishBefore({ [`${TARGET}/article.md`]: 'old', [PAGES[0]]: 'old' });
    fs.appendFileSync(source('article.md'), '\nOne more line.\n');
    expect(await prepare()).toMatchObject({ status: 'left-out', replaces: 'nothing' });
    expect(await git().changedFiles()).toEqual([]);
    expect(fs.readFileSync(target(`${TARGET}/article.md`), 'utf8')).toBe('old');
  });
});

describe('a fault of the machine', () => {
  it('ends the job', async () => {
    const full = Object.assign(new Error('no space'), { code: 'ENOSPC' });
    vi.spyOn(fs, 'copyFileSync').mockImplementation(() => { throw full; });
    await expect(prepare()).rejects.toBe(full);
  });
});
