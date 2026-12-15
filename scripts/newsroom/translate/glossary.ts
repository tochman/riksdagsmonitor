/**
 * @module scripts/newsroom/translate/glossary
 * @description The glossary in the translator's instructions (BR1.2): the
 * three translation dictionaries and the Swedish section titles the site
 * uses. It never depends on the article, and its order is fixed, so the
 * cached part of the request stays the same from call to call.
 */

import { slug } from 'github-slugger';

import { AGGREGATION_ORDER, titleForArtifact } from '../../render-lib/aggregator/order.js';
import { localizedSectionTitle } from '../../render-lib/section-title-i18n.js';
import { COMMITTEE_NAME_TERMS } from '../../translation-dictionary-committee-names.js';
import { PARTY_NAME_TERMS } from '../../translation-dictionary-party-names.js';
import { POLITICAL_TERMS, type PoliticalTerm } from '../../translation-dictionary-political-terms.js';

/** One English term and every Swedish form it has. */
export interface GlossaryEntry {
  english: string;
  swedish: string[];
}

const DICTIONARY_TERMS: readonly PoliticalTerm[] = [...COMMITTEE_NAME_TERMS, ...PARTY_NAME_TERMS, ...POLITICAL_TERMS];

/** The dictionaries' terms, each English term once with all its Swedish forms, in dictionary order. */
export function buildGlossary(terms: readonly PoliticalTerm[] = DICTIONARY_TERMS): GlossaryEntry[] {
  const forms = new Map<string, string[]>();
  for (const [, { en, sv }] of terms) {
    const known = forms.get(en);
    if (known === undefined) forms.set(en, [sv]);
    else if (!known.includes(sv)) known.push(sv);
  }
  return [...forms].map(([english, swedish]) => ({ english, swedish }));
}

/** The Swedish title of a section slug, as the site writes it. */
function swedishSectionTitle(sectionSlug: string): string | undefined {
  return localizedSectionTitle(sectionSlug, 'sv');
}

/**
 * The titles the aggregator gives its own files, with their Swedish form. A
 * title is left out when it has none, or when the lookup fell back to the
 * English text.
 */
export function sectionTitleEntries(
  files: readonly string[] = AGGREGATION_ORDER,
  resolve: (sectionSlug: string) => string | undefined = swedishSectionTitle,
): GlossaryEntry[] {
  return [...new Set(files.map(titleForArtifact))].flatMap((english) => {
    const swedish = resolve(slug(english));
    return swedish === undefined || swedish === english ? [] : [{ english, swedish: [swedish] }];
  });
}

/** One line per English term, as `English = svenska / svenskt`. */
export function glossaryLines(entries: readonly GlossaryEntry[]): string {
  return entries.map(({ english, swedish }) => `${english} = ${swedish.join(' / ')}`).join('\n');
}

/** A heading inside a section, which the aggregator writes and the site has no translation of. */
const OTHER_HEADINGS: readonly GlossaryEntry[] = [{ english: 'What this helps you decide', swedish: ['Det här kan artikeln hjälpa dig att avgöra'] }];

/** The glossary as it stands in the instructions. */
export function glossaryText(): string {
  return `Terms:\n${glossaryLines(buildGlossary())}\n\nSection titles:\n${glossaryLines([...sectionTitleEntries(), ...OTHER_HEADINGS])}`;
}
