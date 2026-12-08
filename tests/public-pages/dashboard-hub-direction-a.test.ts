/**
 * @module Tests/PublicPages/DashboardHubDirectionA
 * @description The Direction A dashboard hub (US-0405 U5, US1.8 AC1.8.1,
 * FR3.3, FR5.1, `A-Dashboards-Hub`): `dashboard/index.html` is headed
 * "Dashboards", has no banner, and lists the 14 dashboards in one ruled
 * `.rm-table` with the columns Dashboard, What it shows and Access. The
 * Access column follows `DASHBOARD_ACCESS`, the lock before "Subscribers" is
 * decorative, every cell carries its column label for the stacked phone
 * rows, and the hub's "More charts" keep every hook recorded in Step 1.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { DASHBOARD_ACCESS, tierOf } from '../../src/browser/dashboards/access-policy.js';
import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import hooks from './dashboard-pages-hooks.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const HUB_FILE = hooks.hub.file;
const sha = (s: string): string => createHash('sha256').update(s).digest('hex');

function loadHub(): Document {
  return new DOMParser().parseFromString(readFileSync(join(REPO_ROOT, HUB_FILE), 'utf8'), 'text/html');
}

/** The hub's English texts; `undefined` until U5 adds them. */
interface HubTexts {
  readonly title?: string;
  readonly columns?: { readonly dashboard?: string; readonly shows?: string; readonly access?: string };
  readonly free?: string;
  readonly subscribers?: string;
}
const HUB: HubTexts = (en as { dashboardHub?: HubTexts }).dashboardHub ?? {};

/** The page a dashboard lives on, as the hub links it. */
function hrefOf(slug: string): string {
  return slug === 'politician' ? '../politician-dashboard.html' : `../dashboards/${slug}.html`;
}

function table(doc: Document): HTMLTableElement {
  const found = doc.querySelectorAll<HTMLTableElement>('main table.rm-table');
  expect(found, 'one .rm-table in main').toHaveLength(1);
  return found[0]!;
}

function rows(doc: Document): HTMLTableRowElement[] {
  return [...table(doc).querySelectorAll<HTMLTableRowElement>('tbody tr')];
}

describe('dashboard hub, Direction A (AC1.8.1)', () => {
  it('is headed "Dashboards" with one h1, and shows no banner picture or image', () => {
    const doc = loadHub();
    const h1s = doc.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0]!.textContent?.trim()).toBe('Dashboards');
    expect(h1s[0]!.getAttribute('data-i18n')).toBe('dashboardHub.title');
    expect(doc.querySelectorAll('.hero-banner, .hero-banner-picture, .hero-banner-bg, .hero-header-text')).toHaveLength(0);
    const banners = [...doc.querySelectorAll('img, source')].filter((el) => /banner/.test(`${el.getAttribute('src') ?? ''} ${el.getAttribute('srcset') ?? ''}`));
    expect(banners).toEqual([]);
  });

  it('lists the dashboards in one .rm-table with a caption, three column headers and a row header per dashboard', () => {
    const doc = loadHub();
    const t = table(doc);
    const caption = t.querySelector('caption');
    expect(caption?.textContent?.trim().length ?? 0).toBeGreaterThan(0);
    expect(caption?.getAttribute('data-i18n')).toBe('dashboardHub.caption');
    const cols = [...t.querySelectorAll('thead th')];
    expect(cols.map((th) => th.getAttribute('scope'))).toEqual(['col', 'col', 'col']);
    expect(cols.map((th) => th.getAttribute('data-i18n'))).toEqual(['dashboardHub.columns.dashboard', 'dashboardHub.columns.shows', 'dashboardHub.columns.access']);
    expect(cols.map((th) => th.textContent?.trim())).toEqual(['Dashboard', 'What it shows', 'Access']);
    for (const row of rows(doc)) {
      expect(row.querySelectorAll('th[scope="row"]'), row.outerHTML.slice(0, 120)).toHaveLength(1);
    }
  });

  it('has exactly 14 rows, the politician dashboard included, each linking its page with a data-testid', () => {
    const doc = loadHub();
    const found = rows(doc);
    expect(found).toHaveLength(14);
    const slugs = found.map((row) => row.getAttribute('data-rm-dashboard-slug'));
    expect([...slugs].sort()).toEqual(DASHBOARD_ACCESS.map((item) => item.slug).sort());
    for (const row of found) {
      const slug = row.getAttribute('data-rm-dashboard-slug')!;
      const anchor = row.querySelector('th[scope="row"] a');
      expect(anchor?.getAttribute('href'), slug).toBe(hrefOf(slug));
      expect(anchor?.getAttribute('data-testid'), slug).toBe(`dashboard-hub-link-${slug}`);
      expect(anchor?.textContent?.trim().length ?? 0, slug).toBeGreaterThan(0);
    }
  });

  it('says Free or Subscribers in each Access cell exactly as DASHBOARD_ACCESS does', () => {
    const doc = loadHub();
    for (const row of rows(doc)) {
      const slug = row.getAttribute('data-rm-dashboard-slug')!;
      const cell = row.querySelector('td[data-rm-access]');
      const tier = tierOf(slug);
      expect(cell?.getAttribute('data-rm-access'), slug).toBe(tier);
      expect(cell?.textContent?.trim(), slug).toBe(tier === 'free' ? 'Free' : 'Subscribers');
      const word = cell?.querySelector('[data-i18n]');
      expect(word?.getAttribute('data-i18n'), slug).toBe(tier === 'free' ? 'dashboardHub.free' : 'dashboardHub.subscribers');
    }
  });

  it('puts a decorative lock before "Subscribers" only, and Free is the word alone', () => {
    const doc = loadHub();
    for (const row of rows(doc)) {
      const slug = row.getAttribute('data-rm-dashboard-slug')!;
      const cell = row.querySelector('td[data-rm-access]')!;
      const icons = [...cell.querySelectorAll('svg, img')];
      if (tierOf(slug) === 'free') {
        expect(icons, slug).toHaveLength(0);
      } else {
        expect(icons, slug).toHaveLength(1);
        expect(icons[0]!.getAttribute('aria-hidden'), slug).toBe('true');
        expect(cell.firstElementChild?.tagName.toLowerCase(), `${slug}: the lock comes first`).toBe('svg');
      }
      expect(cell.getAttribute('style'), slug).toBeNull();
    }
  });

  it('labels every cell with its column text, so the rows stack on a phone', () => {
    const doc = loadHub();
    const labels = [HUB.columns?.dashboard, HUB.columns?.shows, HUB.columns?.access];
    const keys = ['dashboardHub.columns.dashboard', 'dashboardHub.columns.shows', 'dashboardHub.columns.access'];
    expect(labels.every((text) => typeof text === 'string' && text.length > 0), 'dashboardHub.columns.* in en.json').toBe(true);
    for (const row of rows(doc)) {
      const cells = [...row.children];
      expect(cells, row.getAttribute('data-rm-dashboard-slug') ?? '').toHaveLength(3);
      cells.forEach((cell, index) => {
        expect(cell.getAttribute('data-label')).toBe(labels[index]);
        expect(cell.getAttribute('data-i18n-attr')).toBe(`data-label:${keys[index]}`);
      });
    }
  });

  it('keeps #hub-framework, the "More charts" sections and the cia-entry script as recorded in Step 1', () => {
    const doc = loadHub();
    const recorded = hooks.hub;
    expect(doc.querySelector(`#${recorded.frameworkId}[data-rm-dashboard="${recorded.slug}"]`)).not.toBeNull();
    const content = doc.getElementById(recorded.contentId);
    expect(content).not.toBeNull();
    expect([...content!.querySelectorAll(':scope > section[id]')].map((s) => s.id)).toEqual(recorded.contentSectionIds);
    expect(sha(content!.innerHTML), 'the "More charts" markup is unchanged').toBe(recorded.contentHash);
    expect([...doc.querySelectorAll('canvas[id]')].map((c) => c.id)).toEqual(recorded.canvasIds);
    const present = new Set([...doc.querySelectorAll('[data-i18n], [data-i18n-html]')].flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html')]));
    for (const key of recorded.i18nKeys) {
      // The framework heading keeps its key whatever its level.
      expect(present.has(key), key).toBe(true);
    }
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(recorded.scripts);
  });
});
