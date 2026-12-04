/**
 * @module generate-news-indexes/template/i18n
 * @description Localised label bundles + helpers for the news-index template.
 *
 * The label tables live here (not in `../constants.ts`) so we don't need to
 * synchronously migrate the `LanguageConfig.i18n` interface and every entry.
 * Each helper falls back to English when a language is missing.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';

/** Localised "Clear filters" label per language. */
export const CLEAR_FILTERS_LABELS: Readonly<Record<string, string>> = {
  en: 'Clear filters',
  sv: 'Rensa filter',
};

/** Localised recency-badge labels (today / this-week / this-month). */
export const RECENCY_LABELS: Readonly<Record<string, Readonly<Record<'today' | 'this-week' | 'this-month', string>>>> = {
  en: { 'today': 'Today', 'this-week': 'This week', 'this-month': 'This month' },
  sv: { 'today': 'Idag', 'this-week': 'Denna vecka', 'this-month': 'Denna månad' },
};

/** Localised hero-metric labels (articles / languages / latest / pipeline). */
export const HERO_METRIC_LABELS: Readonly<Record<string, Readonly<Record<'articles' | 'languages' | 'latest' | 'pipeline', string>>>> = {
  en: { articles: 'Articles indexed', languages: 'Languages', latest: 'Latest update', pipeline: 'Agentic newsroom' },
  sv: { articles: 'Indexerade artiklar', languages: 'Språk', latest: 'Senaste uppdatering', pipeline: 'Agentbaserad redaktion' },
};

/** Resolve the localised "Clear filters" label for the given language. */
export function localizeClearFilters(langKey: string): string {
  return CLEAR_FILTERS_LABELS[langKey] ?? CLEAR_FILTERS_LABELS.en!;
}

/** Build the localised recency label map (today / this-week / this-month). */
export function buildRecencyLabels(langKey: string): Record<string, string> {
  const map = RECENCY_LABELS[langKey] ?? RECENCY_LABELS.en!;
  return {
    'today': map['today'],
    'this-week': map['this-week'],
    'this-month': map['this-month'],
  };
}

/** Resolve the localised hero-metric labels (with EN fallback). */
export function heroMetricLabels(langKey: string): Readonly<Record<'articles' | 'languages' | 'latest' | 'pipeline', string>> {
  return HERO_METRIC_LABELS[langKey] ?? HERO_METRIC_LABELS.en!;
}

/** Map a news-index `langKey` to a `Language` accepted by `buildChrome`. */
export function toChromeLang(langKey: string): Language {
  return langKey as Language;
}

/** Map a CLDR-style code to its canonical BCP-47 equivalent (no → nb). */
export function toBcp47(code: string | undefined, fallback: string): string {
  if (!code) return fallback;
  return code === 'no' ? 'nb' : code;
}
