/**
 * @module Translation Dictionary — Political Terms (bucket s)
 * @category Intelligence Operations / Translation Tooling
 *
 * @description
 * Alphabet-bucket slice (Swedish lemma initial letter s) of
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

export const POLITICAL_TERMS_S: ReadonlyArray<PoliticalTerm> = [
    [
      'sakfråga',
      {
        sv: 'sakfråga', en: 'subject matter',
      },
    ],
    [
      'sammanträde',
      {
        sv: 'sammanträde', en: 'meeting',
      },
    ],
    [
      'skatteutgift',
      {
        sv: 'skatteutgift', en: 'tax expenditure',
      },
    ],
    [
      'skriftlig fråga',
      {
        sv: 'skriftlig fråga', en: 'written question',
      },
    ],
    [
      'socialförsäkring',
      {
        sv: 'socialförsäkring', en: 'social insurance',
      },
    ],
    [
      'socialpolitik',
      {
        sv: 'socialpolitik', en: 'social policy',
      },
    ],
    [
      'statsbudgeten',
      {
        sv: 'statsbudgeten', en: 'the central government budget',
      },
    ],
    [
      'statsråd',
      {
        sv: 'statsråd', en: 'cabinet minister',
      },
    ],
    [
      'statsrådet',
      {
        sv: 'statsrådet', en: 'the cabinet minister',
      },
    ],
    [
      'subsidiaritetsgranskning',
      {
        sv: 'subsidiaritetsgranskning', en: 'subsidiarity review',
      },
    ],
    [
      'svar',
      {
        sv: 'svar', en: 'answer',
      },
    ],
    [
      'säkerhetspolitik',
      {
        sv: 'säkerhetspolitik', en: 'security policy',
      },
    ],
];
