/**
 * @module Infrastructure/RenderLib/ArticleTypeI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Per-language labels for the article-type eyebrow string
 *
 * @description
 * The article-type label ("Propositions", "Motions", "Committee Reports" …)
 * is rendered at the top of every news article inside the
 * `<p class="rm-article-eyebrow">` element. Without this map every
 * non-English article still showed the English label because
 * `analysis/article-types.json` only carries a single English `label`
 * field per type.
 *
 * This module provides a per-language label map for all 15 registry
 * types plus the 5 legacy fallback IDs handled by `inferArticleType`,
 * so the eyebrow renders in the correct language across the full
 * 14-language matrix. When a translation is missing for a given
 * (typeId, lang) pair the helper falls back to the registry's English
 * label, which guarantees no article ever renders an empty eyebrow.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../types/language.js';

/** Compact alias for "translation map keyed by Language". */
type LangMap = Record<Language, string>;

/**
 * Per-language labels for every article type emitted by the news pipeline.
 * Keys are the registry `id` field (or a legacy fallback ID handled by
 * `inferArticleType`). Values cover all 14 languages.
 */
export const ARTICLE_TYPE_LABEL_I18N: Record<string, LangMap> = {
  // ── Family A: single-type (lookback) ────────────────────────────────
  propositions: {
    en: 'Propositions', sv: 'Propositioner',
  },
  motions: {
    en: 'Motions', sv: 'Motioner',
  },
  'committee-reports': {
    en: 'Committee Reports', sv: 'Utskottsbetänkanden',
  },
  interpellations: {
    en: 'Interpellations', sv: 'Interpellationer',
  },
  'realtime-monitor': {
    en: 'Realtime Monitor', sv: 'Realtidsövervakning',
  },
  'evening-analysis': {
    en: 'Evening Analysis', sv: 'Kvällsanalys',
  },

  // ── Family B: long-horizon-forecast ─────────────────────────────────
  'week-ahead': {
    en: 'Week Ahead', sv: 'Veckan framåt',
  },
  'month-ahead': {
    en: 'Month Ahead', sv: 'Månaden framåt',
  },
  'quarter-ahead': {
    en: 'Quarter Ahead', sv: 'Kvartalet framåt',
  },
  'year-ahead': {
    en: 'Year Ahead', sv: 'Året framåt',
  },
  'election-cycle': {
    en: 'Election Cycle', sv: 'Mandatperiod',
  },

  // ── Family C: tier-c-aggregation ────────────────────────────────────
  'weekly-review': {
    en: 'Weekly Review', sv: 'Veckorapport',
  },
  'monthly-review': {
    en: 'Monthly Review', sv: 'Månadsrapport',
  },
  'tido-2022': {
    en: 'Tidö Mandate (2022–2026)', sv: 'Tidömandatet (2022–2026)',
  },
  'post-2026': {
    en: 'Post-2026 Mandate (2026–2030)', sv: 'Mandatperioden efter 2026 (2026–2030)',
  },

  // ── Legacy fallbacks (handled by inferArticleType) ──────────────────
  'deep-inspection': {
    en: 'Deep Inspection', sv: 'Djupgranskning',
  },
  realtime: {
    en: 'Realtime Pulse', sv: 'Realtidspuls',
  },
  'realtime-pulse': {
    en: 'Realtime Pulse', sv: 'Realtidspuls',
  },
  breaking: {
    en: 'Breaking Intelligence', sv: 'Akut underrättelse',
  },
  'parliament-agenda': {
    en: 'Parliament Agenda', sv: 'Riksdagens dagordning',
  },

  // ── Generic fallback for unrecognised types ─────────────────────────
  'political-intelligence': {
    en: 'Political Intelligence', sv: 'Politisk underrättelse',
  },
};

/**
 * Per-type emoji icons rendered alongside the localised eyebrow label.
 *
 * Icons are intentionally **language-neutral** (no glyph variation
 * across the 14-language matrix) — emoji are Unicode and render
 * consistently in every locale's `<html lang>`. The single
 * `articleTypeIcon()` helper falls back to the generic 🔍 magnifying
 * glass — the previous shared icon — for any type not registered here,
 * which guarantees no article ever renders an empty eyebrow even for
 * newly added registry types not yet covered.
 *
 * The icon is rendered inside `<span class="rm-icon" aria-hidden="true">`
 * (see `article.ts:328`) so screen readers ignore it — the localised
 * label that follows carries the semantic meaning.
 */
export const ARTICLE_TYPE_ICON: Record<string, string> = {
  // Family A: single-type (lookback)
  propositions: '📜',
  motions: '✍️',
  'committee-reports': '📋',
  interpellations: '❓',
  'realtime-monitor': '📡',
  'evening-analysis': '🌙',
  // Family B: long-horizon-forecast
  'week-ahead': '📅',
  'month-ahead': '🗓️',
  'quarter-ahead': '📈',
  'year-ahead': '🎯',
  'election-cycle': '🗳️',
  // Family C: tier-c-aggregation
  'weekly-review': '📊',
  'monthly-review': '📉',
  'tido-2022': '🏛️',
  'post-2026': '🏛️',
  // Legacy fallbacks
  'deep-inspection': '🔬',
  realtime: '⚡',
  'realtime-pulse': '⚡',
  breaking: '🚨',
  'parliament-agenda': '📑',
  'political-intelligence': '🕵️',
};

/**
 * Look up the per-type emoji icon. Falls back to the generic 🔍 icon
 * (previously hard-coded in `article.ts`) so newly added registry types
 * never render an empty `<span class="rm-icon">`.
 */
export function articleTypeIcon(typeId: string): string {
  return ARTICLE_TYPE_ICON[typeId] ?? '🔍';
}

/**
 * Look up the localised eyebrow label for an article type.
 *
 * @param typeId  Article-type ID (registry `id` or legacy fallback).
 * @param lang    Target language code.
 * @param fallback English label to fall back to when no translation is
 *                registered for `(typeId, lang)`. Typically the registry's
 *                own English `label` field, which guarantees a non-empty
 *                eyebrow even for newly added types not yet covered here.
 * @returns       Localised label string.
 */
export function articleTypeLabel(typeId: string, lang: Language, fallback: string): string {
  const map = ARTICLE_TYPE_LABEL_I18N[typeId];
  return map?.[lang] ?? fallback;
}
