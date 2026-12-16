/**
 * @file tests/workflows/update-cia-csv-data.test.ts
 * @description Contract test for `update-cia-csv-data.yml`: every path the
 * workflow hands to `git add` matches a tracked file. Git refuses the whole
 * `git add` when one path matches nothing, so a single stale path stops the
 * refresh from opening its pull request. The change check is also run in a
 * temporary repository: only new figures or CSV data count as a change.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

interface Step {
  id?: string;
  run?: string;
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

describe('CIA data refresh change check', () => {
  const STATS = 'cia-data/production-stats.json';
  const CSV = 'cia-data/votes.csv';
  let repo = '';

  const git = (...args: string[]): string => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
  const write = (path: string, content: string): void => writeFileSync(join(repo, path), content);
  const stats = (generatedAt: string, votes: number): string =>
    JSON.stringify({
      metadata: { source_url: `https://example.org/${generatedAt}`, last_updated: '2026-08-30', generated_at: generatedAt },
      counts: { total_votes: votes },
    });

  /** Runs the workflow's own script and returns what it wrote to GITHUB_OUTPUT. */
  function detect(): string {
    const script = Object.values(WORKFLOW.jobs).flatMap((job) => job.steps).find(({ id }) => id === 'diff')?.run ?? '';
    const output = join(repo, '.git', 'github-output');
    writeFileSync(output, '');
    execFileSync('bash', ['-e', '-c', script], { cwd: repo, env: { ...process.env, GITHUB_OUTPUT: output } });
    return readFileSync(output, 'utf8').trim();
  }

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'cia-refresh-'));
    mkdirSync(join(repo, 'cia-data'));
    write(STATS, stats('monday', 100));
    write(CSV, 'a,1\n');
    write('index.html', '<p>100</p>\n');
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'data');
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('reports no change when only the generation time and commit URL differ', () => {
    write(STATS, stats('tuesday', 100));
    expect(detect()).toBe('has_changes=false');
    expect(git('status', '--porcelain')).toBe('');
  });

  it('reports a change when a figure differs, and keeps the new file', () => {
    write(STATS, stats('tuesday', 101));
    expect(detect()).toBe('has_changes=true');
    expect(readFileSync(join(repo, STATS), 'utf8')).toBe(stats('tuesday', 101));
  });

  it('reports a change when only a CSV file differs', () => {
    write(STATS, stats('tuesday', 100));
    write(CSV, 'a,2\n');
    expect(detect()).toBe('has_changes=true');
    expect(git('status', '--porcelain').trim()).toBe(`M ${CSV}`);
  });
});
