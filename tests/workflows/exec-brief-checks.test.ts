/**
 * @module tests/workflows/exec-brief-checks
 * @description Which translations a pull request is checked for. The old
 * newsroom translates each opening to `executive-brief_<lang>.md`. The new
 * one translates the whole article to `article.sv.md`, so its openings never
 * get such a file and the article is compared instead (US-0508). The date
 * tells them apart, since some older folders have both files. The step's own
 * script runs on made-up files.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { load } from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isNewsroomDate } from '../../scripts/render-lib/newsroom-dates.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

interface Step { name?: string; run?: string; env?: Record<string, string> }
interface Workflow { on: { pull_request: { paths: string[] } }; jobs: { validate: { steps: Step[] } } }

const workflow = load(fs.readFileSync(path.join(process.cwd(), '.github', 'workflows', 'exec-brief-translation-checks.yml'), 'utf8')) as Workflow;
const { steps } = workflow.jobs.validate;
const stepOf = (name: string): Step => steps.find((step) => step.name === name) ?? {};

/** The last day of the old newsroom and the first of the new one, as `newsroom-dates.ts` has them. */
const OLD = 'analysis/daily/2026-12-14/motions';
const NEW = 'analysis/daily/2026-12-15/interpellations';

let root: string;

beforeEach(() => {
  root = makeRunDir();
});

afterEach(() => {
  removeRunDir(root);
});

/** Runs the sorting step on a pull request with these files; those ending in `-` were removed by it. */
function sort(...changed: string[]): { briefs: string[]; articles: string[] } {
  for (const file of changed.filter((name) => !name.endsWith('-'))) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), 'text\n');
  }
  fs.writeFileSync(path.join(root, 'changed.txt'), changed.map((name) => `${name.replace(/-$/, '')}\n`).join(''));
  const { run = '', env = {} } = stepOf('Sort the changed translations by newsroom');
  execFileSync('bash', ['-e', '-c', run.replaceAll('/tmp/', `${root}/`)], { cwd: root, env: { ...process.env, ...env } });
  const lines = (name: string): string[] => fs.readFileSync(path.join(root, name), 'utf8').split('\n').filter((line) => line !== '');
  return { briefs: lines('changed-briefs.txt'), articles: lines('changed-articles.txt') };
}

describe('the translations a pull request is checked for', () => {
  it('are the openings in an older folder', () => {
    expect(sort(`${OLD}/executive-brief.md`, `${OLD}/executive-brief_sv.md`, `${OLD}/article.md`)).toEqual({
      briefs: [`${OLD}/executive-brief.md`, `${OLD}/executive-brief_sv.md`], articles: [],
    });
  });

  it('are the whole article in a folder of the new newsroom, once', () => {
    expect(sort(`${NEW}/article.md`, `${NEW}/article.sv.md`, `${NEW}/executive-brief.md`)).toEqual({ briefs: [], articles: [NEW] });
  });

  it('are both when a pull request has both, and none when it has neither', () => {
    expect(sort(`${OLD}/executive-brief.md`, `${NEW}/executive-brief.md`, `${NEW}/article.sv.md`)).toEqual({ briefs: [`${OLD}/executive-brief.md`], articles: [NEW] });
    expect(sort('scripts/validate-file-ownership.ts')).toEqual({ briefs: [], articles: [] });
  });

  it('are still the openings in an older folder that has a Swedish article as well', () => {
    expect(sort(`${OLD}/executive-brief.md`, `${OLD}/article.sv.md`)).toEqual({ briefs: [`${OLD}/executive-brief.md`], articles: [] });
  });

  it('are none in a folder that the pull request removes', () => {
    expect(sort(`${NEW}/article.sv.md-`, `${NEW}/executive-brief.md-`)).toEqual({ briefs: [], articles: [] });
  });

  it('change over on the day the new newsroom starts', () => {
    expect([OLD, NEW].map((folder) => isNewsroomDate(folder.split('/')[2]))).toEqual([false, true]);
  });

  it('start the check when only an article of the new newsroom changes', () => {
    expect(workflow.on.pull_request.paths).toEqual(expect.arrayContaining(['analysis/daily/**/article.md', 'analysis/daily/**/article.sv.md']));
    expect(stepOf('Compare the Swedish article with the English one').run).toContain('scripts/validate-article-translations.ts');
  });
});
