/**
 * @file tests/public-pages/dashboard-gate-offer.test.ts
 * @description The locked view's "What you get with this dashboard" list
 * (US-0106 U1, US1.4; refined mockups Q5, LockedView board): each of the 10
 * subscriber pages lists, inside its `[data-rm-gate-offer]`, the four
 * subscriber parts (summary, key figures, comparison, drill-down) with
 * `dashboardGate.youGet.*` keys, after its description; the 4 free pages
 * have no offer at all.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { REPO_ROOT } from './fixtures.js';

const SUBSCRIBER_PAGES = [
  'dashboards/parties.html',
  'dashboards/coalitions.html',
  'dashboards/committees.html',
  'dashboards/ministers.html',
  'politician-dashboard.html',
  'dashboards/election-cycle.html',
  'dashboards/pre-election.html',
  'dashboards/seasonal-patterns.html',
  'dashboards/anomaly-detection.html',
  'dashboards/risk.html',
];
const FREE_PAGES = [
  'dashboards/attendance.html',
  'dashboards/close-votes.html',
  'dashboards/government-alignment.html',
  'dashboards/committee-workload.html',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

function page(path: string): Document {
  return new DOMParser().parseFromString(readFileSync(join(REPO_ROOT, path), 'utf-8'), 'text/html');
}

function offerList(path: string): HTMLUListElement | null {
  return page(path).querySelector<HTMLUListElement>('[data-rm-gate-offer] ul[data-rm-gate-parts]');
}

describe('the locked view lists what a subscriber gets', () => {
  it.each(SUBSCRIBER_PAGES)('%s lists the four parts in order, each with a title and a text key', (path) => {
    const list = offerList(path);
    expect(list, path).not.toBeNull();
    const items = [...list!.querySelectorAll(':scope > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      expect(li.querySelector('strong')?.getAttribute('data-i18n')).toBe(`dashboardGate.youGet.${PARTS[i]}.title`);
      // The shared text, or the page's own wording once it is rebuilt on its board (Committees, US-0106 U10).
      expect(li.querySelector('span')?.getAttribute('data-i18n'))
        .toMatch(new RegExp(`^(dashboardGate\\.youGet\\.${PARTS[i]}\\.text|dashboardViews\\.[A-Za-z]+\\.youGet\\.${PARTS[i]})$`));
      expect(li.textContent?.trim()).not.toBe('');
    });
  });

  it.each(SUBSCRIBER_PAGES)('%s introduces the list after the dashboard description', (path) => {
    const offer = page(path).querySelector('[data-rm-gate-offer]')!;
    const lead = offer.querySelector('p[data-i18n="dashboardGate.youGet.lead"]');
    expect(lead, path).not.toBeNull();
    expect(lead!.previousElementSibling?.getAttribute('data-i18n')).toMatch(/^(dashboardHub\.shows\.|dashboardViews\.[A-Za-z]+\.lede$)/);
    expect(lead!.nextElementSibling?.matches('ul[data-rm-gate-parts]')).toBe(true);
  });

  it('the list is a plain semantic list with no inline styles', () => {
    for (const path of SUBSCRIBER_PAGES) {
      const list = offerList(path)!;
      expect(list.getAttribute('role') ?? 'list').toBe('list');
      expect(list.querySelectorAll('[style]')).toHaveLength(0);
    }
  });

  it.each(FREE_PAGES)('%s, a free page, has no offer and no list', (path) => {
    const doc = page(path);
    expect(doc.querySelector('[data-rm-gate-offer]')).toBeNull();
    expect(doc.querySelector('[data-i18n^="dashboardGate.youGet."]')).toBeNull();
  });
});
