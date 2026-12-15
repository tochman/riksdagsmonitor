/**
 * @module tests/newsroom/integration/u5-publish
 * @description From a finished run folder through both steps of the publish
 * job to a pushed branch and a pull request (US-0207, U5: NFR7.2, NFR3.6).
 * The aggregator, the renderer, HTMLHint and git are the real ones; GitHub is
 * a bare repository in a temporary folder and an API in memory.
 */

import fs from 'node:fs';

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareRun } from '../../../scripts/newsroom/publish/prepare.js';
import { pushRun } from '../../../scripts/newsroom/publish/push.js';
import { setRedactionSecret } from '../../../scripts/newsroom/run-log/redact.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { renderArticlePages } from '../../../scripts/render-lib/article-pages.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';
import { FakeGitHub, REPOSITORY } from '../publish/fake-github.js';
import { finishRun, placeArticle } from '../publish/finished-run.js';
import { DATE } from '../publish/outcomes.js';
import { Repositories } from '../publish/repositories.js';

const BRANCH = `newsroom/${DATE}`;
const page = (type: string, language: string): string => `news/${DATE}-${type}-${language}.html`;
const part = (type: string, name: string): string => `analysis/daily/${DATE}/${type}/${name}`;

/** A page says when it was made; everything else must be the same. */
const withoutTimes = (text: string | undefined): string | undefined => text?.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, 'TIME');

const folders: string[] = [];
let repositories: Repositories;
let github: FakeGitHub;

const newFolder = (): string => {
  const folder = makeRunDir();
  folders.push(folder);
  return folder;
};

beforeAll(() => {
  repositories = new Repositories({ 'README.md': 'readme' });
  github = new FakeGitHub(repositories.run);
  github.commonCommit = (commit) => repositories.commonCommit(commit);
});

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterAll(() => {
  setRedactionSecret(undefined);
  repositories.remove();
  folders.forEach(removeRunDir);
});

/** The publish job from its start: a fresh checkout, and the run folder as analyse left it. */
async function publish(analysed: string): Promise<RunLogRecord> {
  const runDir = newFolder();
  fs.cpSync(analysed, runDir, { recursive: true });
  const root = repositories.checkOut();
  const clock = new TestClock();
  const { run } = github;
  expect(await prepareRun({ runDir, root, clock, repository: REPOSITORY, run })).toEqual({ exitCode: 0, ready: true });
  const result = await pushRun({ runDir, root, clock, repository: REPOSITORY, token: 'ghs_integration', run });
  expect([result.exitCode, result.summary]).toEqual([0, expect.stringContaining('Pull request #')]);
  return readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
}

// The three follow each other on one branch, as the days of a pull request do.
describe('publishing', () => {
  const motions = { runDir: '' };
  const propositions = { runDir: '' };

  it('turns a finished run into one pull request with the article in both languages', async () => {
    motions.runDir = newFolder();
    await finishRun(motions.runDir, { types: ['motions'], runId: '101' });
    const log = await publish(motions.runDir);
    expect(log.publish).toMatchObject({ outcome: 'opened', pullRequest: github.open[0].number });
    expect(github.open).toHaveLength(1);

    const changes = repositories.changes(BRANCH);
    expect(changes).toEqual(expect.arrayContaining([page('motions', 'en'), page('motions', 'sv'), part('motions', 'article.md'), part('motions', 'article.sv.md'), part('motions', 'evidence.json')]));
    expect(changes.every((file) => file.startsWith(part('motions', '')) || file.startsWith(`news/${DATE}-motions-`))).toBe(true);

    // The same shared function is what the command render-articles.ts writes its pages with.
    const site = newFolder();
    placeArticle(motions.runDir, site, 'motions');
    const pages = await renderArticlePages({ root: site, date: DATE, subfolder: 'motions', languages: ['en', 'sv'] });
    expect(pages).toHaveLength(2);
    for (const { language, html } of pages) expect(withoutTimes(repositories.show(BRANCH, page('motions', language)))).toBe(withoutTimes(html));
  });

  it('adds a later run of the same date to the same pull request', async () => {
    const before = repositories.show(BRANCH, page('motions', 'sv'));
    propositions.runDir = newFolder();
    await finishRun(propositions.runDir, { types: ['propositions'], runId: '102' });
    expect((await publish(propositions.runDir)).publish).toMatchObject({ outcome: 'updated' });
    expect(github.pullRequests).toHaveLength(1);
    expect(github.open[0].title).toBe(`Newsroom ${DATE}: 2 articles`);
    expect(repositories.show(BRANCH, page('motions', 'sv'))).toBe(before);
    expect(repositories.show(BRANCH, page('propositions', 'sv'))).toContain('lang="sv"');
    expect(repositories.git(repositories.origin, 'rev-list', '--count', `main..${BRANCH}`)).toBe('1');
  });

  it('ends in the same place when the job is started again', async () => {
    const files = (): (string | undefined)[][] => repositories.changes(BRANCH).map((file) => [file, withoutTimes(repositories.show(BRANCH, file))]);
    const [before, body] = [files(), github.open[0].body];
    expect((await publish(propositions.runDir)).publish).toMatchObject({ outcome: 'updated' });
    expect(files()).toEqual(before);
    expect(github.pullRequests).toHaveLength(1);
    expect(github.open[0].body?.match(/<!-- newsroom-run:\d+ -->/g)).toEqual(body?.match(/<!-- newsroom-run:\d+ -->/g));
  });
});
