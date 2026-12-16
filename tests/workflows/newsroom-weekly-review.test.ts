/**
 * @module tests/workflows/newsroom-weekly-review
 * @description Contract test of the weekly review's workflow (US-0209:
 * FR8.1, FR8.4, NFR4, NFR8). What it shares with the newsroom's workflow,
 * the pinned actions and the hosts, is compared with that file.
 */

import fs from 'node:fs';
import path from 'node:path';

import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const FOLDER = path.join(process.cwd(), '.github/workflows');

interface Step {
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
}

interface Job {
  if?: string;
  environment?: string;
  'runs-on': string;
  'timeout-minutes': number;
  permissions: Record<string, string>;
  env?: Record<string, string>;
  steps: Step[];
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  concurrency: unknown;
  env: Record<string, string>;
  jobs: Record<string, Job>;
}

const SOURCE = fs.readFileSync(path.join(FOLDER, 'newsroom-weekly-review.yml'), 'utf8');
const NEWSROOM_SOURCE = fs.readFileSync(path.join(FOLDER, 'newsroom.yml'), 'utf8');
const WORKFLOW = load(SOURCE) as Workflow;
const { review } = WORKFLOW.jobs;
const { analyse } = (load(NEWSROOM_SOURCE) as Workflow).jobs;

const RUN_DIR = '${{ runner.temp }}/newsroom-weekly-run';
const usesLines = (source: string): string[] => source.split('\n').filter((line) => /^\s+(?:- )?uses:/.test(line)).map((line) => line.trim());

describe('how it starts', () => {
  it('is by hand only, for a week that must be given', () => {
    expect(Object.keys(WORKFLOW.on)).toEqual(['workflow_dispatch']);
    const { inputs } = WORKFLOW.on.workflow_dispatch as { inputs: Record<string, Record<string, unknown>> };
    expect(Object.keys(inputs)).toEqual(['week']);
    expect(inputs.week).toMatchObject({ type: 'string', required: true });
    expect(inputs.week.description).toContain('2026-W51');
  });

  it('runs one at a time beside the newsroom, and only from main', () => {
    expect(WORKFLOW.concurrency).toEqual({ group: 'newsroom-weekly-review', 'cancel-in-progress': false });
    expect(review.if).toBe("github.ref == 'refs/heads/main'");
  });
});

describe('the one job', () => {
  it('reads the week from the environment and has the key in that step only', () => {
    expect(Object.keys(WORKFLOW.jobs)).toEqual(['review']);
    expect(review).toMatchObject({ 'runs-on': 'ubuntu-26.04', 'timeout-minutes': 60, environment: 'newsroom' });
    expect(review.env).toBeUndefined();
    const commands = review.steps.filter(({ run }) => run !== undefined);
    expect(commands).toEqual([
      { name: 'Install dependencies', run: 'npm ci --ignore-scripts' },
      {
        name: 'Review the week',
        env: { NEWSROOM_RUN_DIR: RUN_DIR, NEWSROOM_WEEK: '${{ inputs.week }}', ANTHROPIC_API_KEY: '${{ secrets.ANTHROPIC_API_KEY }}' },
        run: 'npx --no-install tsx scripts/newsroom/weekly-review.ts',
      },
    ]);
    expect(SOURCE.match(/inputs\.week/g)).toHaveLength(1);
    expect(SOURCE.match(/secrets\.\w+/g)).toEqual(['secrets.ANTHROPIC_API_KEY']);
  });

  it('may read the repository and nothing else', () => {
    expect(WORKFLOW.permissions).toEqual({});
    expect(review.permissions).toEqual({ contents: 'read' });
    expect(SOURCE).not.toMatch(/github\.token|GITHUB_TOKEN|GH_TOKEN/);
    expect(review.steps.find(({ uses = '' }) => uses.startsWith('actions/checkout@'))?.with).toEqual({ ref: '${{ github.sha }}', 'fetch-depth': 1, 'persist-credentials': false });
  });

  it('keeps the run folder, also after a failure', () => {
    expect(review.steps.at(-1)).toMatchObject({
      if: 'always()',
      uses: expect.stringMatching(/^actions\/upload-artifact@/) as string,
      with: { name: 'newsroom-weekly-review', path: RUN_DIR, overwrite: true, 'retention-days': 90 },
    });
  });
});

describe('actions and hosts', () => {
  it('pins the same actions as the newsroom, with the version beside each', () => {
    const uses = usesLines(SOURCE);
    expect(uses).toHaveLength(review.steps.filter((step) => step.uses !== undefined).length);
    for (const line of uses) {
      expect(line).toMatch(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
      expect(usesLines(NEWSROOM_SOURCE)).toContain(line);
    }
  });

  it('starts with harden-runner and reaches the same hosts as analyse', () => {
    expect(review.steps[0].uses).toMatch(/^step-security\/harden-runner@/);
    expect(review.steps[0].with).toEqual(analyse.steps[0].with);
    expect(WORKFLOW.env).toEqual((load(NEWSROOM_SOURCE) as Workflow).env);
  });
});
