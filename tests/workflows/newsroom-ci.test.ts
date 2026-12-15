/**
 * @module tests/workflows/newsroom-ci
 * @description The unit tests and the site build are required before a merge
 * to main, so their workflow must start for every pull request: a required
 * check that never starts would block the merge for good. On a push it must
 * also start when only a newsroom file without TypeScript changes: the
 * workflow itself, a role guide or the price list (US-0206, US-0207).
 */

import fs from 'node:fs';
import path from 'node:path';

import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

interface Trigger { branches: string[]; paths?: string[]; 'paths-ignore'?: string[] }
interface Workflow { on: { push: Trigger; pull_request: Trigger }; jobs: Record<string, { name?: string }> }

const read = (name: string): Workflow => load(fs.readFileSync(path.join(process.cwd(), '.github', 'workflows', name), 'utf8')) as Workflow;

/** The checks that GitHub requires for main, as it names them, by workflow. */
const REQUIRED: [file: string, checks: string[]][] = [
  ['javascript-testing.yml', ['Unit Tests (Vitest)', 'Build Test (Vite)']],
  ['quality-checks.yml', ['typescript-lint']],
  ['knip.yml', ['Run Knip']],
];

describe('the checks required before a merge to main', () => {
  it.each(REQUIRED)('%s starts for every pull request to main', (file) => {
    const trigger = read(file).on.pull_request;
    expect(trigger.branches).toContain('main');
    expect(trigger.paths).toBeUndefined();
    expect(trigger['paths-ignore']).toBeUndefined();
  });

  it.each(REQUIRED)('%s has the jobs under the names GitHub requires', (file, checks) => {
    const names = Object.entries(read(file).jobs).map(([id, job]) => job.name ?? id);
    expect(names).toEqual(expect.arrayContaining(checks));
  });
});

describe('the unit test workflow on a push', () => {
  it('starts for every newsroom file', () => {
    expect(read('javascript-testing.yml').on.push.paths).toEqual(expect.arrayContaining(['.github/workflows/newsroom.yml', 'scripts/newsroom/**']));
  });
});
