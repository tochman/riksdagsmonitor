/**
 * @module generate-news-indexes/template/index
 * @description Top-level HTML composer for the news-index pages. Stitches
 * together the `<head>` + chrome from `buildChrome` with the page-specific
 * sections (hero, filter bar, article grid, inline script, SEO fallback,
 * AI-newsroom banner, FAQ).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { buildChrome } from '../../render-lib/chrome.js';
import { getFaqItems } from '../../render-lib/faq-i18n.js';
import { LANGUAGES } from '../constants.js';
import type {
  ArticleDisplayData,
  LanguageConfig,
  NewsArticleMetadata,
} from '../types.js';
import { appVersionMarker } from './constants.js';
import { heroMetricLabels, localizeClearFilters } from './i18n.js';
import { buildAllJsonLd } from './schema-ld.js';
import { renderHero } from './hero.js';
import { renderFilterBar } from './filters.js';
import { renderArticleGrid } from './article-grid.js';
import { renderClientScript } from './client-script.js';
import { renderSeoFallback } from './seo-fallback.js';
import { renderAiNewsroomSection, renderFaqSection } from './page-sections.js';

const EXCERPT_LIMIT = 200;

/** Trim an article description to a fixed-width word-boundary excerpt. */
function buildExcerpt(description: string): string {
  if (description.length <= EXCERPT_LIMIT) return description;
  return description.substring(0, EXCERPT_LIMIT).replace(/\s+\S*$/, '') + '...';
}

/** Project a full article record onto the slim payload the client renders. */
function toDisplayData(a: NewsArticleMetadata): ArticleDisplayData {
  return {
    title: a.title,
    date: a.date,
    type: a.type,
    slug: a.slug,
    lang: a.lang,
    availableLanguages: a.availableLanguages || [a.lang],
    excerpt: buildExcerpt(a.description),
    topics: a.topics,
    tags: a.tags,
  };
}

/** Pick the most-recent article date, falling back to today (YYYY-MM-DD). */
function pickLatestDate(articles: readonly NewsArticleMetadata[]): string {
  if (articles.length === 0) return new Date().toISOString().slice(0, 10);
  return articles.map((a) => a.date).sort((a, b) => b.localeCompare(a))[0]!;
}

// No third-party font CDN — styles.css uses a system-ui font stack
// (San Francisco / Segoe UI / Roboto) so every platform renders in its
// native UI font with zero network cost and zero font-swap CLS.
const EXTRA_HEAD = '';

/**
 * Generate the news list (`news/index.html`). It holds every English and
 * Swedish article; the browser shows the ones in the visitor's interface
 * language and translates the labels (src/browser/i18n).
 *
 * @param articles  English and Swedish articles, each with `availableLanguages`.
 */
export function generateIndexHTML(articles: readonly NewsArticleMetadata[]): string {
  const lang: LanguageConfig = (LANGUAGES as Record<string, LanguageConfig>).en!;
  const filename = 'index.html';
  const displayData = articles.map(toDisplayData);
  const enArticles = articles.filter((a) => a.lang === 'en');
  const latestDate = pickLatestDate(articles);
  const metricLabels = heroMetricLabels('en');
  const faqItems = getFaqItems('newsIndex', 'en');
  const jsonLd = buildAllJsonLd(lang, enArticles, filename);

  const chrome = buildChrome({
    lang: 'en',
    title: lang.title,
    description: lang.subtitle,
    keywords: lang.keywords,
    canonicalPath: `news/${filename}`,
    hreflangAlternates: { en: `news/${filename}` },
    defaultAlternateBase: filename,
    ogType: 'website',
    rssHref: '/rss.xml',
    breadcrumb: [
      { label: lang.breadcrumbs.home, href: '../index.html' },
      { label: lang.breadcrumbs.news },
    ],
    jsonLd,
    extraHead: EXTRA_HEAD,
    bodyClass: 'news-page',
    heroBannerImage: 'images/riksdagsmonitornews-banner.webp',
    faqItems,
    speakableSelectors: ['header.news-page-heading h1', 'header.news-page-heading .news-page-subtitle'],
  });

  const hero = renderHero(lang, metricLabels, enArticles.length, latestDate);
  const filters = renderFilterBar(lang, localizeClearFilters('en'));
  const grid = renderArticleGrid(lang);
  const script = renderClientScript({ displayData });
  const seoFallback = renderSeoFallback(lang, 'en', enArticles);
  const aiNewsroom = renderAiNewsroomSection(lang);
  const faq = renderFaqSection('en', faqItems);

  // Page heading note: canonical chrome puts brand only in <header>; the
  // news-index page itself owns the document <h1> for a11y heading hierarchy
  // and SEO, matching sitemap.html and political-intelligence.html.
  const body = `  <div class="container">
${hero}

    <!-- Filter Bar (sticky on scroll, collapsible on mobile via <details>) -->
${filters}

    <!-- Articles Grid (skeleton state until client JS hydrates) -->
${grid}
  </div>

${script}

${aiNewsroom}

  <!-- SEO: crawler-visible article list (capped at 200 most-recent). -->
${seoFallback}

${faq}
  ${appVersionMarker()}`;

  return `${chrome.head}
${chrome.headerHtml}
${body}
${chrome.footerHtml}`;
}
