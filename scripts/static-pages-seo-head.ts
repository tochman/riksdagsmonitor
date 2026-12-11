/**
 * @module Infrastructure/Scripts/StaticPagesSeoHead
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Static-page SEO `<head>` enhancer (politician-dashboard, dashboard, home)
 *
 * @description
 * The static landing pages (`index{,_$LANG}.html`, `dashboard/index{,_$LANG}.html`,
 * `politician-dashboard{,_$LANG}.html`) are authored by hand: their
 * `<title>` and `<meta name="description">` are already translated, but
 * lower-signal SEO surface is identical across every language. Before
 * this module landed:
 *
 *  - All 14 `politician-dashboard_<lang>.html` files shared one
 *    English-only `<meta name="keywords">` list (`politician analytics,
 *    MP productivity, career trajectory, …`). That violates
 *    `.github/prompts/seo-metadata-contract.md` §4 (per-language SERP
 *    signal).
 *  - `politician-dashboard*.html` had no Twitter Card meta and no
 *    JSON-LD blob — search engines and Twitter cards saw only the
 *    minimum Open Graph block, which collapses 14 hreflang siblings to
 *    near-identical previews.
 *  - Neither `dashboard/index*.html` nor `index*.html` declared
 *    `og:locale:alternate[]` for cross-language Open Graph discovery.
 *
 * This module is the **pure** core that fixes those gaps. Wire-up is in
 * `scripts/normalize-static-html-chrome.ts` (post-prebuild pass) — that
 * keeps every regex transform and filesystem call in the script and
 * leaves this module unit-testable without spinning up a temp tree.
 *
 * The module exports four building blocks (each pure, each testable):
 *
 *  - {@link buildStaticPageKeywords} — localized 7-token keyword string
 *    per `family × lang` (42 native sets — 3 families × 14 languages).
 *  - {@link buildStaticPageOgLocaleBlock} — `og:locale` +
 *    `og:locale:alternate[]` for the other 13 siblings.
 *  - {@link buildStaticPageTwitterCardBlock} — Twitter Card meta block
 *    parametrised by the page's title / description.
 *  - {@link buildStaticPageJsonLd} — `WebSite` + `WebPage` (with
 *    Speakable for the `<h1>`) JSON-LD blob.
 *
 * The orchestrator {@link enhanceStaticPageHead} composes them and
 * returns the rewritten HTML.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from './types/language.js';

/**
 * Supported static-page families. The shape mirrors the `PageFamily`
 * union in `normalize-static-html-chrome.ts` so the same value flows
 * through both modules without a re-encoding step.
 */
export type StaticPageFamily = 'home' | 'dashboard' | 'politician';

/**
 * BCP-47 / hreflang codes per `Language`. Mirrors `LANGUAGE_META[lang].hreflang`
 * from `sitemap-html/i18n.ts` (Norwegian uses `nb` per repo convention)
 * but duplicated locally so this module stays I/O-free and importable
 * from any test fixture.
 */
const HREFLANG: Readonly<Record<Language, string>> = {
  en: 'en', sv: 'sv',
};

/**
 * OG-locale codes per `Language`. Open Graph requires the
 * `language_TERRITORY` form (e.g. `en_US`, `sv_SE`) — we pick the
 * canonical territory for each supported tongue. Re-uses the same table
 * format `index.html` already ships.
 */
const OG_LOCALE: Readonly<Record<Language, string>> = {
  en: 'en_US', sv: 'sv_SE',
};

const ALL_LANGS: readonly Language[] = [
  'en', 'sv',
];

/**
 * Native 7-token keyword strings per `family × language`.
 *
 * **Editorial rule** (per `seo-metadata-contract.md` §4): every entry is
 * in the target language; the platform brand `Riksdagsmonitor` and the
 * international acronym `OSINT` stay verbatim (they are proper nouns).
 *
 * **Format**: comma-separated string ready to drop into
 * `<meta name="keywords">`. Token count is held at 7 across all sets so
 * SERP signal stays uniform.
 */
const KEYWORDS: Readonly<Record<StaticPageFamily, Readonly<Record<Language, string>>>> = {
  home: {
    en: 'Swedish parliament intelligence, Riksdagsmonitor, political transparency, parliamentary data, Sweden election 2026, OSINT politics, open democracy',
    sv: 'svensk parlamentsunderrättelse, Riksdagsmonitor, politisk transparens, parlamentsdata, val 2026 Sverige, OSINT politik, öppen demokrati',
  },
  dashboard: {
    en: 'parliamentary dashboard, political analytics, voting patterns, party performance, MP rankings, election predictions, Swedish parliament',
    sv: 'parlamentariskt instrumentpanel, politisk analys, röstningsmönster, partiprestation, riksdagsledamotsrankning, valprognoser, Sveriges riksdag',
  },
  politician: {
    // US-0106 U12: the page shows what each member does (documents, votes,
    // attendance, years in the Riksdag), not "productivity" or "influence".
    en: 'riksdag members, Swedish parliament, member documents, votes, attendance, years in the Riksdag, member profiles',
    sv: 'riksdagsledamöter, Sveriges riksdag, ledamöternas dokument, röster, närvaro, år i riksdagen, ledamotsprofiler',
  },
};

/**
 * Build the localized `<meta name="keywords">` content for a static page.
 * Pure — returns the comma-separated string, not the full `<meta>` tag,
 * so callers can decide how to splice it into the existing `<head>`.
 *
 * **The string is always 7 tokens**; the brand `Riksdagsmonitor` and the
 * acronym `OSINT` stay in Latin script across all 14 languages because
 * they are proper nouns.
 */
export function buildStaticPageKeywords(family: StaticPageFamily, lang: Language): string {
  return KEYWORDS[family][lang];
}

/**
 * Build the `og:locale` + `og:locale:alternate[]` block (newline-joined
 * `<meta>` tags). Open Graph requires the `og:locale` for the page
 * itself and one `og:locale:alternate` for every other supported
 * language — defining the alternates lets Facebook / LinkedIn pick the
 * best-fit locale at preview time.
 *
 * Pure — no template literal interpolation beyond the static OG-locale
 * map, so the output is deterministic across runs.
 */
export function buildStaticPageOgLocaleBlock(lang: Language): string {
  const lines: string[] = [];
  lines.push(`<meta property="og:locale" content="${OG_LOCALE[lang]}">`);
  for (const other of ALL_LANGS) {
    if (other === lang) continue;
    lines.push(`<meta property="og:locale:alternate" content="${OG_LOCALE[other]}">`);
  }
  return lines.join('\n');
}

/**
 * Build the Twitter Card meta block (parametrised by title / description /
 * canonical URL). Returns a newline-joined string of `<meta>` tags.
 *
 * Twitter inherits the Open Graph `og:image` when no dedicated
 * `twitter:image` is set, but we still emit the dedicated meta tags so
 * the card preview is identical regardless of crawler.
 */
export function buildStaticPageTwitterCardBlock(input: {
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl: string;
  readonly imageUrl: string;
}): string {
  const { title, description, imageUrl } = input;
  const escapedTitle = escapeHtmlAttribute(title);
  const escapedDescription = escapeHtmlAttribute(description);
  const escapedImage = escapeHtmlAttribute(imageUrl);
  return [
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapedTitle}">`,
    `<meta name="twitter:description" content="${escapedDescription}">`,
    `<meta name="twitter:image" content="${escapedImage}">`,
    `<meta name="twitter:image:alt" content="${escapedTitle}">`,
    `<meta name="twitter:site" content="@riksdagsmonitor">`,
    `<meta name="twitter:creator" content="@jamessorling">`,
    `<meta name="twitter:domain" content="riksdagsmonitor.com">`,
  ].join('\n');
}

/**
 * Build the JSON-LD blob (`WebSite` + `WebPage` with Speakable) for a
 * static page. The Speakable spec lets voice assistants read the page
 * `<h1>` — important for political-intelligence pages where the
 * headline carries the analytical lede.
 *
 * Pure — returns the `<script type="application/ld+json">…</script>`
 * wrapper as a string so callers can splice it before `</head>`.
 */
export function buildStaticPageJsonLd(input: {
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl: string;
  readonly lang: Language;
  readonly family: StaticPageFamily;
}): string {
  const { title, description, canonicalUrl, lang, family } = input;
  const inLanguage = HREFLANG[lang];
  const homeHref = lang === 'en'
    ? 'https://riksdagsmonitor.com/'
    : `https://riksdagsmonitor.com/index_${lang}.html`;
  const homeLabel = breadcrumbLabel('home', lang);
  const pageLabel = breadcrumbLabel(family, lang);
  // The `inLanguage` field carries the BCP-47 / hreflang code; the
  // `Speakable` cssSelector points at the first `<h1>` on every static
  // page (every family ships one). The `BreadcrumbList` node is added
  // for every family (single-item for `home`, two-item for the rest)
  // so Google rich-results and AI assistants can surface the page
  // location inside the site hierarchy.
  const breadcrumbItems: ReadonlyArray<{
    '@type': 'ListItem';
    position: number;
    name: string;
    item: string;
  }> = family === 'home'
    ? [{ '@type': 'ListItem', position: 1, name: homeLabel, item: homeHref }]
    : [
        { '@type': 'ListItem', position: 1, name: homeLabel, item: homeHref },
        { '@type': 'ListItem', position: 2, name: pageLabel, item: canonicalUrl },
      ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://riksdagsmonitor.com/#website',
        'name': 'Riksdagsmonitor',
        'url': 'https://riksdagsmonitor.com/',
        'inLanguage': inLanguage,
        'publisher': { '@id': 'https://riksdagsmonitor.com/#organization' },
      },
      {
        '@type': 'Organization',
        '@id': 'https://riksdagsmonitor.com/#organization',
        'name': 'Hack23 AB',
        'url': 'https://www.hack23.com',
        'logo': 'https://riksdagsmonitor.com/icon-192.png',
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        'itemListElement': breadcrumbItems,
      },
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        'url': canonicalUrl,
        'name': title,
        'description': description,
        'inLanguage': inLanguage,
        'isPartOf': { '@id': 'https://riksdagsmonitor.com/#website' },
        'breadcrumb': { '@id': `${canonicalUrl}#breadcrumb` },
        'about': {
          '@type': 'Thing',
          'name': pageAbout(family, lang),
        },
        'speakable': {
          '@type': 'SpeakableSpecification',
          'cssSelector': ['h1'],
        },
      },
    ],
  };
  return `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>`;
}

/**
 * Localised `BreadcrumbList` item label per `family × language`. Mirrors
 * the human-readable header links shipped on the same pages so a screen
 * reader hearing the breadcrumb hears the same phrase it sees in the
 * navigation bar.
 */
function breadcrumbLabel(family: StaticPageFamily, lang: Language): string {
  const BREADCRUMB_LABELS: Readonly<Record<StaticPageFamily, Readonly<Record<Language, string>>>> = {
    home: {
      en: 'Home', sv: 'Hem',
    },
    dashboard: {
      en: 'Dashboard', sv: 'Instrumentpanel',
    },
    politician: {
      en: 'Politician Dashboard', sv: 'Politikerpanel',
    },
  };
  return BREADCRUMB_LABELS[family][lang];
}

/**
 * Human-readable `about` label per `family × lang` for the WebPage
 * JSON-LD node. Pre-localised so search engines surface the right
 * topic in their Knowledge Graph snippet.
 */
function pageAbout(family: StaticPageFamily, lang: Language): string {
  const PAGE_ABOUT: Readonly<Record<StaticPageFamily, Readonly<Record<Language, string>>>> = {
    home: {
      en: 'Swedish Parliament political intelligence',
      sv: 'Politisk underrättelse om Sveriges riksdag',
    },
    dashboard: {
      en: 'Parliamentary analytics dashboard',
      sv: 'Parlamentariskt analyspanel',
    },
    politician: {
      en: 'What each member of the Riksdag does',
      sv: 'Vad varje riksdagsledamot gör',
    },
  };
  return PAGE_ABOUT[family][lang];
}

/**
 * HTML attribute escaper used inside the building blocks above. Mirrors
 * the strictest subset used by `render-lib/chrome/head.ts` so the output
 * passes HTMLHint without surprises (`&`, `"`, `<`, `>`, `'`).
 */
function escapeHtmlAttribute(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;');
}

/**
 * Orchestrator — rewrites the `<head>` of a static page so it ships:
 *
 *  1. A localized 7-token `<meta name="keywords">` (replacing the EN
 *     leak that was identical across all 14 hreflang siblings).
 *  2. An `og:locale` + `og:locale:alternate[]` block (replacing any
 *     single hard-coded `<meta property="og:locale" content="en_US">`).
 *  3. A Twitter Card block (added if missing — `politician-dashboard*.html`
 *     had none before this module landed).
 *  4. A JSON-LD `WebSite` + `WebPage` + Speakable blob (added if missing).
 *
 * The function is **idempotent** — running it twice yields the same
 * output as running it once. This is required because
 * `normalize-static-html-chrome.ts` runs in the prebuild pipeline and
 * may execute multiple times during dev / CI re-renders.
 *
 * **Title and description are preserved verbatim** — they are
 * hand-authored per language in the source HTML, and this module is
 * deliberately non-destructive on those fields. The Twitter Card and
 * JSON-LD merely *reference* them.
 */
export function enhanceStaticPageHead(input: {
  readonly html: string;
  readonly lang: Language;
  readonly family: StaticPageFamily;
}): string {
  const { html, lang, family } = input;

  // Skip rewrite for pages that do not have a parseable <head>.
  if (!/<head\b[^>]*>[\s\S]*?<\/head>/i.test(html)) return html;

  // Extract the page-level `<title>` and `<meta name="description">` so
  // the Twitter Card / JSON-LD references the already-translated values.
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const descriptionMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const canonicalMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i);
  const ogImageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']*)["']/i);

  const title = (titleMatch?.[1] ?? '').trim();
  const description = (descriptionMatch?.[1] ?? '').trim();
  const canonicalUrl = (canonicalMatch?.[1] ?? '').trim();
  const imageUrl = (ogImageMatch?.[1] ?? 'https://riksdagsmonitor.com/images/og-image.webp').trim();

  let next = html;

  // ── (1) Replace `<meta name="keywords">` ─────────────────────────────
  const localizedKeywords = buildStaticPageKeywords(family, lang);
  const keywordsTag = `<meta name="keywords" content="${escapeHtmlAttribute(localizedKeywords)}">`;
  if (/<meta\s+name=["']keywords["'][^>]*>/i.test(next)) {
    next = next.replace(/<meta\s+name=["']keywords["'][^>]*>/i, keywordsTag);
  } else if (/<\/head>/i.test(next)) {
    next = next.replace(/<\/head>/i, `${keywordsTag}\n</head>`);
  }

  // ── (2) Replace `<meta property="og:locale" ...>` (single tag form) ─
  // The hand-authored pages ship at most one `og:locale` meta tag. We
  // remove every existing `og:locale` / `og:locale:alternate` tag and
  // inject the freshly-built block in a deterministic location.
  const ogLocaleBlock = buildStaticPageOgLocaleBlock(lang);
  next = next.replace(/\s*<meta\s+property=["']og:locale(?::alternate)?["'][^>]*>/gi, '');
  // Insert after the first `og:url` tag if present, else before `</head>`.
  if (/<meta\s+property=["']og:url["'][^>]*>/i.test(next)) {
    next = next.replace(/(<meta\s+property=["']og:url["'][^>]*>)/i, `$1\n${ogLocaleBlock}`);
  } else if (/<\/head>/i.test(next)) {
    next = next.replace(/<\/head>/i, `${ogLocaleBlock}\n</head>`);
  }

  // ── (3) Twitter Card — add if missing (idempotent) ──────────────────
  if (!/<meta\s+name=["']twitter:card["']/i.test(next)) {
    const twitterBlock = buildStaticPageTwitterCardBlock({
      title,
      description,
      canonicalUrl,
      imageUrl,
    });
    if (/<\/head>/i.test(next)) {
      next = next.replace(/<\/head>/i, `${twitterBlock}\n</head>`);
    }
  }

  // ── (4) JSON-LD WebSite + WebPage + BreadcrumbList + Speakable ────
  // Idempotency contract:
  //
  //   • If the document already contains `"@type": "BreadcrumbList"`
  //     anywhere (our current contract OR a hand-authored block — e.g.
  //     `index.html`, `political-intelligence_*.html`,
  //     `dashboards/*.html` all ship their own BreadcrumbList nodes),
  //     we leave structured data untouched.
  //
  //   • Otherwise, if the canonical WebSite `@id` is present, the page
  //     was enhanced by a previous version of this script that didn't
  //     emit BreadcrumbList. We strip that legacy block and re-inject
  //     the current contract so older committed pages get upgraded
  //     in-place on the next normalize pass.
  //
  //   • If neither marker is present, we inject for the first time.
  //
  // Multiple `<script type="application/ld+json">` blocks per page are
  // explicitly supported by Schema.org / Google Search, so we only
  // augment — never remove — hand-authored JSON-LD that ships its own
  // BreadcrumbList.
  const hasBreadcrumb = /"@type":\s*"BreadcrumbList"/.test(next);
  if (!hasBreadcrumb) {
    const legacyMarker = '"@id": "https://riksdagsmonitor.com/#website"';
    if (next.includes(legacyMarker)) {
      // Strip our legacy block (WebSite + Organization + WebPage,
      // no BreadcrumbList). We only enter this branch when no
      // BreadcrumbList exists in the document, so this regex is safe.
      next = next.replace(
        /<script type="application\/ld\+json">\s*\{[\s\S]*?"@id":\s*"https:\/\/riksdagsmonitor\.com\/#website"[\s\S]*?<\/script>\s*/,
        '',
      );
    }
    const jsonLdBlock = buildStaticPageJsonLd({
      title,
      description,
      canonicalUrl,
      lang,
      family,
    });
    if (/<\/head>/i.test(next)) {
      next = next.replace(/<\/head>/i, `${jsonLdBlock}\n</head>`);
    }
  }

  return next;
}
