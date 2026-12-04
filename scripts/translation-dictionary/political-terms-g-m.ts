/**
 * @module Translation Dictionary — Political Terms (bucket g-m)
 * @category Intelligence Operations / Translation Tooling
 *
 * @description
 * Alphabet-bucket slice (Swedish lemma initial letter g-m) of
 * `POLITICAL_TERMS`. Split from the legacy single-file
 * `scripts/translation-dictionary-political-terms.ts` (737 lines) so a
 * single-term edit conflicts with only the small bucket file, not the
 * whole dictionary. Each entry is the same shape as before:
 * `[swedish_lemma, Record<Language, string>]`.
 *
 * Translation guides:
 *   - https://github.com/Hack23/homepage/blob/main/Swedish-Translation-Guide.md
 *   - https://github.com/Hack23/homepage/blob/main/Finnish-Translation-Guide.md
 *   - https://github.com/Hack23/homepage/blob/main/Korean-Translation-Guide.md
 *   - https://github.com/Hack23/homepage/blob/main/Spanish-Translation-Guide.md
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { PoliticalTerm } from './types.js';

export const POLITICAL_TERMS_G_M: ReadonlyArray<PoliticalTerm> = [
    [
      'granskning',
      {
        sv: 'granskning', en: 'review',
      },
    ],
    [
      'lagförslag',
      {
        sv: 'lagförslag', en: 'legislative proposal',
      },
    ],
    [
      'lagstiftning',
      {
        sv: 'lagstiftning', en: 'legislation',
      },
    ],
    [
      'kammaren',
      {
        sv: 'kammaren', en: 'the Chamber',
      },
    ],
    [
      'landsting',
      {
        sv: 'landsting', en: 'county council',
      },
    ],
    [
      'kommunalförbund',
      {
        sv: 'kommunalförbund', en: 'municipal federation',
      },
    ],
    [
      'kommun',
      {
        sv: 'kommun', en: 'municipality',
      },
    ],
    [
      'län',
      {
        sv: 'län', en: 'county',
      },
    ],
    [
      'landsbygd',
      {
        sv: 'landsbygd', en: 'rural area',
      },
    ],
    [
      'justitieombudsmannen',
      {
        sv: 'Justitieombudsmannen', en: 'Parliamentary Ombudsman',
      },
    ],
    [
      'myndigheten',
      {
        sv: 'myndigheten', en: 'the authority',
      },
    ],
    [
      'myndighet',
      {
        sv: 'myndighet', en: 'authority',
      },
    ],
    [
      'grundlag',
      {
        sv: 'grundlag', en: 'constitution',
      },
    ],
    [
      'infrastruktur',
      {
        sv: 'infrastruktur', en: 'infrastructure',
      },
    ],
    [
      'jordbruk',
      {
        sv: 'jordbruk', en: 'agriculture',
      },
    ],
    [
      'kultur',
      {
        sv: 'kultur', en: 'culture',
      },
    ],
    [
      'invandring',
      {
        sv: 'invandring', en: 'immigration',
      },
    ],
    [
      'integration',
      {
        sv: 'integration', en: 'integration',
      },
    ],
    [
      'jämställdhet',
      {
        sv: 'jämställdhet', en: 'gender equality',
      },
    ],
];
