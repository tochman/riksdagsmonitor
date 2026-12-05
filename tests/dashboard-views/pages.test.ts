/**
 * @file tests/dashboard-views/pages.test.ts
 * @description The page entry modules of the four new views (U5): each one's
 * `init`, which the lazy loader runs, mounts its own view.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mountDashboard = vi.fn(async (_view: { id: string }) => null);
vi.mock('../../src/browser/dashboard-framework/mount.js', () => ({ mountDashboard }));

beforeEach(() => {
  mountDashboard.mockClear();
});

describe('new view page entries', () => {
  it.each([
    ['government-alignment', () => import('../../src/browser/dashboard-views/pages/government-alignment.js')],
    ['close-votes', () => import('../../src/browser/dashboard-views/pages/close-votes.js')],
    ['attendance', () => import('../../src/browser/dashboard-views/pages/attendance.js')],
    ['committee-workload', () => import('../../src/browser/dashboard-views/pages/committee-workload.js')],
  ])('%s mounts its view', async (id, load) => {
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id });
  });
});
