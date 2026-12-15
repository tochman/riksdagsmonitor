/**
 * @module tests/workflows/deploy-netlify
 * @description Contract test of the deploy to Netlify: what it may reach and
 * hold, and the order in which it checks, publishes and notifies (US-0210:
 * FR5.1, FR5.3, FR5.4, FR6.1, FR6.2, NFR1, NFR4).
 */

import fs from 'node:fs';
import path from 'node:path';

import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

interface Step {
  name: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
  'continue-on-error'?: boolean;
  'timeout-minutes'?: number;
}

interface Job { environment?: { name: string }; permissions: Record<string, string>; env?: Record<string, string>; steps: Step[] }

interface Workflow { permissions: Record<string, string>; env: Record<string, string>; jobs: Record<'build' | 'deploy', Job> }

const SOURCE = fs.readFileSync(path.join(process.cwd(), '.github/workflows/deploy-netlify.yml'), 'utf8');
const WORKFLOW = load(SOURCE) as Workflow;
const { build, deploy } = WORKFLOW.jobs;

const place = (name: string): number => {
  const index = deploy.steps.findIndex((step) => step.name === name);
  if (index < 0) throw new Error(`no step ${name}`);
  return index;
};
const step = (name: string): Step => deploy.steps[place(name)];
const secretsIn = (value: unknown): string[] => [...JSON.stringify(value).matchAll(/secrets\.(\w+)/g)].map(([, name]) => name);

const HEADERS = 'Check the security headers on the draft';
const KEEP = 'Keep the live article feed index';
const NOTIFY = 'Notify the article feed\'s subscribers';

describe('safety', () => {
  it('pins every action to a full commit', () => {
    const used = [...SOURCE.matchAll(/^\s*(?:- )?uses: (.+)$/gm)].map(([, value]) => value);
    expect(used.length).toBeGreaterThan(5);
    for (const value of used) expect(value).toMatch(/^[\w./-]+@[0-9a-f]{40} # v\d/);
  });

  it.each(Object.entries(WORKFLOW.jobs))('starts %s with harden-runner, which blocks what is not listed', (_name, job) => {
    expect(job.steps[0].uses).toMatch(/^step-security\/harden-runner@/);
    expect(job.steps[0].with).toMatchObject({ 'egress-policy': 'block' });
  });

  it('may only read', () => {
    expect(WORKFLOW.permissions).toEqual({ contents: 'read' });
    expect(build.permissions).toEqual({ contents: 'read', actions: 'read' });
    expect(deploy.permissions).toEqual({ contents: 'read' });
  });

  it('has exactly these secrets, only on the steps of the deploy job that need them', () => {
    expect(deploy.environment?.name).toBe('production');
    expect([...new Set(secretsIn(WORKFLOW))].sort()).toEqual(['FEED_SUBSCRIBERS', 'NETLIFY_AUTH_TOKEN', 'NETLIFY_SITE_ID']);
    expect(secretsIn([WORKFLOW.env, build, deploy.env ?? null])).toEqual([]);
    expect(deploy.steps.filter((item) => secretsIn(item).includes('FEED_SUBSCRIBERS')).map(({ name }) => name)).toEqual([NOTIFY]);
    expect(step(NOTIFY).env).toEqual({ FEED_SUBSCRIBERS: '${{ secrets.FEED_SUBSCRIBERS }}' });
    expect(secretsIn([step(HEADERS), step(KEEP)])).toEqual([]);
  });

  // Without api.netlifysdk.com the Netlify CLI says "Project not found".
  it('reaches only these hosts, and no subscriber yet (FR5.4)', () => {
    expect(String(deploy.steps[0].with?.['allowed-endpoints']).trim().split(/\s+/).sort()).toEqual([
      '*.netlify.app:443', 'api.github.com:443', 'api.netlify.com:443', 'api.netlifysdk.com:443', 'codeload.github.com:443', 'github.com:443',
      'objects.githubusercontent.com:443', 'registry.npmjs.org:443', 'riksdagsmonitor.netlify.app:443',
    ]);
  });
});

describe('the article feed and the headers', () => {
  it('fetches netlify.toml, whose headers the upload applies, and the scripts (FR6.1)', () => {
    const checkout = deploy.steps.find(({ uses }) => uses?.startsWith('actions/checkout@'));
    expect(String(checkout?.with?.['sparse-checkout']).trim().split('\n')).toEqual([
      'tools/netlify-cli', '/netlify.toml', 'scripts/probe-mermaid.sh', 'scripts/probe-headers.ts', 'scripts/notify-article-feed.ts',
    ]);
    expect(step('Upload a draft deploy').run).toContain('netlify deploy --no-build --dir dist');
  });

  it('checks the headers on the draft before anything is published (FR6.2)', () => {
    expect(place(HEADERS)).toBeGreaterThan(place('Upload a draft deploy'));
    expect(place(HEADERS)).toBeLessThan(place('Publish the draft'));
    expect(step(HEADERS)['continue-on-error']).toBeUndefined();
    expect(step(HEADERS)).toMatchObject({ env: { BASE_URL: '${{ steps.draft.outputs.deploy_url }}' }, run: 'node scripts/probe-headers.ts "$BASE_URL"' });
  });

  it('keeps the index that was live, and notifies after the check of production (FR5.1)', () => {
    expect(place(KEEP)).toBeLessThan(place('Publish the draft'));
    expect(step(KEEP).run).toContain('"$SITE_URL/feed/v1/index.json"');
    expect(place(NOTIFY)).toBeGreaterThan(place('Probe production'));
    expect(step(NOTIFY).run).toBe('node scripts/notify-article-feed.ts "$RUNNER_TEMP/feed-before.json" dist/feed/v1/index.json');
  });

  it('never fails the deploy with a notification, nor takes more than five minutes (FR5.3, NFR4)', () => {
    expect(step(NOTIFY)).toMatchObject({ 'continue-on-error': true, 'timeout-minutes': 5 });
  });

  it('does none of it when a newer commit is on main', () => {
    for (const name of [HEADERS, KEEP, NOTIFY]) expect(step(name).if).toBe("steps.newest.outputs.superseded == 'false'");
  });

  it('does not deploy a site without the feed (NFR2)', () => {
    expect(build.steps.find(({ name }) => name === 'Verify build artifacts')?.run).toContain('dist/feed/v1/index.json');
    const { scripts } = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(scripts.postbuild).toMatch(/ && npx tsx scripts\/build-article-feed\.ts$/);
  });
});
