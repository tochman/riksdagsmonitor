/**
 * @module Tests/PublicPages/CommitteeWorkloadPage
 * @description The Committee workload page as its refined board draws it
 * (US-0106 U7, US6.1, AC6.1.1): the board's name and description, the
 * framework section and 1 "More charts" section with a question title
 * (documents received against reports delivered, by year), none of the
 * Subscribe-only parts, the related dashboards of the board, head texts that
 * describe the new content, and the page still free.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { DASHBOARD_ACCESS } from '../../src/browser/dashboards/access-policy.js';
import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/committee-workload.html';
const html = readFileSync(join(REPO_ROOT, PAGE), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');

/** The English text at a dotted key, or `undefined`. */
function english(key: string): string | undefined {
  let node: unknown = en;
  for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part];
  return typeof node === 'string' ? node : undefined;
}

/** The element's `data-i18n` key and trimmed text. */
function keyed(element: Element | null | undefined): { key: string | null; text: string | undefined } {
  return { key: element?.getAttribute('data-i18n') ?? null, text: element?.textContent?.trim() };
}

const NAME = 'Committee workload';
const LEDE = 'dashboardViews.committeeWorkload.lede';
const DESCRIPTION = 'How many reports each committee delivered to the chamber.';
const YEARS = {
  id: 'committee-workload-years',
  group: 'committeeWorkloadYears',
  title: 'How much does each committee receive, and deliver?',
  lead: 'Documents received against reports delivered, per committee, by year.',
};

describe('the Committee workload page (US6.1)', () => {
  it('has the board’s name and description under it (AC6.1.1)', () => {
    expect(keyed(doc.querySelector('h1'))).toEqual({ key: 'dashboardHub.names.committeeWorkload', text: NAME });
    expect(english(LEDE)).toBe(DESCRIPTION);
    const summary = doc.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: DESCRIPTION });
    expect(doc.querySelector('h1 + [data-rm-dashboard-summary]')).toBe(summary);
    // The hub keeps its own sentence.
    expect(english('dashboardHub.shows.committeeWorkload')).toBe('The matters each committee received and the reports it delivered, year by year.');
  });

  it('has the framework section and 1 "More charts" section with a question title', () => {
    const framework = doc.querySelector('[data-rm-dashboard="committee-workload"]');
    expect(framework?.id).toBe('committee-workload-framework');
    expect(keyed(framework?.querySelector(':scope > h2[data-rm-part="heading"]')))
      .toEqual({ key: 'dashboardViews.committeeWorkload.title', text: NAME });
    // The board gives the finding straight under the name: no second description in the section.
    expect(framework?.querySelector('[data-rm-part="lead"]')).toBeNull();
    const more = doc.getElementById('committee-workload-dashboard')!;
    expect(keyed(more.querySelector(':scope > h2.rm-more-charts'))).toEqual({ key: 'dashboardFramework.moreCharts', text: 'More charts' });
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual([YEARS.id]);
    const view = views[0]!;
    expect(more.contains(view)).toBe(true);
    expect(view.id).toBe(YEARS.id);
    expect(keyed(view.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: `dashboardViews.${YEARS.group}.title`, text: YEARS.title });
    expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]'))).toEqual({ key: `dashboardViews.${YEARS.group}.lead`, text: YEARS.lead });
  });

  it('shows no summary box, key figures or Subscribe-only parts (AC6.1.1)', () => {
    expect(html).not.toMatch(/data-rm-gate/);
    expect(doc.querySelectorAll('main [data-rm-part="summary"], main [data-rm-part="figures"], main [data-rm-part="comparison"], main [data-rm-part="drill"]')).toHaveLength(0);
    expect(doc.querySelectorAll('main canvas, main select, main form')).toHaveLength(0);
    const keys = [...doc.querySelectorAll('[data-i18n]')].map((n) => n.getAttribute('data-i18n'));
    expect(keys.filter((k) => /^dashboardViews\.committeeWorkload\.(lead|explainer|finding)$/.test(k ?? ''))).toEqual([]);
  });

  it('lists Committees, Attendance and Close votes under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('nav.rm-dashboard-related a[data-rm-dashboard-slug]')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['committees', 'attendance', 'close-votes']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['committees.html', 'attendance.html', 'close-votes.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.committees', 'dashboardHub.names.attendance', 'dashboardHub.names.closeVotes']);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Committees', 'Attendance', 'Close votes']);
  });

  it('describes the new content in the title, meta description and JSON-LD, still free to use', () => {
    expect(doc.querySelector('title')?.textContent).toBe('Committee workload | Riksdagsmonitor');
    expect(keyed(doc.querySelector('title')).key).toBe('dashboardViews.committeeWorkload.pageTitle');
    expect(english('dashboardViews.committeeWorkload.pageTitle')).toBe('Committee workload | Riksdagsmonitor');
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/reports each Riksdag committee delivered/);
    expect(description).toMatch(/2025/);
    expect(description).toMatch(/year by year since 2000/);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Committee workload | Riksdagsmonitor');
    expect(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Committee workload | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    const dataset = graph.find((node) => node['@type'] === 'Dataset')!;
    expect(page.name).toBe('Committee workload | Riksdagsmonitor');
    expect(page.description).toBe(DESCRIPTION);
    expect(page.isAccessibleForFree).toBe(true);
    expect(dataset.name).toBe(NAME);
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(String(dataset.description)).toMatch(/2025/);
  });

  it('stays free in the access policy, its views found by the lazy loader in #committee-workload-dashboard', () => {
    expect(DASHBOARD_ACCESS.find((item) => item.slug === 'committee-workload'))
      .toMatchObject({ tier: 'free', containerId: 'committee-workload-dashboard' });
    expect(doc.getElementById('committee-workload-dashboard')).not.toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
  });
});
