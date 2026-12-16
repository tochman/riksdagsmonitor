/**
 * @module tests/workflows/newsroom
 * @description Contract test of the newsroom's workflow, and of the old
 * newsroom workflows without their schedules (US-0207, U5: BR5.1 to BR5.8,
 * NFR2.1, NFR2.4, NFR2.6, NFR3.1, NFR4.1, NFR4.2, NFR4.4, NFR4.5, NFR4.9,
 * NFR8.1).
 */

import fs from 'node:fs';
import path from 'node:path';

import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

import { ALLOWED_HOSTS } from '../../scripts/newsroom/collect/hosts.js';

const FOLDER = path.join(process.cwd(), '.github/workflows');

interface Step {
  id?: string;
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
}

interface Job {
  if?: string;
  needs?: string;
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

const SOURCE = fs.readFileSync(path.join(FOLDER, 'newsroom.yml'), 'utf8');
const WORKFLOW = load(SOURCE) as Workflow;
const JOBS = Object.entries(WORKFLOW.jobs);
const { collect, analyse, publish } = WORKFLOW.jobs;

const stepWith = (job: Job, text: string): Step => {
  const found = job.steps.filter((step) => `${step.uses ?? ''} ${step.run ?? ''} ${step.name ?? ''}`.includes(text));
  if (found.length !== 1) throw new Error(`${found.length} steps with ${text}`);
  return found[0];
};

/** The hosts a job may reach, with the shared list filled in. */
const hostsOf = (job: Job): string[] => String(job.steps[0].with?.['allowed-endpoints']).replace('${{ env.STORAGE_HOSTS }}', WORKFLOW.env.STORAGE_HOSTS).trim().split(/\s+/);

describe('how it starts', () => {
  it('is by hand only, with an optional date and the election choice', () => {
    expect(Object.keys(WORKFLOW.on)).toEqual(['workflow_dispatch']);
    const { inputs } = WORKFLOW.on.workflow_dispatch as { inputs: Record<string, Record<string, unknown>> };
    expect(inputs).toMatchObject({ date: { type: 'string', required: false, default: '' }, days: { type: 'string', required: false, default: '' }, election: { type: 'boolean', default: false } });
    expect(Object.keys(inputs)).toEqual(['date', 'days', 'election']);
  });

  it('names the schedule to add later in its first comment', () => {
    const comment = SOURCE.slice(0, SOURCE.indexOf('\non:'));
    expect(comment).toContain("cron: '0 6 * * 1-5'");
    expect(comment).toContain('https://api.github.com/meta');
  });

  it('gives the inputs and the keys of our own servers to collect through the environment', () => {
    expect(stepWith(collect, 'collect.ts').env).toEqual({
      NEWSROOM_RUN_DIR: '${{ runner.temp }}/newsroom-run',
      NEWSROOM_TRIGGER: "${{ github.event_name == 'schedule' && 'scheduled' || 'manual' }}",
      NEWSROOM_DATE: '${{ inputs.date }}',
      NEWSROOM_DAYS: '${{ inputs.days }}',
      NEWSROOM_ELECTION: '${{ inputs.election }}',
      SCB_MCP_TOKEN: '${{ secrets.SCB_MCP_TOKEN }}',
      EP_MCP_TOKEN: '${{ secrets.EP_MCP_TOKEN }}',
    });
  });

  it('puts no expression in a command', () => {
    for (const [, job] of JOBS) for (const { run = '' } of job.steps) expect(run).not.toContain('${{');
  });

  it('runs one at a time, and only from main', () => {
    expect(WORKFLOW.concurrency).toEqual({ group: 'newsroom', 'cancel-in-progress': false });
    for (const [name, job] of JOBS) expect([name, job.if]).toEqual([name, "github.ref == 'refs/heads/main'"]);
  });
});

describe('the three jobs', () => {
  it('follow each other and stop after an hour', () => {
    expect(JOBS.map(([name, { needs }]) => [name, needs])).toEqual([['collect', undefined], ['analyse', 'collect'], ['publish', 'analyse']]);
    for (const [, job] of JOBS) expect(job).toMatchObject({ 'runs-on': 'ubuntu-26.04', 'timeout-minutes': 60 });
  });

  it('hand over the run folder, also after a failure', () => {
    for (const [name, job] of JOBS) {
      expect(job.steps.at(-1)).toMatchObject({
        if: 'always()',
        with: { name: `newsroom-${name}`, path: '${{ runner.temp }}/newsroom-run', overwrite: true, 'retention-days': 90 },
      });
      expect(job.steps.at(-1)?.uses).toMatch(/^actions\/upload-artifact@/);
    }
    expect(stepWith(analyse, 'download-artifact').with).toEqual({ name: 'newsroom-collect', path: '${{ runner.temp }}/newsroom-run' });
    expect(stepWith(publish, 'download-artifact').with).toEqual({ name: 'newsroom-analyse', path: '${{ runner.temp }}/newsroom-run' });
    expect(collect.steps.some(({ uses = '' }) => uses.includes('download-artifact'))).toBe(false);
  });

  it('run the newsroom\'s entry points, each with the run folder', () => {
    const commands = JOBS.flatMap(([, { steps }]) => steps.filter(({ run = '' }) => run.includes('tsx')));
    expect(commands.map(({ run }) => run?.trim())).toEqual([
      'npx --no-install tsx scripts/newsroom/collect.ts',
      'npx --no-install tsx scripts/newsroom/analyse.ts',
      'npx --no-install tsx scripts/newsroom/publish/prepare.ts',
      'npx --no-install tsx scripts/newsroom/publish/push.ts',
    ]);
    for (const { env } of commands) expect(env?.NEWSROOM_RUN_DIR).toBe('${{ runner.temp }}/newsroom-run');
  });

  it('work on the commit the run started from, with one commit of history', () => {
    for (const [, job] of JOBS) expect(stepWith(job, 'actions/checkout@').with).toEqual({ ref: '${{ github.sha }}', 'fetch-depth': 1, 'persist-credentials': false });
  });

  it('push only when there is something to push', () => {
    const names = publish.steps.map(({ run = '' }) => /(prepare|push)\.ts/.exec(run)?.[1]).filter((name) => name !== undefined);
    expect(names).toEqual(['prepare', 'push']);
    expect(stepWith(publish, 'prepare.ts').id).toBe('prepare');
    expect(stepWith(publish, 'push.ts').if).toBe("steps.prepare.outputs.ready == 'true'");
  });
});

describe('permissions and secrets', () => {
  it('let only publish write', () => {
    expect(WORKFLOW.permissions).toEqual({});
    expect(JOBS.map(([name, { permissions }]) => [name, permissions])).toEqual([
      ['collect', { contents: 'read' }],
      ['analyse', { contents: 'read' }],
      ['publish', { contents: 'write', 'pull-requests': 'write' }],
    ]);
  });

  it('give each key to one step: Claude\'s to analyse from the environment, our own servers\' to collect', () => {
    expect(SOURCE.match(/secrets\.\w+/g)).toEqual(['secrets.SCB_MCP_TOKEN', 'secrets.EP_MCP_TOKEN', 'secrets.ANTHROPIC_API_KEY']);
    expect(stepWith(analyse, 'analyse.ts').env).toEqual({ NEWSROOM_RUN_DIR: '${{ runner.temp }}/newsroom-run', ANTHROPIC_API_KEY: '${{ secrets.ANTHROPIC_API_KEY }}' });
    expect(JOBS.map(([name, { environment }]) => [name, environment])).toEqual([['collect', undefined], ['analyse', 'newsroom'], ['publish', undefined]]);
  });

  it('give the token to the push step only', () => {
    expect(SOURCE.match(/github\.token|GITHUB_TOKEN/g)).toEqual(['github.token']);
    expect(stepWith(publish, 'push.ts').env).toEqual({ NEWSROOM_RUN_DIR: '${{ runner.temp }}/newsroom-run', GH_TOKEN: '${{ github.token }}' });
    for (const [, job] of JOBS) expect(job.env).toBeUndefined();
    expect(Object.keys(WORKFLOW.env)).toEqual(['STORAGE_HOSTS']);
  });

  it('install packages without their scripts, before any secret is there', () => {
    for (const [, job] of JOBS) expect(stepWith(job, 'npm ci')).toEqual({ name: 'Install dependencies', run: 'npm ci --ignore-scripts' });
  });
});

describe('actions and hosts', () => {
  it('pin every action to a commit with its version beside it', () => {
    const uses = SOURCE.split('\n').filter((line) => /^\s+(?:- )?uses:/.test(line));
    expect(uses.length).toBe(JOBS.reduce((sum, [, { steps }]) => sum + steps.filter((step) => step.uses !== undefined).length, 0));
    for (const line of uses) expect(line).toMatch(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });

  it('start with harden-runner, which blocks all other hosts', () => {
    for (const [, job] of JOBS) {
      expect(job.steps[0].uses).toMatch(/^step-security\/harden-runner@/);
      expect(job.steps[0].with?.['egress-policy']).toBe('block');
    }
  });

  it('reach exactly the hosts each job needs', () => {
    const storage = WORKFLOW.env.STORAGE_HOSTS.trim().split(/\s+/);
    expect(storage.length).toBeGreaterThan(100);
    expect(new Set(storage).size).toBe(storage.length);
    for (const host of storage) expect(host).toMatch(/^productionresultssa\d+\.blob\.core\.windows\.net:443$/);
    const shared = [
      'api.github.com', 'codeload.github.com', 'github.com', 'nodejs.org', 'objects.githubusercontent.com',
      'raw.githubusercontent.com', 'registry.npmjs.org', 'release-assets.githubusercontent.com', 'results-receiver.actions.githubusercontent.com',
    ].map((host) => `${host}:443`);
    const expected: Record<string, string[]> = { collect: ALLOWED_HOSTS.map((host) => `${host}:443`), analyse: ['api.anthropic.com:443'], publish: [] };
    for (const [name, job] of JOBS) {
      expect([name, hostsOf(job).sort()]).toEqual([name, [...storage, ...shared, ...expected[name]].sort()]);
      expect(hostsOf(job).join()).not.toContain('*');
    }
  });
});

describe('the old newsroom workflows', () => {
  const files = fs.readdirSync(FOLDER).filter((name) => /^news-.*(?:\.md|\.lock\.yml)$/.test(name));

  it('have no schedule and can still be started by hand', () => {
    expect(files).toHaveLength(28);
    for (const name of files) {
      const text = fs.readFileSync(path.join(FOLDER, name), 'utf8');
      const { on } = load(name.endsWith('.md') ? text.split(/^---$/m)[1] : text) as { on: Record<string, unknown> };
      expect([name, on.schedule]).toEqual([name, undefined]);
      expect(on).toHaveProperty('workflow_dispatch');
    }
  });

  it('say which workflow replaces them', () => {
    for (const name of files.filter((file) => file.endsWith('.md') && file !== 'news-election-cycle.md')) {
      expect([name, fs.readFileSync(path.join(FOLDER, name), 'utf8').match(/# Schedule removed: newsroom\.yml/g)?.length]).toEqual([name, 1]);
    }
  });
});
