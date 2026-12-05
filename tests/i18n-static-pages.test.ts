/**
 * Tests for scripts/i18n-static-pages.ts — prepares the pages that are
 * translated in the browser: language head script and `?lang=` alternates.
 */
import { describe, expect, it } from 'vitest';

import {
  UI_PAGES,
  ensureLanguageHeadScript,
  prepareUiPage,
  replaceLanguageAlternates,
  replaceLegacyLanguageControls,
  rewriteRemovedLanguageLinks,
  tagBreadcrumbTitle,
} from '../scripts/i18n-static-pages.js';
import { LANGUAGE_HEAD_SCRIPT } from '../src/browser/i18n/head-script.js';

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Riksdagsmonitor</title>
<link rel="canonical" href="https://riksdagsmonitor.com/dashboards/parties.html">
<link rel="alternate" hreflang="sv" href="https://riksdagsmonitor.com/dashboards/parties_sv.html">
<link rel="alternate" href="https://riksdagsmonitor.com/dashboards/parties_de.html" hreflang="de">
<link rel="alternate" hreflang="x-default" href="https://riksdagsmonitor.com/dashboards/parties.html">
</head>
<body></body>
</html>`;

describe('UI_PAGES', () => {
  it('lists the home, politician, dashboard hub, nine dashboards, four new views (U5), news list, Learn and open data', () => {
    expect(UI_PAGES).toContain('index.html');
    expect(UI_PAGES).toContain('news/index.html');
    expect(UI_PAGES).toContain('dashboards/parties.html');
    expect(UI_PAGES).toContain('dashboards/government-alignment.html');
    expect(UI_PAGES).toContain('dashboards/close-votes.html');
    expect(UI_PAGES).toContain('dashboards/attendance.html');
    expect(UI_PAGES).toContain('dashboards/committee-workload.html');
    expect(UI_PAGES).toContain('learn/index.html');
    expect(UI_PAGES).toContain('open-data/index.html');
    expect(UI_PAGES).toHaveLength(19);
  });
});

describe('ensureLanguageHeadScript', () => {
  it('adds the script right after <meta charset>', () => {
    const out = ensureLanguageHeadScript(PAGE);
    expect(out).toContain(`<meta charset="UTF-8">\n<script data-rm-i18n-head>${LANGUAGE_HEAD_SCRIPT}</script>`);
  });

  it('is idempotent and refreshes an outdated copy', () => {
    const once = ensureLanguageHeadScript(PAGE);
    expect(ensureLanguageHeadScript(once)).toBe(once);
    const stale = once.replace(LANGUAGE_HEAD_SCRIPT, 'old()');
    expect(ensureLanguageHeadScript(stale)).toBe(once);
  });
});

describe('replaceLanguageAlternates', () => {
  it('replaces per-file alternates with ?lang= links for all 14 languages', () => {
    const out = replaceLanguageAlternates(PAGE, 'dashboards/parties.html');
    expect(out).not.toContain('parties_sv.html');
    expect(out).not.toContain('parties_de.html');
    expect(out).toContain('<link rel="alternate" hreflang="sv" href="https://riksdagsmonitor.com/dashboards/parties.html?lang=sv">');
    expect(out).toContain('<link rel="alternate" hreflang="nb" href="https://riksdagsmonitor.com/dashboards/parties.html?lang=no">');
    expect(out).toContain('<link rel="alternate" hreflang="en" href="https://riksdagsmonitor.com/dashboards/parties.html">');
    expect(out).toContain('<link rel="alternate" hreflang="x-default" href="https://riksdagsmonitor.com/dashboards/parties.html">');
    expect(out.match(/rel="alternate" hreflang=/g)).toHaveLength(15);
  });

  it('uses the directory URL for the news list', () => {
    const out = replaceLanguageAlternates(PAGE, 'news/index.html');
    expect(out).toContain('hreflang="de" href="https://riksdagsmonitor.com/news/?lang=de"');
  });

  it('is idempotent', () => {
    const once = prepareUiPage(PAGE, 'dashboards/parties.html');
    expect(prepareUiPage(once, 'dashboards/parties.html')).toBe(once);
  });
});

const CHROME = `<header><nav class="rm-site-nav"><a href="index.html">Home</a></nav>
        <details class="rm-lang-switcher">
          <summary aria-label="Switch language"><span class="rm-lang-current-label">English</span></summary>
          <div class="rm-lang-switcher-dropdown" role="menu">
          <a href="../dashboards/parties_sv.html" lang="sv" role="menuitem">Svenska</a>
          </div>
        </details>
</header>
<main>
    <nav class="language-switcher rm-lang-bar" role="navigation" aria-label="This page in other languages">
      <span class="lang-link active" lang="en">English</span>
      <a href="../dashboards/parties_de.html" class="lang-link" hreflang="de">Deutsch</a>
    </nav>
<a href="../dashboards/coalitions.html">Coalitions</a>
</main>
<footer><div class="language-grid">
        <a href="../dashboards/parties.html" lang="en" class="active">EN</a>
        <a href="../dashboards/parties_sv.html" lang="sv">SV</a>
        <a href="../dashboards/parties_no.html" lang="nb">NO</a>
</div></footer>`;

describe('replaceLegacyLanguageControls', () => {
  const out = replaceLegacyLanguageControls(CHROME, 'dashboards/parties.html');

  it('replaces the header dropdown with the picker slot', () => {
    expect(out).not.toContain('rm-lang-switcher');
    expect(out).toContain('<div class="rm-lang-picker" data-rm-language-slot>');
  });

  it('removes the horizontal language bar', () => {
    expect(out).not.toContain('rm-lang-bar');
    expect(out).not.toContain('parties_de.html');
  });

  it('points the footer language links at ?lang= on the same page', () => {
    expect(out).toContain('<a href="../dashboards/parties.html?lang=sv" lang="sv">SV</a>');
    expect(out).toContain('<a href="../dashboards/parties.html?lang=no" lang="nb">NO</a>');
    expect(out).not.toMatch(/parties_[a-z]{2}\.html/);
  });

  it('leaves other links alone and is idempotent', () => {
    expect(out).toContain('<a href="../dashboards/coalitions.html">Coalitions</a>');
    expect(replaceLegacyLanguageControls(out, 'dashboards/parties.html')).toBe(out);
  });

  it('is part of prepareUiPage', () => {
    expect(prepareUiPage(CHROME, 'dashboards/parties.html')).not.toContain('rm-lang-switcher');
  });
});

describe('rewriteRemovedLanguageLinks (content pages)', () => {
  const existing = new Set(['news/a-en.html', 'news/a-sv.html', 'index.html', 'news/index.html', 'sitemap_sv.html']);
  const exists = (rel: string): boolean => existing.has(rel);
  const page = `<head>
  <link rel="alternate" hreflang="sv" href="https://riksdagsmonitor.com/news/a-sv.html">
  <link rel="alternate" hreflang="de" href="https://riksdagsmonitor.com/news/a-de.html">
</head><body>
<a href="../index_sv.html">Hem</a> <a href="index_sv.html">Nyheter</a>
<a href="../dashboards/parties_de.html">Parteien</a> <a href="../sitemap_sv.html">Karta</a>
<nav class="lang-bar"><a href="a-sv.html" class="lang-link" hreflang="sv">Svenska</a>
    <a href="a-de.html" class="lang-link" hreflang="de" lang="de">🇩🇪 Deutsch</a>
</nav></body>`;
  const out = rewriteRemovedLanguageLinks(page, 'news/a-en.html', exists);

  it('points removed UI page copies at ?lang=', () => {
    expect(out).toContain('<a href="../index.html?lang=sv">Hem</a>');
    expect(out).toContain('<a href="index.html?lang=sv">Nyheter</a>');
    expect(out).toContain('<a href="../dashboards/parties.html?lang=de">Parteien</a>');
  });

  it('keeps links to files that exist', () => {
    expect(out).toContain('<a href="../sitemap_sv.html">Karta</a>');
    expect(out).toContain('<a href="a-sv.html" class="lang-link" hreflang="sv">Svenska</a>');
    expect(out).toContain('hreflang="sv" href="https://riksdagsmonitor.com/news/a-sv.html"');
  });

  it('drops links and alternates for deleted article translations', () => {
    expect(out).not.toContain('a-de.html');
    expect(out).not.toContain('Deutsch');
  });

  it('is idempotent', () => {
    expect(rewriteRemovedLanguageLinks(out, 'news/a-en.html', exists)).toBe(out);
  });
});

describe('tagBreadcrumbTitle', () => {
  const page = `<title data-i18n="home.page_title">Riksdagsmonitor | Platform</title>
<nav class="rm-breadcrumb"><ol><li><a href="index.html">Home</a></li>
<li aria-current="page">Riksdagsmonitor | Platform</li></ol></nav>`;

  it('gives the breadcrumb\'s current item the page title key', () => {
    expect(tagBreadcrumbTitle(page)).toContain('<li aria-current="page" data-i18n="home.page_title">Riksdagsmonitor | Platform</li>');
  });

  it('is idempotent and leaves pages without a title key alone', () => {
    const once = tagBreadcrumbTitle(page);
    expect(tagBreadcrumbTitle(once)).toBe(once);
    const plain = page.replace(' data-i18n="home.page_title"', '');
    expect(tagBreadcrumbTitle(plain)).toBe(plain);
  });
});
