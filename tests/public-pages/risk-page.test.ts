/**
 * @module Tests/PublicPages/RiskPage
 * @description The Risk page as its board draws it (US-0106 U17, US16.1,
 * AC16.1.1, AC16.1.4, AC16.1.5): the board's name and description inside the
 * gate, the framework section, the 2 "More charts" sections with question
 * titles and the explainer section behind the gate, the locked view's Risk
 * wording with none of the subscriber parts, the related dashboards of the
 * board, head text that describes the new content with no "45 risk rules",
 * none of the old cards, and no chart outside a framework section.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/risk.html';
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

const LEDE = 'dashboardViews.risk.lede';
const PAGE_TITLE = 'Risk: warning signs in members’ records, per party | Riksdagsmonitor';
const MORE_VIEWS = [
  { id: 'risk-kinds', group: 'riskKinds' },
  { id: 'risk-levels', group: 'riskLevels' },
] as const;
const METHOD_PARTS = ['prompt', 'build', 'levels', 'kindsLead'] as const;
const METHOD_KINDS = ['absence', 'discipline', 'others'] as const;
const OLD_IDS = [
  'earlyWarnings', 'riskHeatMap', 'heatMapLegend', 'filterHighRisk', 'riskRuleFilter', 'resetZoom',
  'riskDistributionChart', 'anomalyDetectionChart', 'crisisResilienceChart', 'riskEvolutionChart',
  'ethicsConcernsList', 'electoralRiskList', 'lastUpdated',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Risk page (US16.1)', () => {
  it('has the board’s name and description inside the gate and in the locked view (AC16.1.1)', () => {
    expect(english(LEDE)).toBe('Warning signs in members’ records, such as absence, added up per party.');
    const gate = doc.querySelector('[data-rm-gate="risk"]')!;
    expect(keyed(gate.querySelector('h1[data-rm-gate-heading]'))).toEqual({ key: 'dashboardViews.risk.name', text: 'Risk' });
    expect(keyed(gate.querySelector('[data-rm-dashboard-summary]'))).toEqual({ key: LEDE, text: english(LEDE) });
    expect(keyed(gate.querySelector('[data-rm-gate-offer] h2 + p'))).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section, 2 "More charts" sections with question titles and the explainer, all behind the gate (AC16.1.5)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="risk"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    expect(keyed(framework?.querySelector('h2[data-rm-part="heading"]')))
      .toEqual({ key: 'dashboardViews.risk.title', text: english('dashboardViews.risk.title') });
    const container = doc.getElementById('risk-dashboard')!;
    expect(area.contains(container)).toBe(true);
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual(MORE_VIEWS.map((v) => v.id));
    MORE_VIEWS.forEach(({ id, group }, i) => {
      const view = views[i]!;
      expect(container.contains(view)).toBe(true);
      expect(view.id).toBe(id);
      const heading = view.querySelector(':scope > h2[data-rm-part="heading"]');
      expect(keyed(heading)).toEqual({ key: `dashboardViews.${group}.title`, text: english(`dashboardViews.${group}.title`) });
      expect(heading?.textContent?.trim()).toMatch(/\?$/);
      const lead = view.querySelector(':scope > p[data-rm-part="lead"]');
      expect(keyed(lead)).toEqual({ key: `dashboardViews.${group}.lead`, text: english(`dashboardViews.${group}.lead`) });
    });
    // The drill-down's "How the scores are built" link points here.
    const explainer = doc.getElementById('risk-explainer')!;
    expect(explainer).not.toBeNull();
    expect(container.contains(explainer)).toBe(true);
    expect(keyed(explainer.querySelector('h2'))).toEqual({ key: 'dashboardViews.risk.method.title', text: 'How the scores are built' });
    expect(explainer.getAttribute('aria-labelledby')).toBe(explainer.querySelector('h2')?.id);
    for (const part of METHOD_PARTS) {
      const key = `dashboardViews.risk.method.${part}`;
      expect(keyed(explainer.querySelector(`p[data-i18n="${key}"]`))).toEqual({ key, text: english(key) });
    }
    const kinds = [...explainer.querySelectorAll('ul > li')];
    expect(kinds.map((li) => keyed(li))).toEqual(METHOD_KINDS.map((kind) => {
      const key = `dashboardViews.risk.method.kinds.${kind}`;
      return { key, text: english(key) };
    }));
  });

  it('words the locked view’s list for Risk and shows none of the subscriber parts (AC16.1.4)', () => {
    const offer = doc.querySelector('[data-rm-gate-offer]')!;
    const items = [...offer.querySelectorAll('ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.risk.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(offer.querySelectorAll('[data-rm-dashboard], [data-rm-dashboard-view], #risk-explainer, canvas, table, form')).toHaveLength(0);
    expect(offer.closest('[data-rm-gate-dashboard]')).toBeNull();
  });

  it('lists Politician, Parties and Attendance under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['politician', 'parties', 'attendance']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['../politician-dashboard.html', 'parties.html', 'attendance.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.politician', 'dashboardHub.names.parties', 'dashboardHub.names.attendance']);
  });

  it('describes the new content in the title, meta description, keywords and JSON-LD, with no "45 risk rules"', () => {
    expect(english('dashboards.risk.page_title')).toBe(PAGE_TITLE);
    expect(keyed(doc.querySelector('title'))).toEqual({ key: 'dashboards.risk.page_title', text: PAGE_TITLE });
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/risk score/);
    expect(description).toMatch(/absence/);
    // "Citizen Intelligence Agency", the data's source, may stay; "intelligence analysis" may not.
    const stale = /45 (risk )?rules|349 MPs|P90|P99|anomal|OSINT|political intelligence|intelligence analysis|heat map|electoral|ethics|crisis/i;
    expect(description).not.toMatch(stale);
    expect(doc.querySelector('meta[name="keywords"]')?.getAttribute('content')).not.toMatch(stale);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Risk | Riksdagsmonitor');
    expect(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Risk | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    expect(page.name).toBe('Risk | Riksdagsmonitor');
    expect(page.description).toBe(english(LEDE));
    expect(JSON.stringify(graph)).not.toMatch(stale);
  });

  it('keeps none of the old cards or their texts, and main.ts loads the framework views (AC16.1.5)', () => {
    for (const id of OLD_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main .chart-card, main .dashboard-grid, main .alert-banner, main .data-attribution, main .controls')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.startsWith('dashboards.risk.'));
    expect(legacyKeys).toEqual([]);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/risk-dashboard\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/risk\.js'\)/);
  });

  it('has no chart outside a framework section', () => {
    for (const canvas of doc.querySelectorAll('canvas')) {
      expect(canvas.closest('[data-rm-dashboard], [data-rm-dashboard-view]'), canvas.id).not.toBeNull();
    }
    expect(doc.querySelectorAll('main svg:not([aria-hidden="true"])')).toHaveLength(0);
  });
});
