/**
 * @file tests/dashboard-views/pages.test.ts
 * @description The page entry modules of the four new views (U5): each one's
 * `init`, which the lazy loader runs, mounts its own view. The Attendance
 * page (US-0106 U4, AC3.1.4) also draws its two "More charts" sections: the
 * member lookup and the year-by-year chart. The Close votes page (US-0106
 * U5, AC4.1.4) also draws its "More charts" section, the close votes of each
 * session, and the Government alignment page (US-0106 U6, US5.1) the
 * alignment term by term. The Committee workload page (US-0106 U7, US6.1)
 * also draws documents received against reports delivered, by year.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mountDashboard = vi.fn(async (_view: { id: string }, _options?: unknown) => null);
vi.mock('../../src/browser/dashboard-framework/mount.js', () => ({ mountDashboard }));

const renderDashboard = vi.fn(async (_view: { id: string }, _container: HTMLElement, _options?: unknown) => null);
vi.mock('../../src/browser/dashboard-framework/render.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  renderDashboard,
}));

const renderMemberLookup = vi.fn(async (_container: HTMLElement, _options?: unknown) => undefined);
vi.mock('../../src/browser/dashboard-views/attendance-member.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  renderMemberLookup,
}));

beforeEach(() => {
  mountDashboard.mockClear();
  renderDashboard.mockClear();
  renderMemberLookup.mockClear();
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('the Committee workload page entry (US-0106 U7)', () => {
  const load = () => import('../../src/browser/dashboard-views/pages/committee-workload.js');
  const SECTION = '<section data-rm-dashboard-view="committee-workload-years"></section>';

  it('mounts the main view, and draws documents received against reports delivered by year in its own section', async () => {
    document.body.innerHTML = SECTION;
    const years = document.querySelector<HTMLElement>('[data-rm-dashboard-view="committee-workload-years"]')!;
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'committee-workload' });
    expect(renderDashboard).toHaveBeenCalledTimes(1);
    expect(renderDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'committee-workload-years' });
    expect(renderDashboard.mock.calls[0]?.[1]).toBe(years);
  });

  it('passes the lazy loader\'s Chart.js promise on to both charts, and skips a section the page does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chartReady = Promise.resolve();
    document.body.innerHTML = SECTION;
    const { init } = await load();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard.mock.calls[0]?.[2]).toMatchObject({ chartReady });
    document.body.replaceChildren();
    renderDashboard.mockClear();
    await init({ chartReady });
    expect(renderDashboard).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the Close votes page entry (US-0106 U5)', () => {
  const load = () => import('../../src/browser/dashboard-views/pages/close-votes.js');

  it('mounts the main view, and draws the close votes of each session in their own section', async () => {
    document.body.innerHTML = '<section data-rm-dashboard-view="close-votes-sessions"></section>';
    const sessions = document.querySelector<HTMLElement>('[data-rm-dashboard-view="close-votes-sessions"]')!;
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'close-votes' });
    expect(renderDashboard).toHaveBeenCalledTimes(1);
    expect(renderDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'close-votes-sessions' });
    expect(renderDashboard.mock.calls[0]?.[1]).toBe(sessions);
  });

  it('passes the lazy loader\'s Chart.js promise on to both charts, and skips a section the page does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chartReady = Promise.resolve();
    document.body.innerHTML = '<section data-rm-dashboard-view="close-votes-sessions"></section>';
    const { init } = await load();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard.mock.calls[0]?.[2]).toMatchObject({ chartReady });
    document.body.replaceChildren();
    renderDashboard.mockClear();
    await init({ chartReady });
    expect(renderDashboard).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the Government alignment page entry (US-0106 U6)', () => {
  const load = () => import('../../src/browser/dashboard-views/pages/government-alignment.js');
  const SECTION = '<section data-rm-dashboard-view="government-alignment-terms"></section>';

  it('mounts the main view, and draws the alignment term by term in its own section', async () => {
    document.body.innerHTML = SECTION;
    const terms = document.querySelector<HTMLElement>('[data-rm-dashboard-view="government-alignment-terms"]')!;
    const { init } = await load();
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'government-alignment' });
    expect(renderDashboard).toHaveBeenCalledTimes(1);
    expect(renderDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'government-alignment-terms' });
    expect(renderDashboard.mock.calls[0]?.[1]).toBe(terms);
  });

  it('passes the lazy loader\'s Chart.js promise on to both charts, and skips a section the page does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chartReady = Promise.resolve();
    document.body.innerHTML = SECTION;
    const { init } = await load();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard.mock.calls[0]?.[2]).toMatchObject({ chartReady });
    document.body.replaceChildren();
    renderDashboard.mockClear();
    await init({ chartReady });
    expect(renderDashboard).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the Attendance page entry (US-0106 U4)', () => {
  /** The page's two "More charts" sections. */
  function sections(): { member: HTMLElement; years: HTMLElement } {
    document.body.innerHTML = '<section data-rm-dashboard-view="attendance-member"></section>'
      + '<section data-rm-dashboard-view="attendance-years"></section>';
    return {
      member: document.querySelector<HTMLElement>('[data-rm-dashboard-view="attendance-member"]')!,
      years: document.querySelector<HTMLElement>('[data-rm-dashboard-view="attendance-years"]')!,
    };
  }

  it('mounts the main view, and draws the member lookup and the year-by-year chart in their own sections', async () => {
    const { member, years } = sections();
    const { init } = await import('../../src/browser/dashboard-views/pages/attendance.js');
    await init();
    expect(mountDashboard).toHaveBeenCalledTimes(1);
    expect(mountDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'attendance' });
    expect(renderDashboard).toHaveBeenCalledTimes(1);
    expect(renderDashboard.mock.calls[0]?.[0]).toMatchObject({ id: 'attendance-years' });
    expect(renderDashboard.mock.calls[0]?.[1]).toBe(years);
    expect(renderMemberLookup).toHaveBeenCalledTimes(1);
    expect(renderMemberLookup.mock.calls[0]?.[0]).toBe(member);
  });

  it('passes the lazy loader\'s Chart.js promise on to both charts, and skips a section the page does not have', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { init } = await import('../../src/browser/dashboard-views/pages/attendance.js');
    const chartReady = Promise.resolve();
    sections();
    await init({ chartReady });
    expect(mountDashboard.mock.calls[0]?.[1]).toEqual({ chartReady });
    expect(renderDashboard.mock.calls[0]?.[2]).toMatchObject({ chartReady });
    document.body.replaceChildren();
    renderDashboard.mockClear();
    renderMemberLookup.mockClear();
    await init({ chartReady });
    expect(renderDashboard).not.toHaveBeenCalled();
    expect(renderMemberLookup).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
