/**
 * @module tests/newsroom/publish/plan
 * @description What a run publishes, and the plan file that carries it from
 * the first step to the second (US-0207, U5: BR1.1, NFR4.7).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PLAN_FILE,
  isPublishPlan,
  readPlan,
  readRunDate,
  readyArticles,
  writePlan,
  type PublishArticle,
  type PublishPlan,
} from '../../../scripts/newsroom/publish/plan.js';
import { makeRunDir, makeRunLog, removeRunDir, writeJson } from '../helpers.js';
import { DATE, dropped, ready, skipped } from './outcomes.js';

const PREPARED: PublishArticle = {
  articleId: `${DATE}-motions`, documentType: 'motions', files: ['article.md', 'article.sv.md', 'evidence.json'], replaces: 'nothing', status: 'prepared',
};
const LEFT_OUT: PublishArticle = {
  articleId: `${DATE}-propositions`, documentType: 'propositions', files: ['article.md'], replaces: 'nothing', status: 'left-out', leftOutReason: 'files-invalid', detail: 'x.md is a link',
};
const PLAN: PublishPlan = { planVersion: 1, runId: '1234567', runDate: DATE, articles: [PREPARED, LEFT_OUT] };

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

describe('readyArticles', () => {
  it('gives one article per ready outcome, in the order of the run log', () => {
    const record = makeRunLog({ articles: [ready('motions'), dropped('committeeReports'), ready('propositions'), skipped('interpellations')] });
    expect(readyArticles(record)).toEqual([
      { articleId: `${DATE}-motions`, documentType: 'motions', files: ['executive-brief.md', 'article.md', 'article.sv.md', 'evidence.json'] },
      { articleId: `${DATE}-propositions`, documentType: 'propositions', files: ['executive-brief.md', 'article.md', 'article.sv.md', 'evidence.json'] },
    ]);
  });

  it('gives none when no article is ready', () => {
    expect(readyArticles(makeRunLog())).toEqual([]);
    expect(readyArticles(makeRunLog({ articles: [dropped('motions')] }))).toEqual([]);
  });

  it('fails on an outcome that does not pass its guard, and on the same type twice', () => {
    expect(() => readyArticles(makeRunLog({ articles: [{ ...ready('motions'), folder: '../motions' }] }))).toThrow('articles[0]');
    expect(() => readyArticles(makeRunLog({ articles: [ready('motions'), ready('motions')] }))).toThrow('motions');
  });
});

describe('readRunDate', () => {
  it('accepts a real day', () => {
    expect(readRunDate('2026-12-15')).toBe('2026-12-15');
    expect(readRunDate('2028-02-29')).toBe('2028-02-29');
  });

  it.each(['../..', '2026/12/15', '-026-12-15', '2026-12-15\n', '2026-12-15/../..', '2026-02-30', '2026-13-01', '', 20261215, undefined])('refuses %j', (value) => {
    expect(() => readRunDate(value)).toThrow('run date');
  });
});

describe('the plan file', () => {
  it('comes back as it was written', () => {
    writePlan(runDir, PLAN);
    expect(readPlan(runDir)).toEqual(PLAN);
  });

  it('is an error when it is missing, broken or not valid', () => {
    expect(() => readPlan(runDir)).toThrow(PLAN_FILE);
    fs.writeFileSync(path.join(runDir, PLAN_FILE), '{');
    expect(() => readPlan(runDir)).toThrow(PLAN_FILE);
    writeJson(runDir, PLAN_FILE, { ...PLAN, runDate: '../..' });
    expect(() => readPlan(runDir)).toThrow(PLAN_FILE);
  });

  it.each<[string, unknown]>([
    ['no record', null],
    ['another version', { ...PLAN, planVersion: 2 }],
    ['a run id that is no number', { ...PLAN, runId: '12 -->' }],
    ['no article', { ...PLAN, articles: [] }],
    ['an unknown type', { ...PLAN, articles: [{ ...PREPARED, documentType: '../..' }] }],
    ['the same type twice', { ...PLAN, articles: [PREPARED, PREPARED] }],
    ['a file outside the folder', { ...PLAN, articles: [{ ...PREPARED, files: ['../x.md'] }] }],
    ['a left-out article without a reason', { ...PLAN, articles: [{ ...LEFT_OUT, leftOutReason: undefined }] }],
    ['a prepared article with a reason', { ...PLAN, articles: [{ ...PREPARED, leftOutReason: 'files-invalid' }] }],
    ['a detail that is too long', { ...PLAN, articles: [{ ...LEFT_OUT, detail: 'x'.repeat(201) }] }],
    ['an unknown status', { ...PLAN, articles: [{ ...PREPARED, status: 'ready' }] }],
    ['an unknown replacement', { ...PLAN, articles: [{ ...PREPARED, replaces: 'all' }] }],
  ])('is refused with %s', (_name, value) => {
    expect(isPublishPlan(value)).toBe(false);
  });
});
