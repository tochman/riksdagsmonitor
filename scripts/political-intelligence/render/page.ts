/**
 * @module Infrastructure/PoliticalIntelligence/Render/Page
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Top-level political-intelligence page builder
 *
 * @description
 * Orchestrates a single rendered `political-intelligence_${lang}.html`
 * page. Calls the catalog/daily-streams collectors, slices recent vs.
 * older days, builds the JSON-LD blocks (CollectionPage, ItemList,
 * BreadcrumbList, Organization, WebSite), then composes the body and
 * wraps it in chrome.
 *
 * Round-6 split: extracted from `scripts/generate-political-intelligence.ts`.
 *
 * Since US-0405 U8 (AC1.10.2, FR3.7) the page has no board: the frame
 * without the banner picture, the long-text column with `.rm-lead` and the
 * contents list, the catalog cards in the one card grid (`.rm-card-grid`),
 * no heading icons, and no page stylesheet of its own: its `.pi-*` rules
 * live in `styles/foundation/pages.css`, on tokens only.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import path from 'path';
import { fileURLToPath } from 'url';

import type { Language } from '../../types/language.js';
import { LANGUAGE_META, escapeHtml } from '../../sitemap-html/index.js';
import { buildChrome } from '../../render-lib/chrome.js';
import { getFaqItems, FAQ_HEADING } from '../../render-lib/faq-i18n.js';

import { collectCatalog } from '../catalog.js';
import { collectDailyDays } from '../daily-streams.js';
import { METHODOLOGY_META } from '../i18n/methodology-i18n.js';
import { TEMPLATE_META } from '../i18n/template-i18n.js';
import { PI_TRANSLATIONS } from '../i18n/page-translations.js';

import { renderCatalogGrid } from './grid.js';
import { renderDailyDay } from './daily-day.js';

const BASE_URL = 'https://riksdagsmonitor.com';
const GITHUB_TREE = 'https://github.com/Hack23/riksdagsmonitor/tree/main';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..', '..', '..');
const ANALYSIS_DIR = path.join(ROOT_DIR, 'analysis');
const METHODOLOGIES_DIR = path.join(ANALYSIS_DIR, 'methodologies');
const TEMPLATES_DIR = path.join(ANALYSIS_DIR, 'templates');

const LANGUAGES: readonly Language[] = [
  'en', 'sv',
];

/** What {@link sectionStart} needs for one section. */
interface SectionStart {
  readonly id: string;
  readonly title: string;
  /** The folder under `analysis/` the section's GitHub link opens. */
  readonly folder: string;
  readonly linkLabel: string;
  readonly description: string;
}

/**
 * The opening of a catalog or daily section: the heading with its GitHub
 * link under a fine rule, and the description. The caller closes the
 * `<section>`.
 */
function sectionStart(s: SectionStart): string {
  return `        <section id="${s.id}" class="pi-section">
            <div class="pi-section-header">
                <h2>${escapeHtml(s.title)}</h2>
                <span class="pi-section-link"><a href="${GITHUB_TREE}/analysis/${s.folder}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.linkLabel)} <span aria-hidden="true">↗</span></a></span>
            </div>
            <p class="pi-section-desc">${escapeHtml(s.description)}</p>`;
}

/** Map a `Language` file-suffix code to its BCP-47 hreflang code. */
function hreflangCodeOf(lang: Language): string {
  return LANGUAGE_META[lang].hreflang;
}

/**
 * Render a complete `political-intelligence_${lang}.html` page for the
 * requested language. Pure with respect to its inputs (the filesystem is
 * read by the catalog/daily-streams collectors but no output is written).
 */
export function generatePoliticalIntelligenceHtml(lang: Language): string {
  const t = PI_TRANSLATIONS[lang];
  const isEnglish = lang === 'en';
  const selfFile = isEnglish ? 'political-intelligence.html' : `political-intelligence_${lang}.html`;
  const indexFile = isEnglish ? 'index.html' : `index_${lang}.html`;
  const sitemapFile = isEnglish ? 'sitemap.html' : `sitemap_${lang}.html`;

  const methodologies = collectCatalog(METHODOLOGIES_DIR, 'analysis/methodologies', METHODOLOGY_META, 'methodologies');
  const templates = collectCatalog(TEMPLATES_DIR, 'analysis/templates', TEMPLATE_META, 'templates');
  const days = collectDailyDays();
  const totalArtifacts = days.reduce((a, d) => a + d.totalArtifacts, 0);

  const RECENT = 14;
  const recentDays = days.slice(0, RECENT);
  const olderDays = days.slice(RECENT);

  const methodologyCardsHtml = renderCatalogGrid(methodologies, t.openOnGithub, lang);
  const templateCardsHtml = renderCatalogGrid(templates, t.openOnGithub, lang);
  const recentDaysHtml = recentDays.map((d) => renderDailyDay(d, t, lang)).join('\n');
  const olderDaysHtml = olderDays.map((d) => renderDailyDay(d, t, lang)).join('\n');

  const latestDate = days[0]?.date ?? new Date().toISOString().slice(0, 10);
  const buildIso = new Date().toISOString();

  const collectionPageLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${t.title} — Riksdagsmonitor`,
    headline: `${t.title} — Riksdagsmonitor`,
    description: t.metaDescription,
    keywords: t.metaKeywords,
    inLanguage: hreflangCodeOf(lang),
    url: `${BASE_URL}/${selfFile}`,
    mainEntityOfPage: `${BASE_URL}/${selfFile}`,
    dateModified: latestDate,
    dateCreated: '2026-04-01',
    isPartOf: { '@id': `${BASE_URL}/#website` },
    publisher: {
      '@type': 'Organization', name: 'Hack23 AB', url: 'https://www.hack23.com',
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo.png` },
    },
    about: [
      { '@type': 'Thing', name: 'Swedish Parliament political intelligence' },
      { '@type': 'Thing', name: 'OSINT methodologies' },
      { '@type': 'Thing', name: 'Political risk assessment' },
    ],
    hasPart: [
      { '@type': 'CreativeWork', name: t.methodologies, url: `${GITHUB_TREE}/analysis/methodologies`, description: t.methodologiesDesc },
      { '@type': 'CreativeWork', name: t.templates, url: `${GITHUB_TREE}/analysis/templates`, description: t.templatesDesc },
      { '@type': 'Dataset', name: t.dailyArtifacts, url: `${GITHUB_TREE}/analysis/daily`, description: t.dailyArtifactsDesc },
    ],
  };

  const recentDaysItemList = recentDays.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t.recentDays,
    numberOfItems: recentDays.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: recentDays.map((d, i) => ({
      '@type': 'ListItem', position: i + 1, name: d.date, url: d.githubUrl,
    })),
  } : null;

  const methodologiesItemList = methodologies.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${BASE_URL}/${selfFile}#methodologies-itemlist`,
    name: t.methodologies,
    numberOfItems: methodologies.length,
    itemListElement: methodologies.map((m, i) => ({
      '@type': 'ListItem', position: i + 1, name: m.title, url: m.githubUrl,
    })),
  } : null;
  const templatesItemList = templates.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${BASE_URL}/${selfFile}#templates-itemlist`,
    name: t.templates,
    numberOfItems: templates.length,
    itemListElement: templates.map((tpl, i) => ({
      '@type': 'ListItem', position: i + 1, name: tpl.title, url: tpl.githubUrl,
    })),
  } : null;

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.home, item: `${BASE_URL}/${indexFile}` },
      { '@type': 'ListItem', position: 2, name: t.title, item: `${BASE_URL}/${selfFile}` },
    ],
  };

  const organizationLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Hack23 AB',
    url: 'https://www.hack23.com',
    logo: `${BASE_URL}/images/android-chrome-512x512.png`,
  };
  const websiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${BASE_URL}/#website`,
    name: 'Riksdagsmonitor',
    url: BASE_URL,
    description: 'Swedish Parliament Intelligence Platform - Real-time monitoring, coalition predictions, and comprehensive political analysis',
    inLanguage: ['en', 'sv'],
    publisher: { '@type': 'Organization', name: 'Hack23 AB', url: 'https://www.hack23.com' },
  };

  const jsonLd: unknown[] = [
    organizationLd,
    websiteLd,
    collectionPageLd,
    breadcrumbLd,
  ];
  if (recentDaysItemList) jsonLd.push(recentDaysItemList);
  if (methodologiesItemList) jsonLd.push(methodologiesItemList);
  if (templatesItemList) jsonLd.push(templatesItemList);

  // The `t.metaKeywords` seed is already localized per language. The
  // methodology and template filenames are stored under their English
  // slugs (e.g. `Admiralty Rubric`, `Calibration Ledger`) — appending
  // them verbatim into a non-EN keyword string leaks English titles
  // into the `<meta keywords>` and `news_keywords` of every localized
  // PI page. Only the EN page should mix the catalog titles into its
  // keyword string; other locales ship the localized seed alone.
  const keywordSet = new Set<string>(
    t.metaKeywords.split(',').map((s) => s.trim()).filter(Boolean),
  );
  if (isEnglish) {
    for (const m of methodologies) keywordSet.add(m.title);
    for (const tpl of templates) keywordSet.add(tpl.title);
  }
  const aggregatedKeywords = Array.from(keywordSet).slice(0, 30).join(', ');

  const faqItems = getFaqItems('politicalIntelligence', lang);

  const hreflangAlternates: Partial<Record<Language, string>> = {};
  for (const l of LANGUAGES) {
    hreflangAlternates[l] = l === 'en' ? 'political-intelligence.html' : `political-intelligence_${l}.html`;
  }

  const chrome = buildChrome({
    lang,
    title: t.title,
    description: t.metaDescription,
    keywords: aggregatedKeywords,
    canonicalPath: selfFile,
    hreflangAlternates,
    defaultAlternateBase: 'political-intelligence.html',
    ogType: 'website',
    section: t.title,
    publishedIso: `${latestDate}T00:00:00Z`,
    modifiedIso: buildIso,
    rssHref: '/rss.xml',
    breadcrumb: [
      { label: t.home, href: indexFile },
      { label: t.title },
    ],
    jsonLd,
    heroBanner: false,
    faqItems,
    speakableSelectors: ['.pi-page-hero h1', '.pi-page-hero .pi-subtitle'],
  });

  const body = `    <div class="rm-page rm-page--long-text pi-container">
        <header class="pi-page-hero">
            <h1>${escapeHtml(t.title)}</h1>
            <p class="rm-lead pi-subtitle">${escapeHtml(t.subtitle)}</p>
            <p class="pi-intro">${escapeHtml(t.intro)}</p>
            <div class="pi-stats" role="list">
                <span class="pi-stat" role="listitem"><strong>${methodologies.length}</strong> ${escapeHtml(t.methodologies)}</span>
                <span class="pi-stat" role="listitem"><strong>${templates.length}</strong> ${escapeHtml(t.templates)}</span>
                <span class="pi-stat" role="listitem"><strong>${days.length}</strong> ${escapeHtml(t.dailyArtifacts)}</span>
                <span class="pi-stat" role="listitem"><strong>${totalArtifacts}</strong> ${escapeHtml(t.artifacts)}</span>
            </div>
        </header>

        <nav class="rm-toc" aria-labelledby="pi-toc-title">
            <h2 id="pi-toc-title">${escapeHtml(t.quickJumpTo)}</h2>
            <ul>
                <li><a href="#methodologies">${escapeHtml(t.methodologies)}</a></li>
                <li><a href="#templates">${escapeHtml(t.templates)}</a></li>
                <li><a href="#daily">${escapeHtml(t.dailyArtifacts)}</a></li>
                <li><a href="#faq">${escapeHtml(FAQ_HEADING[lang])}</a></li>
                <li><a href="/${sitemapFile}">${escapeHtml(t.sitemap)}</a></li>
            </ul>
        </nav>

${sectionStart({ id: 'methodologies', title: t.methodologies, folder: 'methodologies', linkLabel: t.browseDirectoryOnGithub, description: t.methodologiesDesc })}
            <div class="rm-card-grid">
${methodologyCardsHtml}
            </div>
        </section>

${sectionStart({ id: 'templates', title: t.templates, folder: 'templates', linkLabel: t.browseDirectoryOnGithub, description: t.templatesDesc })}
            <div class="rm-card-grid">
${templateCardsHtml}
            </div>
        </section>

${sectionStart({ id: 'daily', title: t.dailyArtifacts, folder: 'daily', linkLabel: t.browseAllDays, description: t.dailyArtifactsDesc })}

            <h3 class="pi-subheading">${escapeHtml(t.recentDays)}</h3>
${recentDaysHtml}
${olderDays.length > 0 ? `
            <details class="pi-older-details" id="pi-older-days-wrapper">
              <summary class="pi-older-toggle">
                ${escapeHtml(t.olderDays)} (${olderDays.length}) — ${escapeHtml(t.showMore)}
              </summary>
              <div id="pi-older-days" class="pi-older-content">
${olderDaysHtml}
              </div>
            </details>` : ''}
        </section>

        <!-- FAQ section (round-7 SEO uplift) — visible companion to the
             auto-emitted FAQPage JSON-LD; uses native <details>/<summary>
             so progressive disclosure stays crawlable without JS. -->
        <section id="faq" class="pi-section pi-faq" aria-labelledby="pi-faq-heading">
            <div class="pi-section-header">
              <h2 id="pi-faq-heading">${escapeHtml(FAQ_HEADING[lang])}</h2>
            </div>
${faqItems.map((f) => `            <details class="pi-faq-item">
              <summary>${escapeHtml(f.question)}</summary>
              <p>${escapeHtml(f.answer)}</p>
            </details>`).join('\n')}
        </section>
    </div>`;

  return `${chrome.head}
${chrome.headerHtml}
${body}
${chrome.footerHtml}`;
}
