/**
 * @file tests/dashboard-framework/mount.test.ts
 * @description Mounting a view on its page (U5): the framework section is the
 * page's `[data-rm-dashboard]` element, the interface language comes from the
 * page, and a page without the element is left alone with a warning.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountDashboard, mountWithCharts } from '../../src/browser/dashboard-framework/mount.js';
import type { DashboardView, LoadedTables } from '../../src/browser/dashboard-framework/types.js';
import { echoText } from './helpers.js';

const view: DashboardView<LoadedTables> = {
  id: 'mount-view',
  sources: { rows: { path: '/cia-data/rows.csv' } },
  periods: () => [{ id: 'all', label: 'All' }],
  build: () => ({
    finding: 'A finding',
    figures: [],
    chart: { type: 'bar', labels: ['A'], series: [{ label: 'N', data: [1] }], unit: 'count', labelHeading: 'Name' },
    explainer: 'Based on one row',
  }),
};

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-rm-lang');
  vi.restoreAllMocks();
});

describe('mountDashboard', () => {
  it('renders the view into the page\'s dashboard section, in the page language', async () => {
    document.documentElement.setAttribute('data-rm-lang', 'sv');
    const section = document.createElement('section');
    section.setAttribute('data-rm-dashboard', 'mount-view');
    document.body.append(section);
    const handle = await mountDashboard(view, {
      text: echoText,
      load: async () => ({ ok: true, tables: { rows: [] } }),
    });
    expect(handle?.ok).toBe(true);
    expect(section.querySelector('h1')?.textContent).toBe('A finding');
    expect(section.classList.contains('rm-dashboard')).toBe(true);
  });

  it('starts the framework section before the page\'s other charts and waits for both', async () => {
    const section = document.createElement('section');
    section.setAttribute('data-rm-dashboard', 'mount-view');
    document.body.append(section);
    const order: string[] = [];
    const secondary = vi.fn(async () => {
      order.push(section.querySelector('h1') ? 'charts after heading' : 'charts first');
    });
    await mountWithCharts(view, secondary, { text: echoText, load: async () => ({ ok: true, tables: { rows: [] } }) });
    expect(secondary).toHaveBeenCalledOnce();
    expect(order).toEqual(['charts after heading']);
    expect(section.querySelector('h1')?.textContent).toBe('A finding');
  });

  it('still draws the framework section when the other charts fail, and passes the failure on', async () => {
    const section = document.createElement('section');
    section.setAttribute('data-rm-dashboard', 'mount-view');
    document.body.append(section);
    await expect(mountWithCharts(view, async () => { throw new Error('chart broke'); },
      { text: echoText, load: async () => ({ ok: true, tables: { rows: [] } }) })).rejects.toThrow('chart broke');
    expect(section.querySelector('h1')?.textContent).toBe('A finding');
  });

  it('leaves a page without a dashboard section alone and says so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await mountDashboard(view, { text: echoText })).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('mount-view'));
  });
});
