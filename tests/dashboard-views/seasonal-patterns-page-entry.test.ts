/**
 * @file tests/dashboard-views/seasonal-patterns-page-entry.test.ts
 * @description The Seasonal patterns page entry (US-0106 U15, US14.1,
 * AC14.1.3): its `init`, which the lazy loader runs, mounts the main view in
 * the page's `[data-rm-dashboard]` section, passing the Chart.js promise on.
 * The page has no "More charts", so nothing else is drawn.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mountDashboard = vi.fn(async (_view: { id: string }, _options?: unknown) => null);
const renderDashboard = vi.fn(async () => null);
vi.mock('../../src/browser/dashboard-framework/mount.js', () => ({ mountDashboard }));
vi.mock('../../src/browser/dashboard-framework/render.js', () => ({ renderDashboard }));
vi.mock('../../src/browser/i18n/index.js', () => ({ t: (key: string) => `t:${key}`, currentLanguage: () => 'sv' }));

beforeEach(() => {
  mountDashboard.mockClear();
  renderDashboard.mockClear();
});

describe('Seasonal patterns page entry', () => {
  it('mounts the main view only, passing Chart.js on', async () => {
    const { init } = await import('../../src/browser/dashboard-views/pages/seasonal-patterns.js');
    const chartReady = Promise.resolve();
    await init({ chartReady });
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'seasonal-patterns', slug: 'seasonal-patterns' });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard).not.toHaveBeenCalled();
  });
});
