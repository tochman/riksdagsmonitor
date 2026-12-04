/**
 * @module Infrastructure/PoliticalIntelligence/I18n/StreamI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Stream metadata, names, descriptions + helpers (14 languages)
 *
 * @description
 * Owns the workflow-stream (propositions / motions / committeeReports /
 * realtime-HHMM …) bounded context: icons, English canonical descriptions,
 * per-language display names + descriptions, plus the helpers
 * `prettifyStream`, `streamIcon`, `streamDisplayName`, `streamDescription`.
 *
 * Round-6 split: extracted from `scripts/generate-political-intelligence.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';

export const STREAM_META: Record<string, { icon: string; description: string }> = {
  propositions: { icon: '📜', description: 'Government propositions (bills tabled by the Cabinet).' },
  motions: { icon: '✍️', description: 'Member motions (bills and proposals introduced by MPs).' },
  interpellations: { icon: '❓', description: 'Interpellations — formal ministerial questions and responses.' },
  committeeReports: { icon: '🏛️', description: 'Parliamentary committee reports (betänkanden) and recommendations.' },
  'committee-reports': { icon: '🏛️', description: 'Parliamentary committee reports (betänkanden) and recommendations.' },
  'evening-analysis': { icon: '🌙', description: 'Evening analysis synthesising the day\'s parliamentary and government developments.' },
  'deep-inspection': { icon: '🔬', description: 'Deep inspection — long-form structured analysis of a focused topic.' },
  'week-ahead': { icon: '📅', description: 'Week-ahead prospective coverage of scheduled parliamentary activity.' },
  'month-ahead': { icon: '📆', description: 'Month-ahead forward-looking intelligence covering scheduled activity.' },
  'weekly-review': { icon: '🗓️', description: 'Weekly review synthesising the week\'s political and legislative developments.' },
  'monthly-review': { icon: '📊', description: 'Monthly review synthesising the month\'s political and legislative developments.' },
  'breaking-news': { icon: '🚨', description: 'Breaking-news intelligence products generated in response to significant events.' },
};

// ---------------------------------------------------------------------------
// Per-language description overlays — every stream, methodology, template, and
// artifact filename has a concise localised description for all 14 supported
// languages. Helpers fall back to English when a specific key/lang is missing.
// ---------------------------------------------------------------------------

/** Per-language display name for each known stream slug. */

export const STREAM_NAME_I18N: Record<string, Record<Language, string>> = {
  propositions: {
    en: 'Propositions', sv: 'Propositioner',
  },
  motions: {
    en: 'Motions', sv: 'Motioner',
  },
  interpellations: {
    en: 'Interpellations', sv: 'Interpellationer',
  },
  committeeReports: {
    en: 'Committee Reports', sv: 'Betänkanden',
  },
  'committee-reports': {
    en: 'Committee Reports', sv: 'Betänkanden',
  },
  'evening-analysis': {
    en: 'Evening Analysis', sv: 'Kvällsanalys',
  },
  'deep-inspection': {
    en: 'Deep Inspection', sv: 'Djupgranskning',
  },
  'week-ahead': {
    en: 'Week Ahead', sv: 'Veckan framåt',
  },
  'month-ahead': {
    en: 'Month Ahead', sv: 'Månaden framåt',
  },
  'weekly-review': {
    en: 'Weekly Review', sv: 'Veckoöversikt',
  },
  'monthly-review': {
    en: 'Monthly Review', sv: 'Månadsöversikt',
  },
  'breaking-news': {
    en: 'Breaking News', sv: 'Senaste nytt',
  },
  documents: {
    en: 'Documents', sv: 'Dokument',
  },
};

/** Per-language description for each known stream slug. */
export const STREAM_DESC_I18N: Record<string, Record<Language, string>> = {
  propositions: {
    en: 'Government propositions (bills tabled by the Cabinet).',
    sv: 'Regeringens propositioner (lagförslag från regeringen).',
  },
  motions: {
    en: 'Member motions (bills and proposals introduced by MPs).',
    sv: 'Motioner (förslag från enskilda riksdagsledamöter).',
  },
  interpellations: {
    en: 'Interpellations — formal ministerial questions and responses.',
    sv: 'Interpellationer — formella ministerfrågor och svar.',
  },
  committeeReports: {
    en: 'Parliamentary committee reports (betänkanden) and recommendations.',
    sv: 'Riksdagens utskottsbetänkanden och rekommendationer.',
  },
  'committee-reports': {
    en: 'Parliamentary committee reports (betänkanden) and recommendations.',
    sv: 'Riksdagens utskottsbetänkanden och rekommendationer.',
  },
  'evening-analysis': {
    en: 'Evening analysis synthesising the day\'s parliamentary and government developments.',
    sv: 'Kvällsanalys som sammanfattar dagens händelser i riksdag och regering.',
  },
  'deep-inspection': {
    en: 'Deep inspection — long-form structured analysis of a focused topic.',
    sv: 'Djupgranskning — utförlig strukturerad analys av ett fokuserat ämne.',
  },
  'week-ahead': {
    en: 'Week-ahead prospective coverage of scheduled parliamentary activity.',
    sv: 'Prospektiv bevakning för kommande vecka i riksdagen.',
  },
  'month-ahead': {
    en: 'Month-ahead forward-looking intelligence covering scheduled activity.',
    sv: 'Framåtblickande underrättelser för kommande månad.',
  },
  'weekly-review': {
    en: 'Weekly review synthesising the week\'s political and legislative developments.',
    sv: 'Veckoöversikt som sammanfattar veckans politiska och lagstiftningsmässiga händelser.',
  },
  'monthly-review': {
    en: 'Monthly review synthesising the month\'s political and legislative developments.',
    sv: 'Månadsöversikt som sammanfattar månadens politiska och lagstiftningsmässiga händelser.',
  },
  'breaking-news': {
    en: 'Breaking-news intelligence products generated in response to significant events.',
    sv: 'Underrättelseprodukter som produceras direkt vid betydande händelser.',
  },
  documents: {
    en: 'Raw source documents and supporting materials for this stream.',
    sv: 'Källdokument och stödmaterial som ligger till grund för strömmen.',
  },
};

/** Per-language realtime description template. */
export const REALTIME_DESC_I18N: Record<Language, string> = {
  en: 'Realtime snapshot capturing the parliamentary and government state at a specific time.',
  sv: 'Realtidssnapshot som fångar riksdagens och regeringens tillstånd vid en specifik tid.',
};

/** Generic fallback for unknown streams, keyed by language. The "%s" placeholder
 *  is replaced by the prettified stream name. */
export const STREAM_GENERIC_DESC_I18N: Record<Language, string> = {
  en: 'Analytical content stream: %s.',
  sv: 'Analytisk innehållsström: %s.',
};

// ---------------------------------------------------------------------------
// Localised descriptions for every methodology file, template file and
// recurring artifact filename. Entries fall back to the English META
// description when a specific key/lang combination is missing.
// ---------------------------------------------------------------------------

/**
 * Convert `propositions` → `Propositions`, `committee_reports` → `Committee Reports`.
 * Pure string transform; English-only — used as the cross-language fallback.
 */
export function prettifyStream(name: string): string {
  return name
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Pick the icon for a stream. Falls back to bucket-specific icons for
 * realtime / morning / midday / evening cycle prefixes, then to a generic
 * package icon.
 */
export function streamIcon(name: string): string {
  if (STREAM_META[name]) return STREAM_META[name].icon;
  if (name === 'documents') return '📂';
  if (name.startsWith('realtime-')) return '⏱️';
  if (name.startsWith('morning-')) return '🌅';
  if (name.startsWith('midday-')) return '🕛';
  if (name.startsWith('evening-')) return '🌙';
  return '📦';
}

/** Localised stream display name (falls back to English prettify). */
export function streamDisplayName(name: string, lang: Language): string {
  const hit = STREAM_NAME_I18N[name]?.[lang];
  if (hit) return hit;
  const match = name.match(/^realtime-(\d{2})(\d{2})$/);
  if (match) {
    const base = STREAM_NAME_I18N['breaking-news']?.[lang] ?? 'Realtime';
    return `${lang === 'en' ? 'Realtime' : base.replace(/breaking[-\s]?news?/i, 'Realtime')} ${match[1]}:${match[2]}`;
  }
  return prettifyStream(name);
}

/** Localised stream description. Falls back through realtime → generic. */
export function streamDescription(name: string, lang: Language): string {
  const hit = STREAM_DESC_I18N[name]?.[lang];
  if (hit) return hit;
  if (name.startsWith('realtime-')) return REALTIME_DESC_I18N[lang];
  const generic = STREAM_GENERIC_DESC_I18N[lang] ?? STREAM_GENERIC_DESC_I18N.en;
  return generic.replace('%s', streamDisplayName(name, lang));
}
