/**
 * @module Infrastructure/RenderLib/Chrome/Header
 * @category Intelligence Operations / Supporting Infrastructure
 * @name HTML site header builder (nav, language switcher, CTAs, breadcrumb)
 *
 * @description
 * Pure, stateless string builder for the `<body>…<header>…</header>` block
 * including skip-link, site navigation, a slot for the browser language
 * picker (filled by src/browser/i18n), CTA buttons, breadcrumb row and
 * hero banner.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { LANGUAGE_META, escapeHtml } from '../../sitemap-html/index.js';
import { GITHUB_BLOB } from '../constants.js';
import { chromeStrings } from '../chrome-i18n.js';
import type { BreadcrumbItem, ChromeOptions } from './types.js';
import { depth } from './helpers.js';

const RESPONSIVE_BANNER_WIDTHS = [480, 768, 1024, 1536] as const;
const RESPONSIVE_LOGO_WIDTHS = [48, 96, 180] as const;

function imageVariantPath(prefix: string, imagePath: string, width: number, format: 'avif' | 'webp'): string {
  return `${prefix}${imagePath.replace(/\.webp$/u, `-${width}w.${format}`)}`;
}

function responsiveSrcset(prefix: string, imagePath: string, widths: readonly number[], format: 'avif' | 'webp'): string {
  return widths.map((width) => `${imageVariantPath(prefix, imagePath, width, format)} ${width}w`).join(', ');
}

function renderResponsiveLogo(prefix: string): string {
  const logoPath = 'images/riksdagsmonitor-logo.webp';
  return `<img class="rm-logo-img" data-rm-logo-img="true" src="${prefix}${logoPath}" srcset="${responsiveSrcset(prefix, logoPath, RESPONSIVE_LOGO_WIDTHS, 'webp')}" sizes="48px" alt="" width="48" height="48" loading="eager" decoding="async">`;
}

function renderHeroBanner(prefix: string, imagePath: string): string {
  if (!/^images\/riksdagsmonitor(?:news)?-banner\.webp$/u.test(imagePath)) {
    return `<img src="${prefix}${imagePath}" alt="" class="hero-banner-bg" width="1536" height="1024" loading="eager" decoding="async">`;
  }

  return `<picture class="hero-banner-picture">
        <source type="image/avif" srcset="${responsiveSrcset(prefix, imagePath, RESPONSIVE_BANNER_WIDTHS, 'avif')}" sizes="100vw">
        <source type="image/webp" srcset="${responsiveSrcset(prefix, imagePath, RESPONSIVE_BANNER_WIDTHS, 'webp')}" sizes="100vw">
        <img src="${prefix}${imagePath}" alt="" class="hero-banner-bg" width="1536" height="1024" loading="eager" decoding="async" fetchpriority="high">
      </picture>`;
}

/**
 * Build the complete `<body>…<header>…</header>` + hero
 * + breadcrumb + `<main>` opening tag.
 */
export function buildHeaderHtml(opts: ChromeOptions): string {
  const meta = LANGUAGE_META[opts.lang];
  const t = meta.translations;
  const cs = chromeStrings(opts.lang);
  const prefix = depth(opts.canonicalPath);
  // Home, news, dashboards and politicians are one page each, translated in
  // the browser; `?lang=` carries a Swedish reader's language there.
  // Sitemap and political-intelligence keep static English/Swedish pages.
  const langQuery = opts.lang === 'en' ? '' : `?lang=${opts.lang}`;
  const indexFile = `index.html${langQuery}`;
  const sitemapFile = opts.lang === 'en' ? 'sitemap.html' : `sitemap_${opts.lang}.html`;
  const piFile = opts.lang === 'en' ? 'political-intelligence.html' : `political-intelligence_${opts.lang}.html`;
  const politiciansFile = `politician-dashboard.html${langQuery}`;
  const newsFile = `news/index.html${langQuery}`;
  const dashboardFile = `dashboard/index.html${langQuery}`;
  const apiDocsHref = 'https://riksdagsmonitor.com/docs/api/index.html';

  const tagline = cs.headerTagline;
  const heroBannerImage = opts.heroBannerImage ?? 'images/riksdagsmonitor-banner.webp';

  const breadcrumbItems: readonly BreadcrumbItem[] = opts.breadcrumb ?? [
    { label: t.home, href: `${prefix}${indexFile}` },
    { label: cs.politicalIntelligence, href: `${prefix}${piFile}` },
    { label: opts.title },
  ];
  const breadcrumbLis = breadcrumbItems
    .map((item, idx) => {
      const isLast = idx === breadcrumbItems.length - 1;
      if (isLast || !item.href) {
        return `            <li aria-current="page">${escapeHtml(item.label)}</li>`;
      }
      return `            <li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`;
    })
    .join('\n');

  return `<body class="rm-article-body${opts.bodyClass ? ' ' + escapeHtml(opts.bodyClass) : ''}">
    <a class="skip-link" href="#main">${escapeHtml(cs.skipToMain)}</a>
    <header class="rm-site-header" role="banner">
      <div class="rm-site-header-inner">
        <a class="rm-logo" href="${prefix}${indexFile}" aria-label="Riksdagsmonitor ${escapeHtml(t.home)}">
          ${renderResponsiveLogo(prefix)}
          <span class="rm-logo-glyph" aria-hidden="true">🇸🇪</span>
          <span class="rm-logo-text">
            <span class="rm-logo-brand">Riksdagsmonitor</span>
            <span class="rm-logo-tagline">${escapeHtml(tagline)}</span>
          </span>
        </a>
        <nav class="rm-site-nav" aria-label="${escapeHtml(cs.mainNav)}">
          <a href="${prefix}${indexFile}">${escapeHtml(t.home)}</a>
          <a href="${prefix}${newsFile}">${escapeHtml(cs.news)}</a>
          <a href="${prefix}${dashboardFile}">${escapeHtml(cs.dashboard)}</a>
          <a href="${prefix}${politiciansFile}">👤 ${escapeHtml(cs.politicians)}</a>
          <a href="${prefix}${piFile}">🧠 ${escapeHtml(cs.politicalIntelligence)}</a>
          <a href="${prefix}${sitemapFile}">${escapeHtml(t.siteMap)}</a>
          <a href="${apiDocsHref}">${escapeHtml(t.apiDocs)}</a>
        </nav>
        <div class="rm-lang-picker" data-rm-language-slot>
          <span class="rm-lang-picker-current" aria-hidden="true">${meta.flag} ${escapeHtml(meta.nativeName)}</span>
        </div>
        <a class="rm-header-cta rm-header-cta-pi"
           href="${prefix}${piFile}"
           title="${escapeHtml(cs.politicalIntelligenceTitle)}"
           aria-label="${escapeHtml(cs.politicalIntelligenceTitle)}">
          <span class="rm-header-cta-icon" aria-hidden="true">🧠</span>
          <span class="rm-header-cta-label">${escapeHtml(cs.politicalIntelligenceLabel)}</span>
        </a>
        <a class="rm-header-cta rm-header-cta-transparency"
           href="${GITHUB_BLOB}/SECURITY.md"
           target="_blank" rel="noopener noreferrer"
           title="${escapeHtml(cs.transparencyTitle)}"
           aria-label="${escapeHtml(cs.transparencyTitle)}">
          <span class="rm-header-cta-icon" aria-hidden="true">🔐</span>
          <span class="rm-header-cta-label">${cs.transparencyLabel}</span>
        </a>
        <a class="rm-header-cta rm-header-cta-sponsor"
           href="https://github.com/sponsors/Hack23"
           target="_blank" rel="noopener noreferrer"
           title="${escapeHtml(cs.sponsorTitle)}"
           aria-label="${escapeHtml(cs.sponsorTitle)}">
          <span class="rm-header-cta-icon" aria-hidden="true">💖</span>
          <span class="rm-header-cta-label">${escapeHtml(cs.sponsorLabel)}</span>
        </a>
        <button id="theme-toggle" class="rm-theme-toggle" type="button"
                aria-pressed="false"
                aria-label="${escapeHtml(cs.themeAria)}"
                title="${escapeHtml(cs.themeAria)}"
                data-label-dark="${escapeHtml(cs.themeToLight)}"
                data-label-light="${escapeHtml(cs.themeToDark)}">
          <span class="rm-theme-toggle-icon" aria-hidden="true">🌓</span>
          <span class="rm-theme-toggle-label">${escapeHtml(cs.themeLabel)}</span>
        </button>
      </div>
      <div class="rm-site-subnav" aria-label="${escapeHtml(cs.pageContext)}">
        <nav class="rm-breadcrumb" aria-label="${escapeHtml(cs.breadcrumb)}">
          <ol>
${breadcrumbLis}
          </ol>
        </nav>
        ${opts.publishedIso ? `<time class="rm-article-published" datetime="${opts.publishedIso}">${opts.publishedIso.slice(0, 10)}</time>` : ''}
      </div>
    </header>${(opts.heroBanner ?? true) ? `
    <div class="hero-banner" aria-hidden="true">
      ${renderHeroBanner(prefix, heroBannerImage)}
    </div>` : ''}
${opts.breadcrumbHtml ?? ''}
    <main id="main" class="rm-article-main" tabindex="-1">`;
}
