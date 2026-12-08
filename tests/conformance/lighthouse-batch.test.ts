/**
 * @file tests/conformance/lighthouse-batch.test.ts
 * @description The Lighthouse batch runner (US-0405 U9, US2.3 AC2.3.1 and
 * AC2.3.2, NFR1), with Lighthouse, the static server, git and the file
 * system replaced by stubs. The pages come from the small built site under
 * `tests/fixtures/conformance/built-site/` (22 pages, 16 page kinds).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import path from 'node:path';
import { describe, expect, it, vi, type Mock } from 'vitest';

import { runBatch, type BatchDeps, type LighthouseOptions } from '../../scripts/lighthouse-batch/index.js';
import { isLighthouseFile, type LighthouseFile, type LighthouseReport } from '../../scripts/lighthouse-batch/result.js';

const ROOT = '/project';
const DIST = path.resolve(__dirname, '../fixtures/conformance/built-site');
const RESULTS = path.join(ROOT, 'builds/lighthouse/results.json');
const BASELINE = path.join(ROOT, 'tests/design-foundation/lighthouse-baseline.json');

/** Scores per page path; every other page scores 95 / 100. */
type Scores = Record<string, readonly [number, number]>;

interface Harness {
  readonly deps: BatchDeps;
  readonly written: Map<string, string>;
  readonly lines: string[];
  readonly stop: Mock<() => Promise<void>>;
  readonly runLighthouse: Mock<BatchDeps['runLighthouse']>;
  readonly startServer: Mock<BatchDeps['startServer']>;
}

function harness(scores: Scores = {}, overrides: Partial<BatchDeps> = {}): Harness {
  // The project's list of older articles, as the batch reads it (one fixture page).
  const olderNews = JSON.stringify({ pages: { 'news/2026-02-10-biodiversity-citizenship-en.html': 'hash' } });
  const written = new Map<string, string>([[path.join(ROOT, 'tests/design-foundation/older-news-baseline.json'), olderNews]]);
  const lines: string[] = [];
  const stop = vi.fn<() => Promise<void>>(async () => undefined);
  const startServer = vi.fn<BatchDeps['startServer']>(async () => ({ origin: 'http://127.0.0.1:4174', stop }));
  const runLighthouse = vi.fn<BatchDeps['runLighthouse']>(async (url: string, _options: LighthouseOptions): Promise<LighthouseReport> => {
    const [performance, accessibility] = scores[new URL(url).pathname] ?? [95, 100];
    return { requestedUrl: url, lighthouseVersion: '13.7.0', categories: { performance: { score: performance / 100 }, accessibility: { score: accessibility / 100 } } };
  });
  const deps: BatchDeps = {
    root: ROOT,
    distDir: DIST,
    runLighthouse,
    startServer,
    gitCommit: () => '0123abc',
    lighthouseVersion: () => '13.7.0',
    now: () => new Date('2026-12-07T22:00:00Z'),
    readFile: (file) => written.get(file) ?? null,
    writeFile: (file, text) => {
      written.set(file, text);
    },
    log: (line) => {
      lines.push(line);
    },
    ...overrides,
  };
  return { deps, written, lines, stop, runLighthouse, startServer };
}

const readJson = (h: Harness, file: string): LighthouseFile => {
  const parsed: unknown = JSON.parse(h.written.get(file) ?? 'null');
  if (!isLighthouseFile(parsed)) throw new Error(`${file} is not a Lighthouse file`);
  return parsed;
};

describe('Lighthouse batch (US2.3, NFR1)', () => {
  it('--sample runs one page per kind and --all every listed page, mobile preset, performance and accessibility only', async () => {
    const sample = harness();
    expect(await runBatch(['--sample'], sample.deps)).toBe(0);
    expect(sample.runLighthouse).toHaveBeenCalledTimes(16);
    for (const call of sample.runLighthouse.mock.calls) {
      expect(call[1]).toEqual({ formFactor: 'mobile', onlyCategories: ['performance', 'accessibility'] });
    }

    const all = harness();
    expect(await runBatch(['--all'], all.deps)).toBe(0);
    expect(all.runLighthouse).toHaveBeenCalledTimes(22);
    expect(all.runLighthouse.mock.calls.map((c) => String(c[0]))).toContain('http://127.0.0.1:4174/members/forecasts/index.html');

    const neither = harness();
    expect(await runBatch([], neither.deps)).toBe(2);
    expect(neither.runLighthouse).not.toHaveBeenCalled();
  });

  it('--sample measures the sample page side-by-side.json names for a kind, so Cypress and Lighthouse check the same pages', async () => {
    const h = harness();
    const sideBySide = { pageKinds: [{ pageKind: 'dashboard', samplePage: '/dashboards/parties.html' }] };
    h.written.set(path.join(ROOT, 'tests/design-foundation/side-by-side.json'), JSON.stringify(sideBySide));
    await runBatch(['--sample'], h.deps);
    const urls = h.runLighthouse.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('http://127.0.0.1:4174/dashboards/parties.html');
    expect(urls).not.toContain('http://127.0.0.1:4174/dashboards/attendance.html');
  });

  it('writes the results to builds/lighthouse/results.json and prints the pages below 90', async () => {
    const h = harness({ '/privacy.html': [72, 100], '/index.html': [91, 88] });
    await runBatch(['--sample'], h.deps);
    const file = readJson(h, RESULTS);
    expect(file.kind).toBe('results');
    expect(file.results).toHaveLength(16);
    expect(file.results.find((r) => r.pageUrl === '/privacy.html')).toMatchObject({ pageKind: 'privacy', performance: 72, accessibility: 100 });
    expect(h.written.has(BASELINE)).toBe(false);
    const summary = h.lines.join('\n');
    expect(summary).toMatch(/2 pages? below 90/);
    const belowList = summary.slice(summary.indexOf('below 90'));
    expect(belowList.indexOf('/privacy.html')).toBeLessThan(belowList.indexOf('/index.html'));
    expect(belowList).toContain('/privacy.html  performance 72  accessibility 100');
  });

  it('--baseline writes tests/design-foundation/lighthouse-baseline.json instead, with the git commit it measured', async () => {
    const h = harness();
    await runBatch(['--sample', '--baseline'], h.deps);
    expect(h.written.has(RESULTS)).toBe(false);
    const file = readJson(h, BASELINE);
    expect(file.kind).toBe('baseline');
    expect(file.run).toMatchObject({ commit: '0123abc', lighthouseVersion: '13.7.0', formFactor: 'mobile', mode: 'sample', measuredAt: '2026-12-07T22:00:00.000Z' });

    const after = harness({ '/sitemap.html': [80, 100] }, { readFile: (f) => h.written.get(f) ?? null });
    await runBatch(['--sample'], after.deps);
    expect(after.lines.join('\n')).toMatch(/1 page dropped from the baseline[\s\S]*\/sitemap\.html/);
  });

  it('records a page that fails to load with its error and carries on', async () => {
    const h = harness();
    const real = h.runLighthouse.getMockImplementation();
    h.runLighthouse.mockImplementation(async (url: string, options: LighthouseOptions) => {
      if (url.endsWith('/sign-in/index.html')) throw new Error('net::ERR_CONNECTION_REFUSED');
      if (url.endsWith('/account/index.html')) return { requestedUrl: url, categories: { performance: { score: null }, accessibility: { score: null } } };
      if (!real) throw new Error('no stub');
      return real(url, options);
    });
    expect(await runBatch(['--sample'], h.deps)).toBe(0);
    const file = readJson(h, RESULTS);
    expect(file.results).toHaveLength(14);
    expect(file.failed).toEqual([
      expect.objectContaining({ pageUrl: '/account/index.html', pageKind: 'account', error: expect.stringMatching(/performance/) }),
      expect.objectContaining({ pageUrl: '/sign-in/index.html', pageKind: 'sign-in', error: 'net::ERR_CONNECTION_REFUSED' }),
    ]);
    expect(h.lines.join('\n')).toMatch(/2 pages? failed/);
  });

  it('exits non-zero only with --strict and a page below 90 (or a page it could not measure)', async () => {
    const low = { '/privacy.html': [72, 100] } as const;
    expect(await runBatch(['--sample'], harness(low).deps)).toBe(0);
    expect(await runBatch(['--sample', '--strict'], harness(low).deps)).toBe(1);
    expect(await runBatch(['--sample', '--strict'], harness().deps)).toBe(0);
    const failing = harness();
    failing.runLighthouse.mockRejectedValueOnce(new Error('timeout'));
    expect(await runBatch(['--sample', '--strict'], failing.deps)).toBe(1);
  });

  it('starts its server on port 4174 and always stops it, even after an error', async () => {
    const ok = harness();
    await runBatch(['--sample'], ok.deps);
    expect(ok.startServer).toHaveBeenCalledWith({ port: 4174, distDir: DIST });
    expect(ok.stop).toHaveBeenCalledTimes(1);

    const broken = harness({}, {
      writeFile: () => {
        throw new Error('disk full');
      },
    });
    await expect(runBatch(['--sample'], broken.deps)).rejects.toThrow('disk full');
    expect(broken.stop).toHaveBeenCalledTimes(1);

    const noBuild = harness({}, { distDir: path.join(DIST, 'missing') });
    await expect(runBatch(['--all'], noBuild.deps)).rejects.toThrow(/npm run build/);
    expect(noBuild.startServer).not.toHaveBeenCalled();
  });
});
