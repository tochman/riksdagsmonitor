/**
 * @module Tests/PublicPages/GovernmentAlignmentPage
 * @description The Government alignment page as its refined board draws it
 * (US-0106 U6, US5.1, AC5.1.1): the board's name and description, the
 * framework section and 1 "More charts" section with a question title
 * (alignment term by term), none of the Subscribe-only parts, the related
 * dashboards of the board, head texts that describe the new content, and the
 * page still free.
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

const PAGE = 'dashboards/government-alignment.html';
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

const NAME = 'Government alignment';
const LEDE = 'dashboardViews.governmentAlignment.lede';
const DESCRIPTION = 'How often each party voted the same way as the government parties.';
const TERMS = {
  id: 'government-alignment-terms',
  group: 'governmentAlignmentTerms',
  title: 'How has each party’s alignment changed term by term?',
  lead: 'Share of votes with the government, per term since 2002.',
};

describe('the Government alignment page (US5.1)', () => {
  it('has the board’s name and description under it (AC5.1.1)', () => {
    expect(keyed(doc.querySelector('h1'))).toEqual({ key: 'dashboardHub.names.governmentAlignment', text: NAME });
    expect(english(LEDE)).toBe(DESCRIPTION);
    const summary = doc.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: DESCRIPTION });
    expect(doc.querySelector('h1 + [data-rm-dashboard-summary]')).toBe(summary);
    // The hub keeps its own sentence.
    expect(english('dashboardHub.shows.governmentAlignment')).toBe('How often each party votes the same way as the government, this session and this term.');
  });

  it('has the framework section and 1 "More charts" section with a question title', () => {
    const framework = doc.querySelector('[data-rm-dashboard="government-alignment"]');
    expect(framework?.id).toBe('government-alignment-framework');
    expect(keyed(framework?.querySelector(':scope > h2[data-rm-part="heading"]')))
      .toEqual({ key: 'dashboardViews.governmentAlignment.title', text: NAME });
    // The board gives the finding straight under the name: no second description in the section.
    expect(framework?.querySelector('[data-rm-part="lead"]')).toBeNull();
    const more = doc.getElementById('government-alignment-dashboard')!;
    expect(keyed(more.querySelector(':scope > h2.rm-more-charts'))).toEqual({ key: 'dashboardFramework.moreCharts', text: 'More charts' });
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual([TERMS.id]);
    const view = views[0]!;
    expect(more.contains(view)).toBe(true);
    expect(view.id).toBe(TERMS.id);
    expect(keyed(view.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: `dashboardViews.${TERMS.group}.title`, text: TERMS.title });
    expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]'))).toEqual({ key: `dashboardViews.${TERMS.group}.lead`, text: TERMS.lead });
  });

  it('shows no summary box, key figures or Subscribe-only parts (AC5.1.1)', () => {
    expect(html).not.toMatch(/data-rm-gate/);
    expect(doc.querySelectorAll('main [data-rm-part="summary"], main [data-rm-part="figures"], main [data-rm-part="comparison"], main [data-rm-part="drill"]')).toHaveLength(0);
    expect(doc.querySelectorAll('main canvas, main select, main form')).toHaveLength(0);
    const keys = [...doc.querySelectorAll('[data-i18n]')].map((n) => n.getAttribute('data-i18n'));
    expect(keys.filter((k) => /^dashboardViews\.governmentAlignment\.(lead|explainer|finding)$/.test(k ?? ''))).toEqual([]);
  });

  it('lists Attendance, Close votes and Parties under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('nav.rm-dashboard-related a[data-rm-dashboard-slug]')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['attendance', 'close-votes', 'parties']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['attendance.html', 'close-votes.html', 'parties.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.attendance', 'dashboardHub.names.closeVotes', 'dashboardHub.names.parties']);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Attendance', 'Close votes', 'Parties']);
  });

  it('describes the new content in the title, meta description and JSON-LD, still free to use', () => {
    expect(doc.querySelector('title')?.textContent).toBe('Government alignment | Riksdagsmonitor');
    expect(keyed(doc.querySelector('title')).key).toBe('dashboardViews.governmentAlignment.pageTitle');
    expect(english('dashboardViews.governmentAlignment.pageTitle')).toBe('Government alignment | Riksdagsmonitor');
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/2013\/14/);
    expect(description).toMatch(/term by term since 2002/);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Government alignment | Riksdagsmonitor');
    expect(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Government alignment | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    const dataset = graph.find((node) => node['@type'] === 'Dataset')!;
    expect(page.name).toBe('Government alignment | Riksdagsmonitor');
    expect(page.description).toBe(DESCRIPTION);
    expect(page.isAccessibleForFree).toBe(true);
    expect(dataset.name).toBe(NAME);
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(String(dataset.description)).toMatch(/2013\/14/);
  });

  it('stays free in the access policy, its views found by the lazy loader in #government-alignment-dashboard', () => {
    expect(DASHBOARD_ACCESS.find((item) => item.slug === 'government-alignment'))
      .toMatchObject({ tier: 'free', containerId: 'government-alignment-dashboard' });
    expect(doc.getElementById('government-alignment-dashboard')).not.toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
  });
});
