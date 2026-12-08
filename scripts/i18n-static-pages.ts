#!/usr/bin/env npx tsx
/**
 * @module Infrastructure/I18nStaticPages
 * @description Prepare the pages that are translated in the browser
 * (src/browser/i18n): each exists once, in English, and gets
 *  - the inline language head script, so `<html lang>` is right before
 *    stylesheets and dashboards run;
 *  - `hreflang` alternates pointing at `?lang=xx` for all 14 languages.
 *
 * It also fixes links on content pages (articles, sitemap, political
 * intelligence) that still point at removed language copies.
 *
 * Runs in `prebuild` after the chrome normaliser. Idempotent.
 *
 * Usage: npx tsx scripts/i18n-static-pages.ts
 *
 * @license Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LANGUAGE_HEAD_SCRIPT } from '../src/browser/i18n/head-script.js';
import { LANGUAGE_INFO, SUPPORTED_LANGUAGES } from '../src/browser/i18n/languages.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = 'https://riksdagsmonitor.com';

const DASHBOARD_SLUGS = [
  'anomaly-detection', 'coalitions', 'committees', 'election-cycle', 'ministers',
  'parties', 'pre-election', 'risk', 'seasonal-patterns',
  // The four views on the shared dashboard framework (U5).
  'government-alignment', 'close-votes', 'attendance', 'committee-workload',
] as const;

/** Pages translated in the browser, relative to the repository root. */
export const UI_PAGES: readonly string[] = [
  'index.html',
  'politician-dashboard.html',
  'dashboard/index.html',
  ...DASHBOARD_SLUGS.map((slug) => `dashboards/${slug}.html`),
  'news/index.html',
  'learn/index.html',
  'open-data/index.html',
];

const HEAD_SCRIPT_RE = /<script data-rm-i18n-head>[\s\S]*?<\/script>/;
const ALTERNATE_LINK_RE = /[ \t]*<link\b(?=[^>]*\brel="alternate")(?=[^>]*\bhreflang="[^"]*")[^>]*>[ \t]*\r?\n?/gi;

/** Insert (or refresh) the language head script right after `<meta charset>`. */
export function ensureLanguageHeadScript(html: string): string {
  const tag = `<script data-rm-i18n-head>${LANGUAGE_HEAD_SCRIPT}</script>`;
  if (HEAD_SCRIPT_RE.test(html)) return html.replace(HEAD_SCRIPT_RE, () => tag);
  const charset = html.match(/<meta charset="[^"]*"\s*\/?>/i);
  if (charset?.index !== undefined) {
    const at = charset.index + charset[0].length;
    return `${html.slice(0, at)}\n${tag}${html.slice(at)}`;
  }
  return html.replace(/<head>/i, (m) => `${m}\n${tag}`);
}

function pageUrl(pagePath: string): string {
  return `${BASE_URL}/${pagePath.replace(/(^|\/)index\.html$/, '$1')}`;
}

/** Replace every hreflang alternate with `?lang=` links for all languages plus x-default. */
export function replaceLanguageAlternates(html: string, pagePath: string): string {
  const url = pagePath === 'news/index.html' ? pageUrl(pagePath) : `${BASE_URL}/${pagePath}`;
  const links = [
    ...SUPPORTED_LANGUAGES.map((lang) =>
      `<link rel="alternate" hreflang="${LANGUAGE_INFO[lang].hreflang}" href="${lang === 'en' ? url : `${url}?lang=${lang}`}">`),
    `<link rel="alternate" hreflang="x-default" href="${url}">`,
  ].join('\n');
  const stripped = html.replace(ALTERNATE_LINK_RE, '');
  const canonical = stripped.match(/<link rel="canonical"[^>]*>/i);
  if (canonical?.index !== undefined) {
    const at = canonical.index + canonical[0].length;
    return `${stripped.slice(0, at)}\n${links}${stripped.slice(at)}`;
  }
  return stripped.replace(/<\/head>/i, (m) => `${links}\n${m}`);
}

const LEGACY_SWITCHER_RE = /<details class="rm-lang-switcher">[\s\S]*?<\/details>/g;
const LEGACY_BAR_RE = /[ \t]*<nav class="language-switcher rm-lang-bar"[\s\S]*?<\/nav>[ \t]*\r?\n?/g;
const LANGUAGE_PICKER_SLOT = '<div class="rm-lang-picker" data-rm-language-slot></div>';
const LEGACY_SUFFIXES = SUPPORTED_LANGUAGES.filter((lang) => lang !== 'en').join('|');

/**
 * Remove the per-file language controls the page was built with: the header
 * dropdown becomes the picker slot (src/browser/i18n/switcher.ts), the
 * horizontal language bar goes, and links to the deleted `page_xx.html`
 * copies point at `page.html?lang=xx` instead.
 */
export function replaceLegacyLanguageControls(html: string, pagePath: string): string {
  const base = path.posix.basename(pagePath, '.html');
  const fileLink = new RegExp(`href="([^"]*?\\b${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})_(${LEGACY_SUFFIXES})\\.html"`, 'g');
  return html
    .replace(LEGACY_SWITCHER_RE, LANGUAGE_PICKER_SLOT)
    .replace(LEGACY_BAR_RE, '')
    .replace(fileLink, (_m, stem: string, lang: string) => `href="${stem}.html?lang=${lang}"`);
}

/** The breadcrumb's last item repeats the page title: give it the title's translation key. */
export function tagBreadcrumbTitle(html: string): string {
  const key = html.match(/<title data-i18n="([^"]+)">/)?.[1];
  if (!key) return html;
  return html.replace(/<li aria-current="page">/g, `<li aria-current="page" data-i18n="${key}">`);
}

export function prepareUiPage(html: string, pagePath: string): string {
  const cleaned = tagBreadcrumbTitle(replaceLegacyLanguageControls(html, pagePath));
  return replaceLanguageAlternates(ensureLanguageHeadScript(cleaned), pagePath);
}

/** UI pages whose per-language copies were removed (relative to the root, without `.html`). */
const UI_PAGE_STEMS = new Set(UI_PAGES.filter((p) => p !== 'news/index.html').map((p) => p.replace(/\.html$/, '')).concat('news/index'));

/** Resolve an href found on `pagePath` to a repository-relative path, or null for other sites. */
function resolveHref(href: string, pagePath: string): string | null {
  let target = href.split(/[?#]/)[0] ?? '';
  if (/^https?:/i.test(target)) {
    if (!target.startsWith(`${BASE_URL}/`)) return null;
    target = `/${target.slice(BASE_URL.length + 1)}`;
  }
  if (!target || /^(mailto:|javascript:|data:)/i.test(target)) return null;
  return target.startsWith('/')
    ? path.posix.normalize(target.slice(1))
    : path.posix.normalize(path.posix.join(path.posix.dirname(pagePath), target));
}

/**
 * Content pages (articles, sitemap, political intelligence) keep their own
 * language but may still link to files that were removed: a link to a UI
 * page copy (`index_sv.html`) becomes `index.html?lang=sv`; a link or
 * alternate pointing at a deleted article translation is dropped.
 *
 * @param exists  whether a repository-relative file exists
 */
export function rewriteRemovedLanguageLinks(html: string, pagePath: string, exists: (rel: string) => boolean): string {
  const langCopy = new RegExp(`^(.*)_(${LEGACY_SUFFIXES})\\.html$`);
  const isDeletedTranslation = (href: string): boolean => {
    const rel = resolveHref(href, pagePath);
    return rel !== null && /-[a-z]{2}\.html$/.test(rel) && !exists(rel);
  };
  return html
    // hreflang alternates for deleted translations
    .replace(ALTERNATE_LINK_RE, (tag) => {
      const href = tag.match(/\bhref="([^"]*)"/)?.[1];
      return href && isDeletedTranslation(href) ? '' : tag;
    })
    // whole anchors that point at deleted translations (language bars)
    .replace(/[ \t]*<a\b[^>]*\bhref="([^"]*)"[^>]*>[\s\S]*?<\/a>[ \t]*\r?\n?/g, (anchor, href: string) =>
      isDeletedTranslation(href) ? '' : anchor)
    // removed copies of browser-translated pages
    .replace(/\bhref="([^"]*)"/g, (attr, href: string) => {
      const rel = resolveHref(href, pagePath);
      if (rel === null || exists(rel)) return attr;
      const m = rel.match(langCopy);
      if (!m || !UI_PAGE_STEMS.has(m[1]!)) return attr;
      return `href="${href.replace(/_([a-z]{2})\.html(?=$|[?#])/, (_x, lang: string) => `.html?lang=${lang}`)}"`;
    });
}

/** Content pages: articles, lessons, sitemap, political intelligence and privacy in English and Swedish. */
function contentPages(): string[] {
  const news = fs.readdirSync(path.join(ROOT, 'news'))
    .filter((f) => f.endsWith('.html') && f !== 'index.html')
    .map((f) => `news/${f}`);
  const learnDir = path.join(ROOT, 'learn');
  const lessons = fs.existsSync(learnDir)
    ? fs.readdirSync(learnDir).filter((f) => /-(en|sv)\.html$/.test(f)).map((f) => `learn/${f}`)
    : [];
  return [
    ...news, ...lessons,
    'sitemap.html', 'sitemap_sv.html', 'political-intelligence.html', 'political-intelligence_sv.html',
    'privacy.html', 'privacy_sv.html',
  ].filter((p) => fs.existsSync(path.join(ROOT, p)));
}

function main(): void {
  let changed = 0;
  for (const page of UI_PAGES) {
    const file = path.join(ROOT, page);
    if (!fs.existsSync(file)) {
      console.error(`i18n-static-pages: missing ${page}`);
      process.exitCode = 1;
      continue;
    }
    const before = fs.readFileSync(file, 'utf8');
    const after = prepareUiPage(before, page);
    if (after !== before) {
      fs.writeFileSync(file, after);
      changed++;
    }
  }
  console.log(`Prepared ${UI_PAGES.length} browser-translated pages (${changed} changed).`);

  const exists = (rel: string): boolean => fs.existsSync(path.join(ROOT, rel));
  let rewritten = 0;
  const pages = contentPages();
  for (const page of pages) {
    const file = path.join(ROOT, page);
    const before = fs.readFileSync(file, 'utf8');
    const after = rewriteRemovedLanguageLinks(before, page, exists);
    if (after !== before) {
      fs.writeFileSync(file, after);
      rewritten++;
    }
  }
  console.log(`Fixed links to removed language pages in ${rewritten} of ${pages.length} content pages.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
