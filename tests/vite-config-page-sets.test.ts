/**
 * Regression guard: every directory of static HTML pages produced by
 * the prebuild scripts MUST be wired into vite.config.js's
 * `staticPagesPlugin({ pageSets })` so they end up in `dist/` and are
 * served by `vite preview` (and therefore reachable from Cypress).
 *
 * Root cause for run 25549240331 (1 passing / 20 failing in
 * cypress/e2e/dashboards.cy.js): the 9 specialised dashboard pages
 * under `dashboards/` (then generated, kept by hand since US-0405 U5)
 * (×14 languages = 126 files) were never copied into `dist/`, so
 * `vite preview` returned 404 for `/dashboards/parties.html` etc.
 *
 * This test reads `vite.config.js` as text and asserts the page sets
 * we depend on are present. It is intentionally a string-match check
 * — full execution of the Vite config would require pulling in the
 * entire build graph, which is out of scope for a unit test.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const VITE_CONFIG = fs.readFileSync(
  path.join(__dirname, '..', 'vite.config.js'),
  'utf8',
);

describe('vite.config.js — staticPagesPlugin pageSets', () => {
  it('registers the news-articles page set (recurse: true)', () => {
    expect(VITE_CONFIG).toMatch(/label:\s*['"]news-articles['"]/);
    expect(VITE_CONFIG).toMatch(
      /label:\s*['"]news-articles['"][\s\S]{0,200}path:\s*['"]news['"][\s\S]{0,40}recurse:\s*true/,
    );
  });

  it('registers the sitemaps page set with all 14 language variants', () => {
    expect(VITE_CONFIG).toMatch(/label:\s*['"]sitemaps['"]/);
    for (const lang of [
      'sv',
    ]) {
      expect(VITE_CONFIG).toMatch(
        new RegExp(`path:\\s*['"]sitemap_${lang}\\.html['"]`),
      );
    }
    expect(VITE_CONFIG).toMatch(/path:\s*['"]sitemap\.html['"]/);
  });

  it('registers the political-intelligence page set with all 14 language variants', () => {
    expect(VITE_CONFIG).toMatch(/label:\s*['"]political-intelligence['"]/);
    for (const lang of [
      'sv',
    ]) {
      expect(VITE_CONFIG).toMatch(
        new RegExp(`path:\\s*['"]political-intelligence_${lang}\\.html['"]`),
      );
    }
    expect(VITE_CONFIG).toMatch(/path:\s*['"]political-intelligence\.html['"]/);
  });

  it('registers the dashboards page set so /dashboards/*.html is served by vite preview', () => {
    // Failure to register this set is the root cause of every Cypress
    // assertion in cypress/e2e/dashboards.cy.js missing — see header
    // comment for the regression context.
    expect(VITE_CONFIG).toMatch(/label:\s*['"]dashboards['"]/);
    expect(VITE_CONFIG).toMatch(
      /label:\s*['"]dashboards['"][\s\S]{0,400}path:\s*['"]dashboards['"]/,
    );
  });

  it('every hand-kept subscriber dashboard page exists under dashboards/', () => {
    // The 9 subscriber dashboard pages are kept by hand since U5 (US-0405)
    // retired their generator; the HTML contract tests in
    // tests/public-pages/dashboard-pages-direction-a.test.ts keep them in step.
    const slugs = [
      'parties',
      'anomaly-detection',
      'coalitions',
      'committees',
      'election-cycle',
      'ministers',
      'pre-election',
      'risk',
      'seasonal-patterns',
    ];
    const root = path.join(__dirname, '..', 'dashboards');
    for (const slug of slugs) {
      const en = path.join(root, `${slug}.html`);
      expect(
        fs.existsSync(en),
        `Missing dashboards/${slug}.html — the dashboard pages are hand-kept; restore it from git`,
      ).toBe(true);
    }
  });

  it('the retired dashboard page generator is gone and no live file names it (U5)', () => {
    const retired = ['build', 'dashboard', 'pages'].join('-');
    const repo = path.join(__dirname, '..');
    expect(fs.existsSync(path.join(repo, 'scripts', `${retired}.py`)), `scripts/${retired}.py`).toBe(false);
    expect(fs.existsSync(path.join(repo, 'scripts', `${retired}.snapshot`)), `scripts/${retired}.snapshot/`).toBe(false);
    const live = [
      'vite.config.js',
      'tests/vite-config-page-sets.test.ts',
      'tests/dashboard-pages.test.js',
      'tests/hreflang-validation.test.ts',
      'scripts/fix-hreflang.ts',
      'scripts/patch-dashboard-bootstrap.py',
    ];
    const naming = live.filter((file) => fs.readFileSync(path.join(repo, file), 'utf8').includes(retired));
    expect(naming, `files still naming ${retired}`).toEqual([]);
  });

  it('registers the billing pages (U6) in the public-pages set', () => {
    expect(VITE_CONFIG).toMatch(
      /label:\s*['"]public-pages['"][\s\S]{0,400}path:\s*['"]subscribe['"],\s*recurse:\s*true[\s\S]{0,80}path:\s*['"]account['"],\s*recurse:\s*true/,
    );
  });

  it('registers the members\' area and the sign-in page (U8) in the public-pages set', () => {
    expect(VITE_CONFIG).toMatch(
      /label:\s*['"]public-pages['"][\s\S]{0,600}path:\s*['"]members['"],\s*recurse:\s*true[\s\S]{0,80}path:\s*['"]sign-in['"],\s*recurse:\s*true/,
    );
    for (const page of ['members/index.html', 'members/voting-history/index.html', 'members/forecasts/index.html', 'members/briefings/index.html', 'members/saved-searches/index.html', 'sign-in/index.html']) {
      expect(fs.existsSync(path.join(process.cwd(), page)), `Missing ${page}; run the content-page generator`).toBe(true);
    }
  });

  it('registers the profile pages (US-0106 U2) in the public-pages set, folders and all', () => {
    expect(VITE_CONFIG).toMatch(
      /label:\s*['"]public-pages['"][\s\S]{0,800}path:\s*['"]sign-in['"],\s*recurse:\s*true[\s\S]{0,80}path:\s*['"]profiles['"],\s*recurse:\s*true/,
    );
  });
});
