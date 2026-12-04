/**
 * @module Infrastructure/SitemapHtml/I18n/LanguageMeta
 * @category Intelligence Operations / Supporting Infrastructure
 * @name LANGUAGE_META — Per-language sitemap labels (14 languages)
 *
 * @description
 * Pure data module — `LanguageMeta` shape + `LANGUAGE_META` (one entry per
 * supported language). Contains BCP-47 hreflang code, locale, native name,
 * flag, text direction, and the localised UI strings used by every
 * sitemap_${lang}.html page.
 *
 * Round-6 split: extracted from `scripts/generate-sitemap-html.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../types/language.js';

export interface LanguageMeta {
  name: string;
  nativeName: string;
  flag: string;
  dir: 'ltr' | 'rtl';
  locale: string;
  hreflang: string;
  translations: {
    siteMap: string;
    completeNavigation: string;
    quickJumpTo: string;
    mainPlatform: string;
    dashboards: string;
    newsAnalysis: string;
    multiLanguage: string;
    documentation: string;
    resources: string;
    sitemapLanguages: string;
    home: string;
    newsIndex: string;
    newsDesc: string;
    ciaDashboard: string;
    ciaDashboardDesc: string;
    politicianDashboard: string;
    politicianDashboardDesc: string;
    mainPlatformDesc: string;
    xmlSitemap: string;
    xmlSitemapDesc: string;
    robotsTxt: string;
    robotsTxtDesc: string;
    sitemapInOtherLanguages: string;
    accessPlatform: string;
    apiDocs: string;
    apiDocsDesc: string;
    coverageReports: string;
    coverageReportsDesc: string;
    testResults: string;
    testResultsDesc: string;
    recentArticles: string;
    newsIndexPages: string;
    articleTrustAriaLabel: string;
    articleTrustPublicSources: string;
    articleTrustAiFirst: string;
    articleTrustTraceable: string;
    articleSourcesHeading: string;
    articleSourcesDesc: string;
    articleMethodologyLabel: string;
    articleReaderGuideHeading: string;
    articleReaderGuideDesc: string;
    articleReaderGuideOsint: string;
    articleReaderGuideOsintDesc: string;
    articleReaderGuideAiFirst: string;
    articleReaderGuideAiFirstDesc: string;
    articleReaderGuideSwot: string;
    articleReaderGuideSwotDesc: string;
    articleReaderGuideTraceable: string;
    articleReaderGuideTraceableDesc: string;
    articleReaderGuideMoreMethodologies: string;
    /**
     * Section heading rendered between the localized executive summary
     * and the full English body in non-English news articles. Used by
     * `scripts/render-lib/article-merge.ts` when an `article.<lang>.md`
     * file exists alongside the canonical `article.md`. The merged
     * Markdown becomes (note the leading horizontal rule and the
     * `ℹ️` info marker on the aside note):
     *
     *   ```markdown
     *   <localized body>
     *
     *   ---
     *
     *   ## ${articleEnglishCoverageHeading}
     *
     *   > ℹ️ ${articleEnglishCoverageNote}
     *
     *   <full English body>
     *   ```
     *
     * The exact boundary string is produced by
     * `buildEnglishCoverageBoundary(lang)` in `article-merge.ts`.
     * Keep concise (max ~60 chars) — it appears as an `<h2>`.
     */
    articleEnglishCoverageHeading: string;
    /**
     * Aside note that explains to the reader that the sections beneath
     * the boundary are currently available in English only and that a
     * full translation is in progress. Plain prose (no Markdown).
     */
    articleEnglishCoverageNote: string;
  };
}


export const LANGUAGE_META: Record<Language, LanguageMeta> = {
  en: {
    name: 'English', nativeName: 'English', flag: '🇬🇧', dir: 'ltr', locale: 'en_US', hreflang: 'en',
    translations: {
      siteMap: 'Sitemap', completeNavigation: 'Complete navigation for Riksdagsmonitor platform',
      quickJumpTo: 'Quick Jump To', mainPlatform: 'Main Platform', dashboards: 'Interactive Dashboards',
      newsAnalysis: 'News & Analysis', multiLanguage: 'Multi-Language Platform Access',
      documentation: 'Documentation', resources: 'Additional Resources',
      sitemapLanguages: 'This Sitemap in Other Languages', home: 'Home',
      newsIndex: 'News Index', newsDesc: 'Latest political news, analysis, and updates from the Swedish Parliament and Government.',
      ciaDashboard: 'CIA Intelligence Dashboard', ciaDashboardDesc: 'Interactive visualization of CIA intelligence exports: Party performance, election predictions, MP rankings.',
      politicianDashboard: 'Politician Career & Productivity Analytics', politicianDashboardDesc: 'Comprehensive politician career and productivity dashboard for Sweden\'s 349 MPs.',
      mainPlatformDesc: 'Swedish Election 2026 live intelligence platform: Real-time monitoring, coalition predictions, comprehensive parliamentary analysis.',
      xmlSitemap: 'XML Sitemap', xmlSitemapDesc: 'Machine-readable sitemap for search engines (XML format).',
      robotsTxt: 'Robots.txt', robotsTxtDesc: 'Search engine crawler instructions.',
      sitemapInOtherLanguages: 'This Sitemap in Other Languages', accessPlatform: 'Access the main platform in your preferred language.',
      apiDocs: 'API Documentation', apiDocsDesc: 'Generated API documentation for platform scripts and modules.',
      coverageReports: 'Code Coverage Reports', coverageReportsDesc: 'Test coverage reports for JavaScript and TypeScript code.',
      testResults: 'Test Results', testResultsDesc: 'Automated test results and reports.',
      recentArticles: 'Recent News Articles', newsIndexPages: 'News Index Pages',
      articleTrustAriaLabel: "Article provenance and quality controls", articleTrustPublicSources: "Public sources", articleTrustAiFirst: "AI-FIRST review", articleTrustTraceable: "Traceable artifacts",
      articleSourcesHeading: "Analysis sources & methodology", articleSourcesDesc: "This article is rendered 100% from the analysis artifacts below — every claim is traceable to an auditable source file on GitHub.", articleMethodologyLabel: "Methodology",
      articleReaderGuideHeading: "Reader Intelligence Guide", articleReaderGuideDesc: "How to read this analysis — understand the methods and standards behind every article on Riksdagsmonitor.",
      articleReaderGuideOsint: "OSINT tradecraft", articleReaderGuideOsintDesc: "All data comes from publicly available parliamentary and government sources, collected using professional open-source intelligence standards.",
      articleReaderGuideAiFirst: "AI-FIRST dual-pass review", articleReaderGuideAiFirstDesc: "Every article undergoes at least two complete analysis passes — the second iteration critically revises and deepens the first, ensuring no shallow conclusions.",
      articleReaderGuideSwot: "SWOT & risk scoring", articleReaderGuideSwotDesc: "Political positions are evaluated using structured SWOT frameworks and quantitative risk scoring grounded in coalition dynamics, policy volatility, and narrative risk.",
      articleReaderGuideTraceable: "Fully traceable artifacts", articleReaderGuideTraceableDesc: "Every claim links to an auditable analysis artifact on GitHub — readers can verify any assertion by following the source links.",
      articleReaderGuideMoreMethodologies: "Explore full methodology library",
      articleEnglishCoverageHeading: "Detailed analysis (in English)",
      articleEnglishCoverageNote: "The full analytical depth below — Coalition Mathematics, Forward Indicators, Risk Assessment, SWOT, Threat Analysis, Sources and more — is currently available in English only. Translation of these sections is in progress and will be back-filled by the next news-translate run.",
    },
  },
  sv: {
    name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', dir: 'ltr', locale: 'sv_SE', hreflang: 'sv',
    translations: {
      siteMap: 'Webbplatskarta', completeNavigation: 'Komplett navigering för Riksdagsmonitor-plattformen',
      quickJumpTo: 'Snabbnavigering', mainPlatform: 'Huvudplattform', dashboards: 'Interaktiva instrumentpaneler',
      newsAnalysis: 'Nyheter & Analys', multiLanguage: 'Flerspråkig plattformsåtkomst',
      documentation: 'Dokumentation', resources: 'Ytterligare resurser',
      sitemapLanguages: 'Denna webbplatskarta på andra språk', home: 'Hem',
      newsIndex: 'Nyhetsindex', newsDesc: 'Senaste politiska nyheter, analyser och uppdateringar från Sveriges riksdag och regering.',
      ciaDashboard: 'CIA Intelligens-instrumentpanel', ciaDashboardDesc: 'Interaktiv visualisering av CIA intelligensexporter: Partiprestation, valprognoser, MP-rankningar.',
      politicianDashboard: 'Politiker karriär & produktivitetsanalys', politicianDashboardDesc: 'Omfattande politiker karriär- och produktivitetspanel för Sveriges 349 riksdagsledamöter.',
      mainPlatformDesc: 'Sveriges val 2026 live: Realtidsövervakning, koalitionsprognoser, omfattande parlamentarisk analys.',
      xmlSitemap: 'XML-webbplatskarta', xmlSitemapDesc: 'Maskinläsbar webbplatskarta för sökmotorer (XML-format).',
      robotsTxt: 'Robots.txt', robotsTxtDesc: 'Instruktioner för sökmotorsökare.',
      sitemapInOtherLanguages: 'Denna webbplatskarta på andra språk', accessPlatform: 'Öppna huvudplattformen på ditt föredragna språk.',
      apiDocs: 'API-dokumentation', apiDocsDesc: 'Genererad API-dokumentation för plattformens skript och moduler.',
      coverageReports: 'Kodtäckningsrapporter', coverageReportsDesc: 'Testtäckningsrapporter för JavaScript och TypeScript-kod.',
      testResults: 'Testresultat', testResultsDesc: 'Automatiserade testresultat och rapporter.',
      recentArticles: 'Senaste nyhetsartiklar', newsIndexPages: 'Nyhetsindexsidor',
      articleTrustAriaLabel: "Artikelhärkomst och kvalitetskontroller", articleTrustPublicSources: "Offentliga källor", articleTrustAiFirst: "AI-FIRST granskning", articleTrustTraceable: "Spårbara artefakter",
      articleSourcesHeading: "Analyskällor och metodik", articleSourcesDesc: "Denna artikel renderas till 100 % från analysartefakterna nedan — varje påstående är spårbart till en granskningsbar källfil på GitHub.", articleMethodologyLabel: "Metodik",
      articleReaderGuideHeading: "Läsguide för underrättelseanalys", articleReaderGuideDesc: "Så läser du denna analys — förstå metoderna och standarderna bakom varje artikel på Riksdagsmonitor.",
      articleReaderGuideOsint: "OSINT-metodik", articleReaderGuideOsintDesc: "All data kommer från offentligt tillgängliga riksdags- och regeringskällor, insamlade enligt professionella standarder för öppen källinformation.",
      articleReaderGuideAiFirst: "AI-FIRST dubbelpassgranskning", articleReaderGuideAiFirstDesc: "Varje artikel genomgår minst två kompletta analyspass — den andra iterationen reviderar och fördjupar den första kritiskt, utan ytliga slutsatser.",
      articleReaderGuideSwot: "SWOT & riskbedömning", articleReaderGuideSwotDesc: "Politiska positioner utvärderas med strukturerade SWOT-ramverk och kvantitativ riskpoängsättning baserad på koalitionsdynamik, politisk volatilitet och narrativa risker.",
      articleReaderGuideTraceable: "Fullt spårbara artefakter", articleReaderGuideTraceableDesc: "Varje påstående länkar till en granskningsbar analysartefakt på GitHub — läsare kan verifiera alla påståenden genom att följa källlänkarna.",
      articleReaderGuideMoreMethodologies: "Utforska hela metodbiblioteket",
      articleEnglishCoverageHeading: "Detaljerad analys (på engelska)",
      articleEnglishCoverageNote: "Det fullständiga analysmaterialet nedan — koalitionsmatematik, framåtblickande indikatorer, riskbedömning, SWOT, hotanalys, källor och mer — är för närvarande endast tillgängligt på engelska. Översättning av dessa avsnitt pågår och kompletteras vid nästa news-translate-körning.",
    },
  },
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

