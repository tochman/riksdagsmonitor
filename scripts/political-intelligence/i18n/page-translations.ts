/**
 * @module Infrastructure/PoliticalIntelligence/I18n/PageTranslations
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Per-language UI strings for the political-intelligence page (14 languages)
 *
 * @description
 * Pure data module — exports `PI_TRANSLATIONS` and the matching
 * `PiTranslations` shape. Zero filesystem access, zero side effects.
 *
 * Round-6 split: extracted from the 2289-LOC monolith
 * `scripts/generate-political-intelligence.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';

export interface PiTranslations {
  readonly title: string;
  readonly subtitle: string;
  readonly intro: string;
  readonly metaDescription: string;
  readonly metaKeywords: string;
  readonly quickJumpTo: string;
  readonly methodologies: string;
  readonly methodologiesDesc: string;
  readonly templates: string;
  readonly templatesDesc: string;
  readonly dailyArtifacts: string;
  readonly dailyArtifactsDesc: string;
  readonly openOnGithub: string;
  readonly browseDirectoryOnGithub: string;
  readonly browseAllDays: string;
  readonly artifacts: string;
  readonly stream: string;
  readonly home: string;
  readonly sitemap: string;
  readonly recentDays: string;
  readonly olderDays: string;
  readonly showMore: string;
  readonly backToTop: string;
  /** Label for the expandable artifact listing under each stream. */
  readonly expandArtifacts: string;
  /** Accessible label e.g. "N artifacts in stream" */
  readonly artifactsLabel: string;
  /** Link label for opening the documents/ subfolder */
  readonly documentsFolder: string;
  /** Short generic description for per-document analysis artifacts (e.g. hd01au11-analysis.md). */
  readonly documentAnalysisDesc: string;
  /** Short generic description for per-document raw JSON artifacts. */
  readonly documentJsonDesc: string;
  /** Generic word "Analysis" used in generated artifact titles. */
  readonly analysisWord: string;
  /** Generic word "Data" used in generated artifact titles (for .json artifacts). */
  readonly dataWord: string;
  /** Other-language switcher heading. */
  readonly otherLanguages: string;
  /** Skip-link anchor label. */
  readonly skipToMain: string;
}

export const PI_TRANSLATIONS: Record<Language, PiTranslations> = {
  en: {
    title: 'Political Intelligence',
    subtitle: 'Methodologies, templates, and the full daily analytical output of Riksdagsmonitor',
    intro: 'Riksdagsmonitor produces evidence-based political intelligence for the Swedish Parliament and Government using a disciplined analytical framework. This index exposes the complete methodology library, the reusable analysis templates, and every daily intelligence artifact — each linked back to GitHub for full auditability.',
    metaDescription: 'Complete index of Riksdagsmonitor political intelligence assets: methodologies, analysis templates, and daily artifacts covering the Swedish Parliament and Government.',
    metaKeywords: 'political intelligence, Riksdagsmonitor, OSINT, analysis methodologies, analysis templates, Swedish Parliament, Riksdagen, political analysis, intelligence framework',
    quickJumpTo: 'Quick Jump To',
    methodologies: 'Methodologies',
    methodologiesDesc: 'Canonical frameworks that govern every analysis produced on the platform — from AI-driven protocols and political-risk scoring to threat, SWOT, and reference-quality standards.',
    templates: 'Analysis Templates',
    templatesDesc: 'Structured output templates used by every agentic workflow to guarantee consistent, Mermaid-rich, confidence-labeled intelligence products.',
    dailyArtifacts: 'Daily Analysis Artifacts',
    dailyArtifactsDesc: 'Every artifact published under analysis/daily/, grouped by date and content stream (propositions, motions, interpellations, committee reports, evening analysis, realtime snapshots, deep inspections, and more).',
    openOnGithub: 'Open on GitHub',
    browseDirectoryOnGithub: 'Browse the full directory on GitHub',
    browseAllDays: 'Browse every analysis day on GitHub',
    artifacts: 'artifacts',
    stream: 'stream',
    home: 'Home',
    sitemap: 'Sitemap',
    recentDays: 'Most recent analysis days',
    olderDays: 'Earlier analysis days',
    showMore: 'Show more',
    backToTop: 'Back to top',
    expandArtifacts: 'Show individual artifacts',
    artifactsLabel: 'artifacts in this stream',
    documentsFolder: 'Source documents',
    documentAnalysisDesc: 'Per-document intelligence analysis with structured metadata and Mermaid visualisations.',
    documentJsonDesc: 'Structured JSON payload extracted from the source parliamentary document.',
    analysisWord: 'Analysis',
    dataWord: 'Data',
    otherLanguages: 'Read this page in another language',
    skipToMain: 'Skip to main content',
  },
  sv: {
    title: 'Politisk underrättelse',
    subtitle: 'Metoder, mallar och Riksdagsmonitors fullständiga dagliga analysunderlag',
    intro: 'Riksdagsmonitor producerar evidensbaserad politisk underrättelse om Sveriges riksdag och regering enligt ett strikt analytiskt ramverk. Detta index visar hela metodbiblioteket, de återanvändbara analysmallarna och varje dagligt underrättelseartifakt — alla länkade till GitHub för full spårbarhet.',
    metaDescription: 'Komplett index över Riksdagsmonitors politiska underrättelsetillgångar: metoder, analysmallar och dagliga artifakter om Sveriges riksdag och regering.',
    metaKeywords: 'politisk underrättelse, Riksdagsmonitor, OSINT, analysmetoder, analysmallar, riksdagen, Sveriges riksdag, politisk analys, underrättelseramverk',
    quickJumpTo: 'Snabbnavigering',
    methodologies: 'Metoder',
    methodologiesDesc: 'Kanoniska ramverk som styr varje analys på plattformen — från AI-drivna protokoll och politisk riskbedömning till hot-, SWOT- och referenskvalitetsstandarder.',
    templates: 'Analysmallar',
    templatesDesc: 'Strukturerade outputmallar som används av varje agentiskt arbetsflöde för att garantera konsekventa, Mermaid-rika och förtroendemärkta underrättelseprodukter.',
    dailyArtifacts: 'Dagliga analysartefakter',
    dailyArtifactsDesc: 'Varje artefakt som publiceras under analysis/daily/, grupperad efter datum och innehållsström (propositioner, motioner, interpellationer, betänkanden, kvällsanalyser, realtidsavbildningar, djupgranskningar m.fl.).',
    openOnGithub: 'Öppna på GitHub',
    browseDirectoryOnGithub: 'Bläddra i hela katalogen på GitHub',
    browseAllDays: 'Bläddra i alla analysdagar på GitHub',
    artifacts: 'artefakter',
    stream: 'ström',
    home: 'Hem',
    sitemap: 'Webbplatskarta',
    recentDays: 'Senaste analysdagarna',
    olderDays: 'Tidigare analysdagar',
    showMore: 'Visa fler',
    backToTop: 'Tillbaka till toppen',
    expandArtifacts: 'Visa enskilda artefakter',
    artifactsLabel: 'artefakter i strömmen',
    documentsFolder: 'Källdokument',
    documentAnalysisDesc: 'Underrättelseanalys per dokument med strukturerad metadata och Mermaid-visualiseringar.',
    documentJsonDesc: 'Strukturerad JSON-fil extraherad från det ursprungliga riksdagsdokumentet.',
    analysisWord: 'Analys',
    dataWord: 'Data',
    otherLanguages: 'Läs sidan på ett annat språk',
    skipToMain: 'Hoppa till huvudinnehållet',
  },
};

// ---------------------------------------------------------------------------
// Heuristic icon + description lookup for methodologies & templates
// ---------------------------------------------------------------------------

