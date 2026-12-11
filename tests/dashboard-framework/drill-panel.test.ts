/**
 * @file tests/dashboard-framework/drill-panel.test.ts
 * @description The drill-down panel (US-0106 U1; US1.2; FR1.5, FR6.5;
 * accessibility checks A5, A9, A10, A11, A18). On a view with a drill-down,
 * every bar is a button that says whether it is picked and which panel it
 * controls. Picking a bar opens one panel under the chart and moves focus to
 * its heading; picking it again closes it, another bar replaces it, and Close
 * or Escape return focus to the bar. The panel has its own loading, failed
 * and empty states; Try again reloads only the panel. An item is a link only
 * when it has a destination.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { DrillBar, DrillItems, LoadResult } from '../../src/browser/dashboard-framework/types.js';
import { deferred, partsOptions, partsView, PARTS_TABLES, type Deferred } from './parts-fixture.js';

let container: HTMLElement;
let calls: { bar: DrillBar; reply: Deferred<DrillItems> }[];
const drillLoad = vi.fn((bar: DrillBar): Promise<DrillItems> => {
  const reply = deferred<DrillItems>();
  calls.push({ bar, reply });
  return reply.promise;
});

const bars = (): HTMLButtonElement[] => [...container.querySelectorAll<HTMLButtonElement>('button[data-testid="dashboard-bar"]')];
const panel = (): HTMLElement => container.querySelector<HTMLElement>('[data-rm-part="drill"]')!;
const panelHeading = (): HTMLElement => panel().querySelector<HTMLElement>('h3')!;
const READY: DrillItems = {
  more: '2 members this term.',
  items: [
    { name: 'Member 4 (A)', detail: '6 votes against the party', href: '/profiles/members/0123' },
    { name: 'Member 6 (A)', detail: '1 vote against the party · left the Riksdag' },
  ],
};

async function render(): Promise<void> {
  await renderDashboard(partsView({}, drillLoad), container, partsOptions());
}

beforeEach(() => {
  calls = [];
  drillLoad.mockClear();
  vi.stubGlobal('Chart', undefined);
  container = document.createElement('section');
  document.body.append(container);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('drill-down panel', () => {
  it('makes each bar a button that says it is not picked and names the panel it controls', async () => {
    await render();
    expect(bars()).toHaveLength(2);
    for (const bar of bars()) {
      expect(bar.getAttribute('type')).toBe('button');
      expect(bar.getAttribute('aria-pressed')).toBe('false');
      expect(bar.getAttribute('aria-controls')).toBe(panel().id);
    }
    // The name is the bar's visible text (label, value, comparison), so it
    // matches what a speech-input user sees (axe label-content-name-mismatch);
    // the pick hint describes what the button does.
    expect(bars()[0]!.hasAttribute('aria-label')).toBe(false);
    expect(bars()[0]!.textContent).toBe('Party A120dashboardFramework.comparison.value series=2021 value=90');
    const hint = document.getElementById(bars()[0]!.getAttribute('aria-describedby')!);
    expect(hint?.textContent).toBe('dashboardFramework.drill.pick what=the members');
    expect(panel().hidden).toBe(true);
  });

  it('opens the panel under the chart for the picked bar, says the bar is picked and moves focus to the panel heading', async () => {
    await render();
    bars()[0]!.click();
    expect(panel().hidden).toBe(false);
    expect(bars()[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(panelHeading().textContent).toBe('dashboardFramework.drill.heading bar=Party A title=the members behind this figure');
    expect(panelHeading().getAttribute('tabindex')).toBe('-1');
    expect(panel().getAttribute('aria-labelledby')).toBe(panelHeading().id);
    expect(document.activeElement).toBe(panelHeading());
    const chart = container.querySelector('[data-rm-part="chart"]')!;
    expect(chart.compareDocumentPosition(panel()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(drillLoad).toHaveBeenCalledWith({ index: 0, label: 'Party A' });
  });

  it('closes when the same bar is picked again, and shows another bar in the same panel', async () => {
    await render();
    bars()[0]!.click();
    bars()[0]!.click();
    expect(panel().hidden).toBe(true);
    expect(bars()[0]!.getAttribute('aria-pressed')).toBe('false');
    bars()[0]!.click();
    bars()[1]!.click();
    expect(container.querySelectorAll('[data-rm-part="drill"]')).toHaveLength(1);
    expect(panelHeading().textContent).toContain('bar=Party B');
    expect(bars().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });

  it('returns focus to the bar on Close and on Escape', async () => {
    await render();
    bars()[1]!.click();
    panel().querySelector<HTMLButtonElement>('button[data-testid="dashboard-drill-close"]')!.click();
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(bars()[1]);
    expect(bars()[1]!.getAttribute('aria-pressed')).toBe('false');
    bars()[0]!.click();
    panelHeading().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(bars()[0]);
  });

  it('marks the panel busy with a status line while the items load', async () => {
    await render();
    bars()[0]!.click();
    expect(panel().getAttribute('aria-busy')).toBe('true');
    expect(panel().querySelector('[role="status"]')?.textContent).toBe('dashboardFramework.drill.loading what=the members');
    calls[0]!.reply.resolve(READY);
    await vi.waitFor(() => expect(panel().getAttribute('aria-busy')).toBe('false'));
    expect(panel().querySelector('[role="status"]')).toBeNull();
  });

  it('says so in an alert when the items fail, and Try again reloads only the panel while the chart stays', async () => {
    const load = vi.fn(async (): Promise<LoadResult> => ({ ok: true, tables: PARTS_TABLES }));
    await renderDashboard(partsView({}, drillLoad), container, partsOptions({ load }));
    bars()[0]!.click();
    calls[0]!.reply.reject(new Error('404'));
    await vi.waitFor(() => expect(panel().querySelector('[role="alert"]')).not.toBeNull());
    const alert = panel().querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('dashboardFramework.drill.failedTitle');
    expect(alert.textContent).toContain('dashboardFramework.drill.failedBody');
    expect(alert.querySelector('a[href="/open-data/"]')).not.toBeNull();
    alert.querySelector<HTMLButtonElement>('button[data-testid="dashboard-drill-retry"]')!.click();
    expect(drillLoad).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledTimes(1);
    expect(bars()).toHaveLength(2);
    calls[1]!.reply.resolve(READY);
    await vi.waitFor(() => expect(panel().querySelectorAll('li')).toHaveLength(2));
    expect(panel().querySelector('[role="alert"]')).toBeNull();
  });

  it('says there is nothing behind the value, and why, when the bar has no items', async () => {
    await render();
    bars()[1]!.click();
    calls[0]!.reply.resolve({ items: [], why: 'No member of Party B voted against the party line.' });
    await vi.waitFor(() => expect(panel().textContent).toContain('dashboardFramework.drill.emptyTitle'));
    expect(panel().textContent).toContain('No member of Party B voted against the party line.');
    expect(panel().querySelector('ul')).toBeNull();
  });

  it('makes an item a link only when it has a destination, with the count line and the full-list link', async () => {
    const withLink = partsView({}, drillLoad);
    const linked = { ...withLink, build: (...args: Parameters<typeof withLink.build>) => {
      const result = withLink.build(...args);
      return result.empty ? result : { ...result, drill: { ...result.drill!, link: { text: 'Open the full list', href: '/politician-dashboard.html' } } };
    } };
    await renderDashboard(linked, container, partsOptions());
    bars()[0]!.click();
    calls[0]!.reply.resolve(READY);
    await vi.waitFor(() => expect(panel().querySelectorAll('li')).toHaveLength(2));
    const [first, second] = [...panel().querySelectorAll('li')];
    expect(first!.querySelector('a')?.getAttribute('href')).toBe('/profiles/members/0123');
    expect(first!.textContent).toContain('6 votes against the party');
    expect(second!.querySelector('a')).toBeNull();
    expect(second!.textContent).toContain('Member 6 (A)');
    expect(panel().textContent).toContain('2 members this term.');
    expect(panel().querySelector('a[href="/politician-dashboard.html"]')?.textContent).toBe('Open the full list');
  });
});
