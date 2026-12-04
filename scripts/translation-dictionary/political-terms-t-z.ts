/**
 * @module Translation Dictionary — Political Terms (bucket t-z)
 * @category Intelligence Operations / Translation Tooling
 *
 * @description
 * Alphabet-bucket slice (Swedish lemma initial letter t-z) of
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

export const POLITICAL_TERMS_T_Z: ReadonlyArray<PoliticalTerm> = [
    [
      'yttrande',
      {
        sv: 'yttrande', en: 'opinion',
      },
    ],
    [
      'tillkännagivande',
      {
        sv: 'tillkännagivande', en: 'announcement',
      },
    ],
    [
      'utlåtande',
      {
        sv: 'utlåtande', en: 'statement',
      },
    ],
    [
      'talman',
      {
        sv: 'talman', en: 'Speaker',
      },
    ],
    [
      'vice talman',
      {
        sv: 'vice talman', en: 'Deputy Speaker',
      },
    ],
    [
      'utgiftsområde',
      {
        sv: 'utgiftsområde', en: 'expenditure area',
      },
    ],
    [
      'utgiftstak',
      {
        sv: 'utgiftstak', en: 'expenditure ceiling',
      },
    ],
    [
      'vårpropositionen',
      {
        sv: 'vårpropositionen', en: 'the Spring Fiscal Policy Bill',
      },
    ],
    [
      'valmyndigheten',
      {
        sv: 'Valmyndigheten', en: 'Swedish Election Authority',
      },
    ],
    [
      'tryckfrihet',
      {
        sv: 'tryckfrihet', en: 'freedom of the press',
      },
    ],
    [
      'yttrandefrihet',
      {
        sv: 'yttrandefrihet', en: 'freedom of expression',
      },
    ],
    [
      'transport',
      {
        sv: 'transport', en: 'transport',
      },
    ],
    [
      'utrikespolitik',
      {
        sv: 'utrikespolitik', en: 'foreign policy',
      },
    ],
];
