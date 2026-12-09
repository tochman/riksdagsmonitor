/**
 * @file tests/design-foundation/frame-page-set.test.ts
 * @description Every page of the site carries the Direction A frame once
 * (US-0405 U2, FR2.5, US1.4, AC1.7.3 frame part): every HTML file under
 * `news/` and every static page has exactly one frame header, one frame
 * footer and one tagline.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

/** The folders of static pages (each walked for `.html`), besides the root pages. */
const STATIC_FOLDERS = ['account', 'dashboard', 'dashboards', 'learn', 'members', 'open-data', 'profiles', 'sign-in', 'subscribe'] as const;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.isFile() && entry.name.endsWith('.html') ? [full] : [];
  });
}

const rel = (abs: string): string => path.relative(ROOT, abs).split(path.sep).join('/');
const count = (html: string, needle: string): number => html.split(needle).length - 1;

const newsPages = walk(path.join(ROOT, 'news')).map(rel);
const rootPages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const staticPages = [...rootPages, ...STATIC_FOLDERS.flatMap((f) => walk(path.join(ROOT, f)).map(rel))];

/** Pages that do not have exactly one frame header, footer and tagline, with the counts found. */
function offFrame(pages: readonly string[]): string[] {
  return pages.flatMap((page) => {
    const html = readFileSync(path.join(ROOT, page), 'utf8');
    const counts = [
      count(html, 'data-rm-frame="header"'),
      count(html, 'data-rm-frame="footer"'),
      count(html, 'data-i18n="frame.tagline"'),
    ];
    return counts.every((n) => n === 1) ? [] : [`${page}: header ${counts[0]}, footer ${counts[1]}, tagline ${counts[2]}`];
  });
}

describe('the frame on every page (FR2.5)', () => {
  it('finds the news pages and the static pages', () => {
    expect(newsPages.length).toBeGreaterThanOrEqual(1047);
    expect(staticPages).toEqual(expect.arrayContaining(['index.html', 'sitemap.html', 'privacy_sv.html', 'dashboards/risk.html', 'learn/index.html']));
  });

  it('every news page has one frame header, one frame footer and one tagline', () => {
    expect(offFrame(newsPages)).toEqual([]);
  });

  it('every static page has one frame header, one frame footer and one tagline', () => {
    expect(offFrame(staticPages)).toEqual([]);
  });
});
