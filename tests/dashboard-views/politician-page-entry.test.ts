/**
 * @file tests/dashboard-views/politician-page-entry.test.ts
 * @description The Politician page entry (US-0106 U12, US11.1, AC11.1.5): its
 * `init`, which the lazy loader runs, mounts the main view in the page's
 * `[data-rm-dashboard]` section, draws the two band charts in their own
 * `[data-rm-dashboard-view]` sections, passing the Chart.js promise on, and
 * draws the member lookup in its section.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mountDashboard = vi.fn(async (_view: { id: string }, _options?: unknown) => null);
const renderDashboard = vi.fn(async (_view: { id: string }, _container: HTMLElement, _options: { lang: string; chartReady?: Promise<unknown>; text: (key: string) => string }) => null);
const renderPoliticianLookup = vi.fn(async (_container: HTMLElement, _options: { lang: string; text: (key: string) => string }) => undefined);
vi.mock('../../src/browser/dashboard-framework/mount.js', () => ({ mountDashboard }));
vi.mock('../../src/browser/dashboard-framework/render.js', () => ({ renderDashboard }));
vi.mock('../../src/browser/dashboard-views/existing/politician-lookup.js', () => ({ renderPoliticianLookup }));
vi.mock('../../src/browser/i18n/index.js', () => ({ t: (key: string) => `t:${key}`, currentLanguage: () => 'sv' }));

const load = () => import('../../src/browser/dashboard-views/pages/politician.js');
const CHARTS = ['politician-documents', 'politician-experience'] as const;

function addSection(id: string): HTMLElement {
  const section = document.createElement('section');
  section.setAttribute('data-rm-dashboard-view', id);
  document.body.append(section);
  return section;
}

beforeEach(() => {
  mountDashboard.mockClear();
  renderDashboard.mockClear();
  renderPoliticianLookup.mockClear();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Politician page entry', () => {
  it('mounts the main view, draws the 2 band charts and the member lookup in their own sections', async () => {
    const documents = addSection('politician-documents');
    const lookup = addSection('politician-lookup');
    const experience = addSection('politician-experience');
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'politician' });
    expect(renderDashboard.mock.calls.map((call) => [call[0].id, call[1]])).toEqual([[CHARTS[0], documents], [CHARTS[1], experience]]);
    expect(renderPoliticianLookup).toHaveBeenCalledTimes(1);
    expect(renderPoliticianLookup.mock.calls[0]?.[0]).toBe(lookup);
    const options = renderPoliticianLookup.mock.calls[0]![1];
    expect(options.lang).toBe('sv');
    expect(options.text('dashboardFramework.download')).toBe('t:dashboardFramework.download');
  });

  it('passes the lazy loader’s Chart.js promise to every chart', async () => {
    ['politician-documents', 'politician-lookup', 'politician-experience'].forEach(addSection);
    const { init } = await load();
    const chartReady = Promise.resolve();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard).toHaveBeenCalledTimes(2);
    for (const call of renderDashboard.mock.calls) expect(call[2].chartReady).toBe(chartReady);
  });

  it('warns and draws nothing for a section the page does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    addSection('politician-experience');
    const { init } = await load();
    await init();
    expect(renderDashboard.mock.calls.map((call) => call[0].id)).toEqual(['politician-experience']);
    expect(renderPoliticianLookup).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('politician-documents'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('politician-lookup'));
    expect(mountDashboard).toHaveBeenCalledTimes(1);
  });
});
