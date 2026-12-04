/**
 * @module Infrastructure/PoliticalIntelligence/I18n/ArtifactI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Per-artifact title i18n + generic catalog description fallback
 *
 * @description
 * Owns the artifact-filename → localised title mapping (`ARTIFACT_TITLE_I18N`)
 * + the per-library localised name (`LIBRARY_NAME_I18N`) + the lookup
 * helpers `artifactTitle`, `prettifyMarkdownTitle`, `localisedCatalogDescription`.
 *
 * Round-6 split: extracted from `scripts/generate-political-intelligence.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';

import { aliasGroupFor } from '../../render-lib/aggregator/order.js';
import { METHODOLOGY_DESC_I18N } from './methodology-i18n.js';
import { TEMPLATE_DESC_I18N, TEMPLATE_GENERIC_DESC_I18N } from './template-i18n.js';

/** Compact alias for "translation map keyed by Language". */
export type LangMap = Record<Language, string>;

export const ARTIFACT_TITLE_I18N: Record<string, LangMap> = {
  'executive-brief.md': {
    en: 'Executive Brief', sv: 'Chefsbriefing',
  },
  'risk-assessment.md': {
    en: 'Risk Assessment', sv: 'Riskbedömning',
  },
  'swot-analysis.md': {
    en: 'SWOT Analysis', sv: 'SWOT-analys',
  },
  'stakeholder-map.md': {
    en: 'Stakeholder Map', sv: 'Intressentkarta',
  },
  'threat-analysis.md': {
    en: 'Threat Analysis', sv: 'Hotanalys',
  },
  'scenario-planning.md': {
    en: 'Scenario Planning', sv: 'Scenarioplanering',
  },
  'behavioral-analysis.md': {
    en: 'Behavioural Analysis', sv: 'Beteendeanalys',
  },
  'synthesis.md': {
    en: 'Synthesis', sv: 'Syntes',
  },
  'timeline.md': {
    en: 'Timeline', sv: 'Tidslinje',
  },
  'classification-results.json': {
    en: 'Classification Results', sv: 'Klassificeringsresultat',
  },
  'economic-data.json': {
    en: 'Economic Data', sv: 'Ekonomisk data',
  },
  'README.md': {
    en: 'README', sv: 'Läs mig',
  },
  'synthesis-summary.md': {
    en: 'Synthesis Summary', sv: 'Syntessammanfattning',
  },
  'intelligence-assessment.md': {
    en: 'Intelligence Assessment', sv: 'Underrättelsebedömning',
  },
  'significance-scoring.md': {
    en: 'Significance Scoring', sv: 'Betydelsepoängsättning',
  },
  'stakeholder-perspectives.md': {
    en: 'Stakeholder Perspectives', sv: 'Intressentperspektiv',
  },
  'coalition-mathematics.md': {
    en: 'Coalition Mathematics', sv: 'Koalitionsmatematik',
  },
  'voter-segmentation.md': {
    en: 'Voter Segmentation', sv: 'Väljaranalys',
  },
  'forward-indicators.md': {
    en: 'Forward Indicators', sv: 'Framåtblickande indikatorer',
  },
  'scenario-analysis.md': {
    en: 'Scenario Analysis', sv: 'Scenarioanalys',
  },
  'election-2026-analysis.md': {
    en: 'Election 2026 Analysis', sv: 'Valanalys 2026',
  },
  'historical-parallels.md': {
    en: 'Historical Parallels', sv: 'Historiska paralleller',
  },
  'comparative-international.md': {
    en: 'Comparative International', sv: 'Internationell jämförelse',
  },
  'implementation-feasibility.md': {
    en: 'Implementation Feasibility', sv: 'Genomförbarhet',
  },
  'media-framing-analysis.md': {
    en: 'Media Framing Analysis', sv: 'Medieramanalys',
  },
  'devils-advocate.md': {
    en: "Devil's Advocate", sv: 'Djävulens advokat',
  },
  'classification-results.md': {
    en: 'Classification Results', sv: 'Klassificeringsresultat',
  },
  'cross-reference-map.md': {
    en: 'Cross-Reference Map', sv: 'Korsreferenskarta',
  },
  'methodology-reflection.md': {
    en: 'Methodology Reflection', sv: 'Metodreflektion',
  },
  'data-download-manifest.md': {
    en: 'Data Download Manifest', sv: 'Datanedladdningsmanifest',
  },
  'pir-status.json': {
    en: 'PIR Status', sv: 'PIR-status',
  },
};

/**
 * Icon mapping for known analysis artifacts.
 * Falls back to a default icon for unknown files.
 */
export const ARTIFACT_ICON: Record<string, string> = {
  'executive-brief.md': '📊',
  'synthesis-summary.md': '🧠',
  'intelligence-assessment.md': '🎯',
  'significance-scoring.md': '📈',
  'classification-results.md': '🏷️',
  'classification-results.json': '🏷️',
  'swot-analysis.md': '🧮',
  'risk-assessment.md': '⚠️',
  'threat-analysis.md': '🛡️',
  'stakeholder-perspectives.md': '👥',
  'stakeholder-map.md': '👥',
  'data-download-manifest.md': '📦',
  'cross-reference-map.md': '🔀',
  'scenario-analysis.md': '🔮',
  'scenario-planning.md': '🔮',
  'comparative-international.md': '🌍',
  'devils-advocate.md': '😈',
  'methodology-reflection.md': '🔬',
  'election-2026-analysis.md': '🗳️',
  'voter-segmentation.md': '📋',
  'coalition-mathematics.md': '🔢',
  'historical-parallels.md': '📜',
  'forward-indicators.md': '🔭',
  'media-framing-analysis.md': '📰',
  'implementation-feasibility.md': '⚙️',
  'behavioral-analysis.md': '🧩',
  'synthesis.md': '🧠',
  'timeline.md': '⏱️',
  'economic-data.json': '💹',
  'pir-status.json': '📡',
  'README.md': '📘',
};

/**
 * Resolve an artifact lookup key by walking the alias group: returns the
 * first member of the group present in `map`. Falls back to the input
 * filename when no alias is registered. Used to make the i18n title and
 * icon maps alias-aware so adding a new alias filename to
 * {@link FILENAME_ALIASES} does not require duplicating its entry in
 * every i18n table.
 */
function aliasLookupKey<T>(file: string, map: Record<string, T>): string {
  if (file in map) return file;
  const aliases = aliasGroupFor(file);
  if (!aliases) return file;
  for (const alias of aliases) {
    if (alias in map) return alias;
  }
  return file;
}

/** Return the icon for a given artifact filename (with document/ prefix fallback). */
export function artifactIcon(file: string): string {
  const baseName = file.replace(/^documents\//, '');
  const baseKey = aliasLookupKey(baseName, ARTIFACT_ICON);
  if (ARTIFACT_ICON[baseKey]) return ARTIFACT_ICON[baseKey];
  const fileKey = aliasLookupKey(file, ARTIFACT_ICON);
  if (ARTIFACT_ICON[fileKey]) return ARTIFACT_ICON[fileKey];
  if (file.endsWith('.json')) return '📄';
  if (file.startsWith('documents/') && file.endsWith('-analysis.md')) return '📑';
  if (file.startsWith('documents/')) return '📎';
  return '📝';
}

/** Generic library-display-name phrases, localised per language. */
export const LIBRARY_NAME_I18N: Record<'methodologies' | 'templates', LangMap> = {
  methodologies: {
    en: 'methodologies', sv: 'metoder',
  },
  templates: {
    en: 'templates', sv: 'mallar',
  },
};

/**
 * Convert a markdown / json filename to a Title-Case English title.
 * Pure string transform; English-only — used as cross-language fallback.
 */
export function prettifyMarkdownTitle(file: string): string {
  return file
    .replace(/\.md$/i, '')
    .replace(/\.json$/i, '')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Localised display title for an artifact filename. Falls back to alias-group sibling, then English prettify. */
export function artifactTitle(file: string, lang: Language): string {
  const key = aliasLookupKey(file, ARTIFACT_TITLE_I18N);
  return ARTIFACT_TITLE_I18N[key]?.[lang]
      ?? ARTIFACT_TITLE_I18N[key]?.en
      ?? prettifyMarkdownTitle(file);
}

/**
 * Localised description for a methodology/template artifact filename.
 * For templates, falls back to a generic localised pattern; for
 * methodologies, falls back to the canonical English description so
 * we never leave blanks in any UI.
 */
export function localisedCatalogDescription(
  file: string,
  lang: Language,
  library: 'methodologies' | 'templates',
  englishFallback: string,
): string {
  const map = library === 'methodologies' ? METHODOLOGY_DESC_I18N : TEMPLATE_DESC_I18N;
  const hit = map[file]?.[lang];
  if (hit) return hit;
  if (library === 'templates') {
    const pattern = TEMPLATE_GENERIC_DESC_I18N[lang] ?? TEMPLATE_GENERIC_DESC_I18N.en;
    const title = artifactTitle(file, lang);
    const libName = LIBRARY_NAME_I18N.templates[lang] ?? LIBRARY_NAME_I18N.templates.en;
    return pattern.replace('%t', title).replace('%l', libName);
  }
  return englishFallback;
}
