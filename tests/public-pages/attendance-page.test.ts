/**
 * @module Tests/PublicPages/AttendancePage
 * @description The Attendance page as its refined board draws it (US-0106
 * U4, US3.1, AC3.1.1, AC3.1.4): the board's description under the name, the
 * framework section and 2 "More charts" sections with question titles (the
 * member lookup and the year-by-year chart), none of the Subscribe-only parts,
 * the related dashboards of the board, head texts that describe the new
 * content, and the page still free.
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

const PAGE = 'dashboards/attendance.html';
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

const LEDE = 'dashboardViews.attendance.lede';
const MORE_VIEWS = [
  { id: 'attendance-member', group: 'attendanceMember', title: 'How often was one member present?' },
  { id: 'attendance-years', group: 'attendanceYears', title: 'How has each party’s attendance changed since 2002?' },
] as const;
const DESCRIPTION = 'How often each party’s members were present when the chamber voted.';

describe('the Attendance page (US3.1)', () => {
  it('has the board’s description under the name (AC3.1.1)', () => {
    expect(english(LEDE)).toBe(DESCRIPTION);
    const summary = doc.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: DESCRIPTION });
    expect(doc.querySelector('h1 + [data-rm-dashboard-summary]')).toBe(summary);
  });

  it('has the framework section and 2 "More charts" sections with question titles (AC3.1.4)', () => {
    const framework = doc.querySelector('[data-rm-dashboard="attendance"]');
    expect(framework?.id).toBe('attendance-framework');
    expect(keyed(framework?.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: 'dashboardViews.attendance.title', text: 'Attendance' });
    // The board gives the finding straight under the name: no second description in the section.
    expect(framework?.querySelector('[data-rm-part="lead"]')).toBeNull();
    const more = doc.getElementById('attendance-dashboard')!;
    expect(keyed(more.querySelector(':scope > h2.rm-more-charts'))).toEqual({ key: 'dashboardFramework.moreCharts', text: 'More charts' });
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual(MORE_VIEWS.map((v) => v.id));
    views.forEach((view, i) => {
      const { id, group, title } = MORE_VIEWS[i]!;
      expect(more.contains(view)).toBe(true);
      expect(view.id).toBe(id);
      expect(keyed(view.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: `dashboardViews.${group}.title`, text: title });
      const lead = `dashboardViews.${group}.lead`;
      expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]'))).toEqual({ key: lead, text: english(lead) });
    });
  });

  it('shows no summary box, key figures or Subscribe-only parts, and none of the old lookup under the table (AC3.1.1)', () => {
    expect(html).not.toMatch(/data-rm-gate/);
    expect(doc.querySelectorAll('main [data-rm-part="summary"], main [data-rm-part="figures"], main [data-rm-part="comparison"], main [data-rm-part="drill"]')).toHaveLength(0);
    expect(doc.querySelectorAll('main canvas, main select, main form')).toHaveLength(0);
    const keys = [...doc.querySelectorAll('main [data-i18n]')].map((n) => n.getAttribute('data-i18n'));
    expect(keys.filter((k) => /^dashboardViews\.attendance\.(lookup|member|explainer|lead$)/.test(k ?? ''))).toEqual([]);
  });

  it('lists Close votes, Government alignment and Parties under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('nav.rm-dashboard-related a[data-rm-dashboard-slug]')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['close-votes', 'government-alignment', 'parties']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['close-votes.html', 'government-alignment.html', 'parties.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.closeVotes', 'dashboardHub.names.governmentAlignment', 'dashboardHub.names.parties']);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Close votes', 'Government alignment', 'Parties']);
  });

  it('describes the new content in the title, meta description and JSON-LD, still free to use', () => {
    expect(doc.querySelector('title')?.textContent).toBe('Attendance | Riksdagsmonitor');
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/2025/);
    expect(description).toMatch(/look up any member/i);
    expect(description).toMatch(/since 2002/);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    const dataset = graph.find((node) => node['@type'] === 'Dataset')!;
    expect(page.description).toBe(DESCRIPTION);
    expect(page.isAccessibleForFree).toBe(true);
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(String(dataset.description)).toMatch(/each year since 2002/);
    expect(String(dataset.description)).not.toMatch(/session/);
  });

  it('stays free in the access policy, its views found by the lazy loader in #attendance-dashboard', () => {
    expect(DASHBOARD_ACCESS.find((item) => item.slug === 'attendance')).toMatchObject({ tier: 'free', containerId: 'attendance-dashboard' });
    expect(doc.getElementById('attendance-dashboard')).not.toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
  });
});
