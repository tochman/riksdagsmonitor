/**
 * @module Infrastructure/RenderLib/Aggregator/Seo/SvKeywordMappings
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Swedish institutional keyword expansion tables
 *
 * @description
 * Two static tables that expand the universal-entity keyword stream with
 * SERP-friendly synonyms specific to the Swedish institutional landscape:
 *
 *  1. {@link AGENCY_ACRONYM_MAP} — bidirectional full-name ↔ acronym table
 *     for the high-value Swedish agencies that appear in briefs. The
 *     full name (Försäkringskassan) is the natural lemma in prose, but
 *     end-users frequently search by acronym (FK), so emitting both forms
 *     widens our SERP surface. Both directions are emitted: if the brief
 *     mentions only "Försäkringskassan", the keyword stream gets both
 *     "Försäkringskassan" and "FK"; if the brief mentions only "FK",
 *     both still surface.
 *
 *  2. {@link COMMITTEE_DOMAIN_MAP} — committee code → policy-domain word
 *     mapping. Riksdag committee codes (JuU, FiU, AU, …) are highly
 *     specific identifiers but are opaque to non-Swedish-speaking
 *     readers and SERP crawlers. Pairing each code with its policy
 *     domain ("JuU" + "Justice") gives multilingual SERPs a topic
 *     handle without sacrificing the precise admin identifier.
 *
 * Both tables are **pure data** — no side effects, no I/O. The expansion
 * is wired into the keyword pipeline via {@link buildArticleKeywords}
 * in `article-seo.ts`, which takes the flattened brief-entity array and
 * returns an extended array with synonyms appended **after** the original
 * entities so the relative priority order is preserved (more specific
 * signal first).
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../../../types/language.js';

/**
 * Bidirectional mapping between Swedish agency canonical names and their
 * commonly used acronyms. Used to widen the keyword set so a brief that
 * mentions only "Försäkringskassan" still surfaces "FK" on SERP queries
 * (and vice versa).
 *
 * Ordering reflects rough volume of brief appearances (most-mentioned
 * first) — useful for the eventual cap if the keyword budget tightens.
 */
export const AGENCY_ACRONYM_MAP: ReadonlyArray<readonly [string, string]> = [
  ['Försäkringskassan', 'FK'],
  ['Skatteverket', 'SKV'],
  ['Polismyndigheten', 'POM'],
  ['Migrationsverket', 'MIG'],
  ['Säkerhetspolisen', 'SÄPO'],
  ['Trafikverket', 'TRV'],
  ['Arbetsförmedlingen', 'AF'],
  ['Tullverket', 'TUL'],
  ['Kriminalvården', 'KRIM'],
  ['Domstolsverket', 'DV'],
  ['Pensionsmyndigheten', 'PM'],
  ['Kronofogdemyndigheten', 'KFM'],
  ['Konsumentverket', 'KOV'],
  ['Naturvårdsverket', 'NV'],
  ['Energimyndigheten', 'STEM'],
] as const;

/**
 * Build the lookup map (lowercased key → canonical pair) once at module
 * load. Both directions are present so a lookup with either the full
 * name or the acronym returns the other form.
 */
const AGENCY_LOOKUP: ReadonlyMap<string, readonly [string, string]> = (() => {
  const m = new Map<string, readonly [string, string]>();
  for (const pair of AGENCY_ACRONYM_MAP) {
    m.set(pair[0].toLowerCase(), pair);
    m.set(pair[1].toLowerCase(), pair);
  }
  return m;
})();

/**
 * For each known agency canonical form or acronym mentioned in `entities`,
 * emit the corresponding alternate form. Used to expand the keyword stream
 * so both prose-form and short-form searches resolve the same article.
 *
 * The output preserves input order and never duplicates an entity that's
 * already in the input set.
 *
 * @example
 *   expandAgencyAcronyms(['Försäkringskassan', 'reform'])
 *   // → ['FK']  (input already has the full form; emit acronym only)
 */
export function expandAgencyAcronyms(entities: readonly string[]): string[] {
  const seen = new Set(entities.map((e) => e.toLowerCase()));
  const out: string[] = [];
  for (const entity of entities) {
    const pair = AGENCY_LOOKUP.get(entity.toLowerCase());
    if (!pair) continue;
    // Emit whichever side of the pair is NOT already in the entity set.
    const altForm = pair[0].toLowerCase() === entity.toLowerCase() ? pair[1] : pair[0];
    if (!seen.has(altForm.toLowerCase())) {
      out.push(altForm);
      seen.add(altForm.toLowerCase());
    }
  }
  return out;
}

/**
 * Per-language policy-domain word for each Riksdag committee code. The
 * value is the canonical lemma in that language (lowercased or proper
 * noun as natural for that script).
 *
 * Source: each row corresponds to one of `RIKSDAG_COMMITTEE_CODES` in
 * `brief-extractor.ts`. The domain word is the English-language category
 * label used by the Riksdag's own metadata for that committee's remit.
 *
 * NOTE: For CJK / RTL languages, the lemma is in the target script so it
 * actually matches local searches; for Latin scripts, we use the natural
 * lemma in that language. Empty string means "no localized form, fall
 * back to English" — currently empty only where the translation would be
 * a transliteration with no SEO value.
 */
export const COMMITTEE_DOMAIN_MAP: Readonly<Record<string, Readonly<Record<Language, string>>>> = {
  AU: { en: 'Labour Market', sv: 'arbetsmarknad' },
  CU: { en: 'Civil Affairs', sv: 'civilrätt' },
  EU: { en: 'European Affairs', sv: 'EU-frågor' },
  FiU: { en: 'Finance', sv: 'finans' },
  FöU: { en: 'Defence', sv: 'försvar' },
  JuU: { en: 'Justice', sv: 'rättsväsen' },
  KU: { en: 'Constitution', sv: 'konstitution' },
  KrU: { en: 'Culture', sv: 'kultur' },
  MJU: { en: 'Environment', sv: 'miljö' },
  NU: { en: 'Industry', sv: 'näringsliv' },
  RU: { en: 'Procedural', sv: 'riksdagsförvaltning' },
  SfU: { en: 'Social Insurance', sv: 'socialförsäkring' },
  SkU: { en: 'Taxation', sv: 'skatt' },
  SoU: { en: 'Social Affairs', sv: 'socialfrågor' },
  TU: { en: 'Transport', sv: 'trafik' },
  UU: { en: 'Foreign Affairs', sv: 'utrikes' },
  UbU: { en: 'Education', sv: 'utbildning' },
  UFöU: { en: 'Foreign Defence', sv: 'utrikes- och försvar' },
};

/**
 * For each committee code in `codes`, emit the domain word in the
 * target language. Codes that aren't in the map (or whose domain word
 * is empty for that language) are silently skipped.
 *
 * Output is de-duplicated and preserves input order.
 */
export function expandCommitteeDomains(codes: readonly string[], lang: Language): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const code of codes) {
    const row = COMMITTEE_DOMAIN_MAP[code];
    if (!row) continue;
    const domain = row[lang];
    if (!domain) continue;
    const key = domain.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(domain);
  }
  return out;
}
