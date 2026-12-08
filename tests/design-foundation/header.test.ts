/**
 * @file tests/design-foundation/header.test.ts
 * @description The Direction A header built by `buildHeaderHtml`: in order,
 * the skip link (first focusable, to the page's main id), the name read left
 * to right, News, Dashboards and Learn, the language slot, the theme switch
 * with `aria-pressed`, and Subscribe (AC1.1.1, AC1.2.1, AC1.5.2); exactly the
 * current section marked `aria-current="page"` (AC1.1.2); and none of the old
 * header items.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { buildFrameHeader, buildHeaderHtml } from '../../scripts/render-lib/chrome/header.js';
import { parseFrameText } from '../../scripts/render-lib/chrome/frame-text.js';
import type { ChromeOptions } from '../../scripts/render-lib/chrome/types.js';

const opts = (overrides: Partial<ChromeOptions> = {}): ChromeOptions => ({
  lang: 'en',
  title: 'T',
  description: 'd',
  canonicalPath: 'news/2026-04-24-propositions-en.html',
  ...overrides,
});

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${html.replace(/^<body[^>]*>/, '')}</body></html>`, 'text/html');
}

const FOCUSABLE = 'a[href], button, select, input, [tabindex]:not([tabindex="-1"])';

describe('frame header', () => {
  it('has, in order: skip link, name, News, Dashboards, Learn, language slot, theme switch, Subscribe (AC1.1.1)', () => {
    const doc = parse(buildHeaderHtml(opts()));
    const order = Array.from(doc.querySelectorAll('[data-rm-frame-item]')).map((el) => el.getAttribute('data-rm-frame-item'));
    expect(order).toEqual(['skip', 'name', 'news', 'dashboards', 'learn', 'language', 'theme', 'account']);
    const header = doc.querySelector('header[data-rm-frame="header"]')!;
    expect(header.getAttribute('role')).toBe('banner');
    expect(header.querySelector('nav')?.getAttribute('aria-label')).toBe('Main menu');
    expect(header.querySelector('[data-rm-account-link]')?.textContent?.trim()).toBe('Subscribe');
  });

  it('makes the skip link the first focusable element, pointing at the main id (AC1.2.1)', () => {
    const doc = parse(buildHeaderHtml(opts()));
    const first = doc.querySelector(FOCUSABLE)!;
    expect(first.textContent?.trim()).toBe('Skip to content');
    expect(first.getAttribute('href')).toBe('#main');
    expect(doc.querySelector('main')?.id).toBe('main');
    const custom = parse(buildHeaderHtml(opts({ mainId: 'main-content' })));
    expect(custom.querySelector(FOCUSABLE)?.getAttribute('href')).toBe('#main-content');
    expect(custom.querySelector('main')?.id).toBe('main-content');
  });

  it('writes the name left to right inside right-to-left pages (AC1.5.2)', () => {
    const doc = parse(buildHeaderHtml(opts()));
    const name = doc.querySelector('[data-rm-frame-item="name"]')!;
    expect(name.querySelector('[dir="ltr"]')?.textContent).toBe('Riksdagsmonitor');
    expect(name.querySelector('.rm-ltr')).not.toBeNull();
  });

  it.each([
    ['news/index.html', 'news'],
    ['dashboards/risk.html', 'dashboards'],
    ['learn/index.html', 'learn'],
  ])('on %s marks only %s as the current section (AC1.1.2)', (canonicalPath, section) => {
    const doc = parse(buildHeaderHtml(opts({ canonicalPath })));
    const current = Array.from(doc.querySelectorAll('[aria-current="page"]'));
    expect(current.map((el) => el.getAttribute('data-rm-frame-item'))).toEqual([section]);
  });

  it('marks no section on the homepage', () => {
    const doc = parse(buildHeaderHtml(opts({ canonicalPath: 'index.html' })));
    expect(doc.querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('has a theme switch button with aria-pressed and translated labels, and Swedish texts on Swedish pages', () => {
    const doc = parse(buildHeaderHtml(opts()));
    const button = doc.querySelector('button[data-rm-theme-switch]')!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.textContent?.trim()).toBe('Dark theme');
    const sv = parse(buildHeaderHtml(opts({ lang: 'sv', canonicalPath: 'news/x-sv.html' })));
    expect(sv.querySelector('[data-rm-frame-item="news"]')?.textContent?.trim()).toBe('Nyheter');
    expect(sv.querySelector('[data-rm-frame-item="news"]')?.getAttribute('href')).toBe('../news/index.html?lang=sv');
    expect(sv.querySelector('[data-rm-account-link]')?.textContent?.trim()).toBe('Prenumerera');
  });

  it('fails loudly, naming each key, when a locale lacks frame texts', () => {
    expect(() => parseFrameText({ frame: { skipLink: 'Skip', menu: { news: '' } } }, 'xx')).toThrow(
      /Locale "xx" is missing frame texts: frame\.menuLabel, frame\.menu\.news, /,
    );
    expect(() => parseFrameText(null, 'yy')).toThrow(/frame\.skipLink/);
  });

  it('shows the tagline right under the site name, inside the name link, with its data-i18n key (US1.4)', () => {
    const doc = parse(buildHeaderHtml(opts()));
    const name = doc.querySelector('a[data-rm-frame-item="name"]')!;
    const tagline = name.querySelector('[data-i18n="frame.tagline"]');
    expect(tagline?.textContent).toBe("Sweden's parliament, explained. Open source.");
    expect(name.querySelector('.rm-ltr')?.nextElementSibling).toBe(tagline);
    expect(doc.querySelectorAll('[data-i18n="frame.tagline"]')).toHaveLength(1);
  });

  it('writes the tagline in the page language, Swedish on a Swedish page (AC1.4.1)', () => {
    const doc = parse(buildFrameHeader({ lang: 'sv', canonicalPath: 'news/x-sv.html' }));
    expect(doc.querySelector('[data-i18n="frame.tagline"]')?.textContent).toBe('Sveriges riksdag, förklarad. Öppen källkod.');
  });

  it('drops the old header items and the breadcrumb row', () => {
    const html = buildFrameHeader({ lang: 'en', canonicalPath: 'news/x-en.html' });
    for (const gone of ['rm-header-cta', 'politician-dashboard.html', 'political-intelligence', 'sitemap', 'docs/api', 'rm-breadcrumb', 'rm-site-subnav', '🧠']) {
      expect(html, gone).not.toContain(gone);
    }
    expect(html.match(/data-rm-language-slot/g)).toHaveLength(1);
  });
});
