/**
 * @file tests/dashboard-views/pre-election-page-entry.test.ts
 * @description The Pre-election page entry (US-0106 U14, US13.1, AC13.1.4):
 * its `init`, which the lazy loader runs, mounts the main view in the page's
 * `[data-rm-dashboard]` section and draws the "More charts" view in its own
 * `[data-rm-dashboard-view]` section, passing the Chart.js promise on.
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

const load = () => import('../../src/browser/dashboard-views/pages/pre-election.js');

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

describe('Pre-election page entry', () => {
  it('mounts the main view and draws the "More charts" view in its own section, passing Chart.js on', async () => {
    const quarters = addSection('pre-election-quarters');
    const { init } = await load();
    const chartReady = Promise.resolve();
    await init({ chartReady });
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'pre-election' });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard.mock.calls.map((call) => [call[0].id, call[1]])).toEqual([['pre-election-quarters', quarters]]);
    const options = renderDashboard.mock.calls[0]![2];
    expect(options.lang).toBe('sv');
    expect(options.chartReady).toBe(chartReady);
    expect(options.text('dashboardFramework.download')).toBe('t:dashboardFramework.download');
  });

  it('warns and draws nothing for the "More charts" view when its section is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { init } = await load();
    await init();
    expect(renderDashboard).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('pre-election-quarters'));
    expect(mountDashboard).toHaveBeenCalledTimes(1);
  });
});
