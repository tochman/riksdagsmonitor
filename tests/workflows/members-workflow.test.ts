/**
 * @file tests/workflows/members-workflow.test.ts
 * @description Contract test for `nightly-members-content.yml` (unit U8):
 * every action pinned to a full commit SHA, `step-security/harden-runner`
 * first, only `contents: read`, only the two Supabase secrets, no secret
 * value inline, and the 04:30 UTC schedule plus a manual run.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const NAME = 'nightly-members-content.yml';

interface Step {
  uses?: string;
  run?: string;
}

interface Workflow {
  on: { schedule?: Array<{ cron: string }>; workflow_dispatch?: unknown };
  permissions: unknown;
  jobs: Record<string, { steps: Step[]; permissions?: unknown }>;
}

const SOURCE = readFileSync(resolve(process.cwd(), '.github/workflows', NAME), 'utf8');
const WORKFLOW = load(SOURCE) as Workflow;

describe('nightly members content workflow', () => {
  it('pins every action to a full commit SHA and runs harden-runner first', () => {
    for (const [jobName, job] of Object.entries(WORKFLOW.jobs)) {
      expect(job.steps[0]?.uses ?? '', jobName).toMatch(/^step-security\/harden-runner@[0-9a-f]{40}$/);
      for (const step of job.steps) {
        if (step.uses) expect(step.uses).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
      }
    }
  });

  it('grants only contents: read', () => {
    expect(WORKFLOW.permissions).toEqual({ contents: 'read' });
    for (const job of Object.values(WORKFLOW.jobs)) expect(job.permissions ?? WORKFLOW.permissions).toEqual({ contents: 'read' });
  });

  it('uses only the two Supabase secrets, never inline', () => {
    const secrets = [...SOURCE.matchAll(/secrets\.([A-Z_]+)/g)].map((match) => match[1]);
    expect(new Set(secrets)).toEqual(new Set(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']));
    expect(SOURCE).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
    expect(SOURCE).not.toMatch(/sb_secret_/);
  });

  it('runs at 04:30 UTC and on demand, calling the build script', () => {
    expect(WORKFLOW.on.schedule).toEqual([{ cron: '30 4 * * *' }]);
    expect(WORKFLOW.on).toHaveProperty('workflow_dispatch');
    const runs = Object.values(WORKFLOW.jobs).flatMap((job) => job.steps.map((step) => step.run ?? ''));
    expect(runs.some((run) => run.includes('scripts/build-members-content.ts'))).toBe(true);
  });
});
