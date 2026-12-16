/**
 * @module tests/newsroom/publish/prepare
 * @description The first step of the publish job: what it lets through and
 * how it ends (US-0207, U5: BR1.1, BR1.5, BR1.6, NFR3.5, NFR8.4).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { BUNDLE_FILE } from '../../../scripts/newsroom/bundle/types.js';
import { createGit } from '../../../scripts/newsroom/publish/git.js';
import { PLAN_FILE, readPlan } from '../../../scripts/newsroom/publish/plan.js';
import { main, prepareRun, type PrepareResult } from '../../../scripts/newsroom/publish/prepare.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeRunDir, makeRunLog, readJson, readText, removeRunDir, writeJson } from '../helpers.js';
import { finishRun } from './finished-run.js';
import { DATE, dropped } from './outcomes.js';
import { Repositories, putFiles } from './repositories.js';

let finished: string;
let runDir: string;
let repositories: Repositories;
let lines: string[];

beforeAll(async () => {
  finished = makeRunDir();
  await finishRun(finished, { types: ['propositions', 'motions'] });
});

afterAll(() => {
  removeRunDir(finished);
});

beforeEach(() => {
  runDir = makeRunDir();
  repositories = new Repositories({ 'README.md': 'readme' });
  lines = [];
  vi.spyOn(console, 'log').mockImplementation((line: string) => { lines.push(line); });
});

afterEach(() => {
  vi.restoreAllMocks();
  repositories.remove();
  removeRunDir(runDir);
});

const log = (): RunLogRecord => readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
const prepare = (): Promise<PrepareResult> => prepareRun({ runDir, root: repositories.root, clock: new TestClock(), repository: 'owner/site' });
const changed = (): Promise<string[]> => createGit({ root: repositories.root, clock: new TestClock() }).changedFiles();

/** Puts the finished run in place, with its run log changed. */
function useFinished(change: Partial<RunLogRecord> = {}): void {
  fs.cpSync(finished, runDir, { recursive: true });
  writeJson(runDir, RUN_LOG_FILE, { ...log(), ...change });
}

const spoil = (type: string): void => fs.appendFileSync(path.join(runDir, 'articles', type, 'article.md'), '\nOne more line.\n');

describe('a run without a ready article', () => {
  it.each<[string, Partial<RunLogRecord>, string]>([
    ['no new documents', { stopReason: 'no-new-documents' }, 'no-new-documents'],
    ['a source that cannot be reached', { stopReason: 'mcp-unavailable' }, 'mcp-unavailable'],
    ['only dropped articles', { articles: [dropped('motions')] }, 'no article was ready'],
  ])('ends well without a bundle: %s', async (_name, change, reason) => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ runId: '12', ...change }));
    const result = await prepare();
    expect(result).toMatchObject({ exitCode: 0, ready: false });
    expect(result.summary).toContain(`Nothing to publish: ${reason}.`);
    expect(log().publish).toEqual({ outcome: 'nothing-to-publish', articles: [], reason });
    expect(log().jobs.at(-1)).toMatchObject({ name: 'publish', exit: 'ok' });
    expect(fs.existsSync(path.join(runDir, PLAN_FILE))).toBe(false);
    expect(await changed()).toEqual([]);
  });
});

describe('a run with ready articles', () => {
  it('prepares them and leaves the rest to the next step', async () => {
    useFinished();
    expect(await prepare()).toEqual({ exitCode: 0, ready: true });
    expect(readPlan(runDir)).toMatchObject({ runId: '1234567', runDate: DATE, articles: [{ documentType: 'motions', status: 'prepared' }, { documentType: 'propositions', status: 'prepared' }] });
    expect(log().publish).toBeUndefined();
    expect(lines).toEqual(['newsroom publish: motions prepared', 'newsroom publish: propositions prepared']);
  });

  it('goes on when one of two is left out', async () => {
    useFinished();
    spoil('motions');
    expect(await prepare()).toMatchObject({ exitCode: 0, ready: true });
    expect(readPlan(runDir).articles.map(({ status }) => status)).toEqual(['left-out', 'prepared']);
    expect(lines[0]).toBe('newsroom publish: motions left out, assembly-differs');
    expect((await changed()).filter((file) => file.includes('motions'))).toEqual([]);
  });

  it('fails when every one is left out, and says why', async () => {
    useFinished();
    spoil('motions');
    spoil('propositions');
    const result = await prepare();
    expect(result).toMatchObject({ exitCode: 1, ready: false });
    expect(result.summary).toContain('Every ready article was left out');
    expect(result.summary).toContain('assembly-differs');
    expect(log().publish).toMatchObject({ outcome: 'failed', reason: 'every-article-left-out', articles: [{ reason: 'assembly-differs' }, { reason: 'assembly-differs' }] });
    expect(log().jobs.at(-1)).toMatchObject({ exit: 'error', errorType: 'PublishError' });
  });
});

describe('a run that must not be published', () => {
  it.each<[string, Partial<RunLogRecord>, string]>([
    ['no mark of the sources', { sourcesFrom: undefined }, 'stand-in'],
    ['a stand-in for Claude', { claudeFrom: 'stand-in' }, 'stand-in'],
    ['a run id that is no number', { runId: 'local-1' }, 'run-log'],
    ['an outcome that is not valid', { articles: [{ status: 'ready' }] }, 'run-log'],
  ])('fails before any change: %s', async (_name, change, reason) => {
    useFinished(change);
    expect(await prepare()).toMatchObject({ exitCode: 1, ready: false });
    expect(log().publish).toMatchObject({ outcome: 'failed', reason });
    expect(await changed()).toEqual([]);
  });

  it('is refused as test output also when its articles have complete reviews (US-0209)', async () => {
    useFinished({ claudeFrom: 'stand-in' });
    expect(log().articles).toMatchObject([{ reviews: [{ status: 'reported' }, { status: 'reported' }] }, { reviews: [{ status: 'reported' }, { status: 'reported' }] }]);
    expect(await prepare()).toMatchObject({ exitCode: 1, ready: false });
    expect(log().publish).toMatchObject({ reason: 'stand-in' });
  });

  it('fails on a bundle that is missing or has a bad date', async () => {
    useFinished();
    fs.rmSync(path.join(runDir, BUNDLE_FILE));
    expect((await prepare()).summary).toContain('bundle.json');
    expect(log().publish).toMatchObject({ reason: 'bundle' });
  });

  it('fails when the run log cannot be read', async () => {
    const result = await prepare();
    expect(result).toMatchObject({ exitCode: 1, ready: false });
    expect(result.summary).toContain('The run log is not valid');
  });

  it('fails when another file of the checkout was changed', async () => {
    useFinished();
    putFiles(repositories.root, { 'package.json': '{}' });
    expect(await prepare()).toMatchObject({ exitCode: 1, ready: false });
    expect(log().publish).toMatchObject({ reason: 'path-not-allowed' });
  });
});

describe('the entry point', () => {
  it('tells the workflow in one of two words, and writes the summary', async () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ runId: '12', stopReason: 'no-new-documents' }));
    const [output, summary] = [path.join(runDir, 'output'), path.join(runDir, 'summary')];
    expect(await main({ NEWSROOM_RUN_DIR: runDir, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary })).toBe(0);
    expect(readText(runDir, 'output')).toBe('ready=false\n');
    expect(readText(runDir, 'summary')).toContain('Nothing to publish');
  });

  it('refuses to start without a run folder', async () => {
    await expect(main({})).rejects.toThrow('NEWSROOM_RUN_DIR');
  });
});
