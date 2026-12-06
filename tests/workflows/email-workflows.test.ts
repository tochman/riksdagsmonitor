/**
 * @file tests/workflows/email-workflows.test.ts
 * @description Contract test for the two email workflows (unit U7):
 * `nightly-alerts.yml` and `publish-briefing.yml` pin every action to a full
 * commit SHA, run `step-security/harden-runner` first in every job, grant
 * only `contents: read`, and use only the five named secrets, with no
 * secret value written inline. The briefing waits for the `briefing`
 * environment's approval; the alerts run at 05:00 UTC.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const WORKFLOWS = ['nightly-alerts.yml', 'publish-briefing.yml'];
const ALLOWED_SECRETS = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'RESEND_API_KEY', 'EMAIL_FROM', 'SITE_ORIGIN'];

interface Step {
  uses?: string;
  run?: string;
}

interface Job {
  steps: Step[];
  permissions?: unknown;
  environment?: unknown;
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: unknown;
  jobs: Record<string, Job>;
}

function source(name: string): string {
  return readFileSync(resolve(process.cwd(), '.github/workflows', name), 'utf8');
}

function workflow(name: string): Workflow {
  return load(source(name)) as Workflow;
}

describe('email workflows', () => {
  it('pin every action to a full commit SHA', () => {
    for (const name of WORKFLOWS) {
      const steps = Object.values(workflow(name).jobs).flatMap((job) => job.steps);
      const uses = steps.map((step) => step.uses).filter((value): value is string => typeof value === 'string');
      expect(uses.length, name).toBeGreaterThanOrEqual(3);
      for (const action of uses) expect(action, `${name}: ${action}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
    }
  });

  it('run step-security/harden-runner as the first step of every job', () => {
    for (const name of WORKFLOWS) {
      for (const [jobName, job] of Object.entries(workflow(name).jobs)) {
        expect(job.steps[0]?.uses ?? '', `${name} ${jobName}`).toMatch(/^step-security\/harden-runner@/);
      }
    }
  });

  it('grant only contents: read, at the top and in no job', () => {
    for (const name of WORKFLOWS) {
      const parsed = workflow(name);
      expect(parsed.permissions, name).toEqual({ contents: 'read' });
      for (const job of Object.values(parsed.jobs)) expect(job.permissions, name).toBeUndefined();
    }
  });

  it('use only the five named secrets, write none inline, and gate the briefing behind its environment', () => {
    for (const name of WORKFLOWS) {
      const text = source(name);
      const used = [...text.matchAll(/\$\{\{\s*secrets\.([A-Z0-9_]+)\s*\}\}/g)].map((match) => match[1]);
      expect(used.length, name).toBeGreaterThan(0);
      for (const secret of used) expect(ALLOWED_SECRETS, `${name}: ${secret}`).toContain(secret);
      expect(text, name).not.toMatch(/\bre_[A-Za-z0-9]{8,}|\beyJ[A-Za-z0-9_-]{10,}|sk_(live|test)_|@riksdagsmonitor\.com/);
      expect(text, name).not.toMatch(/GITHUB_TOKEN|secrets\.[a-z]/);
    }
    expect(workflow('publish-briefing.yml').jobs.publish.environment).toBe('briefing');
    expect(Object.keys(workflow('publish-briefing.yml').on)).toEqual(['workflow_dispatch']);
    expect(workflow('nightly-alerts.yml').on.schedule).toEqual([{ cron: '0 5 * * *' }]);
  });
});
