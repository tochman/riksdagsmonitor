/**
 * @file tests/design-foundation/current-section.test.ts
 * @description Page path to main-menu section (AC1.1.2): news, dashboard and
 * learn pages map to their section, every other page to none.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { FRAME_MENU, sectionForPath } from '../../src/browser/frame/current-section.js';

describe('sectionForPath', () => {
  it.each([
    'news/index.html',
    '/news/index.html?lang=de',
    'news/2026-04-23/propositions-en.html',
    '/news/',
  ])('maps the news page %s to news', (path) => {
    expect(sectionForPath(path)).toBe('news');
  });

  it.each([
    'dashboard/index.html',
    '/dashboards/risk.html',
    'dashboards/coalitions.html#top',
    '/politician-dashboard.html?lang=ar',
  ])('maps the dashboard page %s to dashboards', (path) => {
    expect(sectionForPath(path)).toBe('dashboards');
  });

  it.each(['learn/index.html', '/learn/', '/learn/how-a-bill-becomes-law.html'])('maps the learn page %s to learn', (path) => {
    expect(sectionForPath(path)).toBe('learn');
  });

  it('maps the members area to members', () => {
    expect(sectionForPath('/members/index.html')).toBe('members');
  });

  it.each(['', '/', 'index.html', '/index.html?lang=sv', 'sitemap.html', 'political-intelligence_sv.html', 'newsletter.html', 'learner/x.html'])(
    'maps %s to no section',
    (path) => {
      expect(sectionForPath(path)).toBeNull();
    },
  );

  it('lists the public menu in order: News, Dashboards, Learn', () => {
    expect(FRAME_MENU.map((item) => item.section)).toEqual(['news', 'dashboards', 'learn']);
    expect(FRAME_MENU.map((item) => item.key)).toEqual(['frame.menu.news', 'frame.menu.dashboards', 'frame.menu.learn']);
    expect(FRAME_MENU.map((item) => item.path)).toEqual(['news/index.html', 'dashboard/index.html', 'learn/index.html']);
  });
});
