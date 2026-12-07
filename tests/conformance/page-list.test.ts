/**
 * @file tests/conformance/page-list.test.ts
 * @description The list of built pages the Lighthouse batch measures
 * (US-0405 U9, US2.3 AC2.3.1, NFR1), against the small built site under
 * `tests/fixtures/conformance/built-site/` (26 `.html` files: 22 pages, a
 * 404 page, a redirect stub, a file under `cia-data/` and a leftover
 * per-language copy of a page translated in the browser).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as paths from '../../scripts/normalize-static-html-chrome/paths.js';
import { listBuiltPages, samplePerKind } from '../../scripts/lighthouse-batch/pages.js';
import { PAGE_KINDS } from '../../scripts/lighthouse-batch/result.js';

const SITE = path.resolve(__dirname, '../fixtures/conformance/built-site');
const OLDER = new Set(['news/2026-02-10-biodiversity-citizenship-en.html']);

/** An independent count of the fixture's `.html` files. */
function countHtml(dir: string): number {
  return readdirSync(dir, { withFileTypes: true }).reduce((n, entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return n + countHtml(full);
    return n + (entry.name.endsWith('.html') ? 1 : 0);
  }, 0);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('built page list (US2.3, NFR1)', () => {
  it('lists every page of the built site as a site path with its page kind, through walkHtmlFiles', () => {
    const walk = vi.spyOn(paths, 'walkHtmlFiles');
    const { pages } = listBuiltPages(SITE, OLDER);
    expect(walk).toHaveBeenCalledWith(SITE);
    expect(pages.map((p) => p.pageUrl)).toEqual(expect.arrayContaining(['/index.html', '/news/index.html', '/dashboards/parties.html', '/members/forecasts/index.html']));
    expect(pages.find((p) => p.pageUrl === '/news/2026-02-10-biodiversity-citizenship-en.html')?.pageKind).toBe('older-article');
    expect(pages.find((p) => p.pageUrl === '/dashboard/index.html')?.pageKind).toBe('dashboard-hub');
    expect([...pages.map((p) => p.pageUrl)]).toEqual([...pages.map((p) => p.pageUrl)].sort());
  });

  it('skips 404.html, redirect stubs and files under cia-data/, saying why', () => {
    const { pages, skipped } = listBuiltPages(SITE, OLDER);
    const urls = pages.map((p) => p.pageUrl);
    for (const url of ['/404.html', '/old-page.html', '/cia-data/report.html']) expect(urls).not.toContain(url);
    expect(skipped).toEqual(
      expect.arrayContaining([
        { relPath: '404.html', reason: 'not-found-page' },
        { relPath: 'old-page.html', reason: 'redirect-stub' },
        { relPath: 'cia-data/report.html', reason: 'data-file' },
      ]),
    );
  });

  it('samplePerKind returns exactly one page per page kind, the same one on every run', () => {
    const { pages } = listBuiltPages(SITE, OLDER);
    const sample = samplePerKind(pages);
    expect(sample.map((p) => p.pageKind).sort()).toEqual([...PAGE_KINDS].sort());
    expect(samplePerKind([...pages].reverse())).toEqual(sample);
    expect(sample.find((p) => p.pageKind === 'dashboard')?.pageUrl).toBe('/dashboards/attendance.html');
    expect(sample.find((p) => p.pageKind === 'members')?.pageUrl).toBe('/members/forecasts/index.html');
  });

  it('fails on a missing build folder with a message to run npm run build first', () => {
    const missing = path.join(SITE, 'no-such-dist');
    expect(existsSync(missing)).toBe(false);
    expect(() => listBuiltPages(missing)).toThrow(/npm run build/);
  });

  it('measures pages translated in the browser once, in English; static Swedish copies and Swedish articles stay', () => {
    const { pages, skipped } = listBuiltPages(SITE, OLDER);
    const urls = pages.map((p) => p.pageUrl);
    expect(urls).not.toContain('/index_de.html');
    expect(skipped).toContainEqual({ relPath: 'index_de.html', reason: 'browser-translated' });
    expect(urls.filter((u) => u.includes('?'))).toEqual([]);
    expect(urls).toEqual(expect.arrayContaining(['/privacy_sv.html', '/sitemap_sv.html', '/news/2026-05-04-realtime-pulse_sv.html', '/news/2026-06-13-realtime-monitor-sv.html']));
  });

  it('accounts for every .html file: listed pages plus skipped files equal the files in the build', () => {
    const { pages, skipped } = listBuiltPages(SITE, OLDER);
    const total = countHtml(SITE);
    expect(total).toBe(26);
    expect(pages).toHaveLength(22);
    expect(pages.length + skipped.length).toBe(total);
  });
});
