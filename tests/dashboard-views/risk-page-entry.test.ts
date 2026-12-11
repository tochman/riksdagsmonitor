/**
 * @file tests/dashboard-views/risk-page-entry.test.ts
 * @description The Risk page entry (US-0106 U17, US16.1, AC16.1.5): its
 * `init`, which the lazy loader runs, mounts the main view in the page's
 * `[data-rm-dashboard]` section and draws each of the 2 "More charts" views
 * (warning kinds, risk levels) in its own `[data-rm-dashboard-view]`
 * section, passing the Chart.js promise on.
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

const load = () => import('../../src/browser/dashboard-views/pages/risk.js');
const MORE = ['risk-kinds', 'risk-levels'] as const;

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

describe('Risk page entry', () => {
  it('mounts the main view and draws the 2 "More charts" views in their own sections', async () => {
    const sections = MORE.map(addSection);
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'risk' });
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
    expect(renderDashboard).toHaveBeenCalledTimes(2);
    for (const call of renderDashboard.mock.calls) expect(call[2].chartReady).toBe(chartReady);
  });

  it('warns and draws nothing for a "More charts" view whose section is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    addSection('risk-levels');
    const { init } = await load();
    await init();
    expect(renderDashboard.mock.calls.map((call) => call[0].id)).toEqual(['risk-levels']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('risk-kinds'));
    expect(mountDashboard).toHaveBeenCalledTimes(1);
  });
});
