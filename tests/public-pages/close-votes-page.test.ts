/**
 * @module Tests/PublicPages/CloseVotesPage
 * @description The Close votes page as its refined board draws it (US-0106
 * U5, US4.1, AC4.1.1, AC4.1.4): the board's description under the name, the
 * framework section and 1 "More charts" section with a question title (the
 * close votes of each session), none of the Subscribe-only parts, the
 * related dashboards of the board, head texts that describe the new content,
 * and the page still free.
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

const PAGE = 'dashboards/close-votes.html';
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

const LEDE = 'dashboardViews.closeVotes.lede';
const DESCRIPTION = 'The votes in the chamber decided by the smallest margins.';
const SESSIONS = { id: 'close-votes-sessions', group: 'closeVotesSessions', title: 'How many votes were close in each session?' };

describe('the Close votes page (US4.1)', () => {
  it('has the board’s description under the name (AC4.1.1)', () => {
    expect(english(LEDE)).toBe(DESCRIPTION);
    const summary = doc.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: DESCRIPTION });
    expect(doc.querySelector('h1 + [data-rm-dashboard-summary]')).toBe(summary);
    // The hub keeps its own sentence.
    expect(english('dashboardHub.shows.closeVotes')).toBe('The votes this session with the smallest gap between yes and no.');
  });

  it('has the framework section and 1 "More charts" section with a question title (AC4.1.4)', () => {
    const framework = doc.querySelector('[data-rm-dashboard="close-votes"]');
    expect(framework?.id).toBe('close-votes-framework');
    expect(keyed(framework?.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: 'dashboardViews.closeVotes.title', text: 'Close votes' });
    // The board gives the finding straight under the name: no second description in the section.
    expect(framework?.querySelector('[data-rm-part="lead"]')).toBeNull();
    const more = doc.getElementById('close-votes-dashboard')!;
    expect(keyed(more.querySelector(':scope > h2.rm-more-charts'))).toEqual({ key: 'dashboardFramework.moreCharts', text: 'More charts' });
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual([SESSIONS.id]);
    const view = views[0]!;
    expect(more.contains(view)).toBe(true);
    expect(view.id).toBe(SESSIONS.id);
    expect(keyed(view.querySelector(':scope > h2[data-rm-part="heading"]'))).toEqual({ key: `dashboardViews.${SESSIONS.group}.title`, text: SESSIONS.title });
    const lead = `dashboardViews.${SESSIONS.group}.lead`;
    expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]')))
      .toEqual({ key: lead, text: 'Votes won by fewer than 10 votes, session by session since 2002/03.' });
  });

  it('shows no summary box, key figures or Subscribe-only parts (AC4.1.1)', () => {
    expect(html).not.toMatch(/data-rm-gate/);
    expect(doc.querySelectorAll('main [data-rm-part="summary"], main [data-rm-part="figures"], main [data-rm-part="comparison"], main [data-rm-part="drill"]')).toHaveLength(0);
    expect(doc.querySelectorAll('main canvas, main select, main form')).toHaveLength(0);
    const keys = [...doc.querySelectorAll('main [data-i18n]')].map((n) => n.getAttribute('data-i18n'));
    expect(keys.filter((k) => /^dashboardViews\.closeVotes\.(lead|narrow|explainer|finding)$/.test(k ?? ''))).toEqual([]);
  });

  it('lists Attendance, Government alignment and Coalitions under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('nav.rm-dashboard-related a[data-rm-dashboard-slug]')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['attendance', 'government-alignment', 'coalitions']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['attendance.html', 'government-alignment.html', 'coalitions.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.attendance', 'dashboardHub.names.governmentAlignment', 'dashboardHub.names.coalitions']);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Attendance', 'Government alignment', 'Coalitions']);
  });

  it('describes the new content in the title, meta description and JSON-LD, still free to use', () => {
    expect(doc.querySelector('title')?.textContent).toBe('Close votes | Riksdagsmonitor');
    expect(keyed(doc.querySelector('title')).key).toBe('dashboardViews.closeVotes.pageTitle');
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/2013\/14/);
    expect(description).toMatch(/since 2002\/03/);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(DESCRIPTION);
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Close votes | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    const dataset = graph.find((node) => node['@type'] === 'Dataset')!;
    expect(page.name).toBe('Close votes | Riksdagsmonitor');
    expect(page.description).toBe(DESCRIPTION);
    expect(page.isAccessibleForFree).toBe(true);
    expect(dataset.name).toBe('Close votes');
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(String(dataset.description)).toMatch(/2013\/14/);
  });

  it('stays free in the access policy, its views found by the lazy loader in #close-votes-dashboard', () => {
    expect(DASHBOARD_ACCESS.find((item) => item.slug === 'close-votes')).toMatchObject({ tier: 'free', containerId: 'close-votes-dashboard' });
    expect(doc.getElementById('close-votes-dashboard')).not.toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
  });
});
