/**
 * @file tests/dashboard-views/parties-page-entry.test.ts
 * @description The Parties page entry (US-0106 U8, US7.1, AC7.1.3): its
 * `init`, which the lazy loader runs, mounts the main view in the page's
 * `[data-rm-dashboard]` section and draws each of the 3 "More charts" views
 * in its own `[data-rm-dashboard-view]` section, passing the Chart.js promise
 * on.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mountDashboard = vi.fn(async (_view: { id: string }, _options?: unknown) => null);
const renderDashboard = vi.fn(async (_view: { id: string }, _container: HTMLElement, _options: { lang: string; chartReady?: Promise<unknown>; text: (key: string) => string }) => null);
vi.mock('../../src/browser/dashboard-framework/mount.js', () => ({ mountDashboard }));
vi.mock('../../src/browser/dashboard-framework/render.js', () => ({ renderDashboard }));
vi.mock('../../src/browser/i18n/index.js', () => ({ t: (key: string) => `t:${key}`, currentLanguage: () => 'sv' }));

const load = () => import('../../src/browser/dashboard-views/pages/parties.js');
const MORE = ['parties-history', 'parties-presence', 'parties-gaining'] as const;

function addSection(id: string): HTMLElement {
  const section = document.createElement('section');
  section.setAttribute('data-rm-dashboard-view', id);
  document.body.append(section);
  return section;
}

beforeEach(() => {
  mountDashboard.mockClear();
  renderDashboard.mockClear();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Parties page entry', () => {
  it('mounts the main view and draws the 3 "More charts" views in their own sections', async () => {
    const sections = MORE.map(addSection);
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'parties' });
    expect(renderDashboard.mock.calls.map((call) => [call[0].id, call[1]])).toEqual(MORE.map((id, i) => [id, sections[i]]));
    const options = renderDashboard.mock.calls[0]![2];
    expect(options.lang).toBe('sv');
    expect(options.text('dashboardFramework.download')).toBe('t:dashboardFramework.download');
  });

  it('passes the lazy loader’s Chart.js promise to every view', async () => {
    MORE.forEach(addSection);
    const { init } = await load();
    const chartReady = Promise.resolve();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard).toHaveBeenCalledTimes(3);
    for (const call of renderDashboard.mock.calls) expect(call[2].chartReady).toBe(chartReady);
  });

  it('warns and draws nothing for a "More charts" view whose section is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    addSection('parties-history');
    addSection('parties-gaining');
    const { init } = await load();
    await init();
    expect(renderDashboard.mock.calls.map((call) => call[0].id)).toEqual(['parties-history', 'parties-gaining']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('parties-presence'));
    expect(mountDashboard).toHaveBeenCalledTimes(1);
  });
});
