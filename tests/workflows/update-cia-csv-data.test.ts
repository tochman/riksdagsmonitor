/**
 * @file tests/workflows/update-cia-csv-data.test.ts
 * @description Contract test for `update-cia-csv-data.yml`: every path the
 * workflow hands to `git add` matches a tracked file. Git refuses the whole
 * `git add` when one path matches nothing, so a single stale path stops the
 * refresh from opening its pull request.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

interface Step {
  uses?: string;
  with?: Record<string, string>;
}

interface Workflow {
  jobs: Record<string, { steps: Step[] }>;
}

const SOURCE = readFileSync(resolve(process.cwd(), '.github/workflows/update-cia-csv-data.yml'), 'utf8');
const WORKFLOW = load(SOURCE) as Workflow;

/** The paths of the step that opens the pull request, one per line. */
function addPaths(): string[] {
  const steps = Object.values(WORKFLOW.jobs).flatMap((job) => job.steps);
  const step = steps.find(({ uses }) => uses?.startsWith('peter-evans/create-pull-request@'));
  return (step?.with?.['add-paths'] ?? '').split('\n').map((path) => path.trim()).filter(Boolean);
}

describe('CIA data refresh workflow', () => {
  it('names the paths to commit', () => {
    expect(addPaths()).toContain('cia-data/**');
  });

  it('commits only paths that match a tracked file', () => {
    const unmatched = addPaths().filter((path) => execFileSync('git', ['ls-files', '--', path], { encoding: 'utf8' }) === '');
    expect(unmatched).toEqual([]);
  });
});
