/**
 * @module Translation Dictionary — Political Terms (bucket n-r)
 * @category Intelligence Operations / Translation Tooling
 *
 * @description
 * Alphabet-bucket slice (Swedish lemma initial letter n-r) of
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

export const POLITICAL_TERMS_N_R: ReadonlyArray<PoliticalTerm> = [
    [
      'nordiska rådet',
      {
        sv: 'Nordiska rådet', en: 'Nordic Council',
      },
    ],
    [
      'näringsliv',
      {
        sv: 'näringsliv', en: 'business',
      },
    ],
    [
      'offentlighetsprincipen',
      {
        sv: 'offentlighetsprincipen', en: 'principle of public access',
      },
    ],
    [
      'ordförandeskap',
      {
        sv: 'ordförandeskap', en: 'presidency',
      },
    ],
    [
      'pension',
      {
        sv: 'pension', en: 'pension',
      },
    ],
    [
      'protokoll',
      {
        sv: 'protokoll', en: 'minutes',
      },
    ],
    [
      'rambeslutet',
      {
        sv: 'rambeslutet', en: 'the framework decision',
      },
    ],
    [
      'region',
      {
        sv: 'region', en: 'region',
      },
    ],
    [
      'region',
      {
        sv: 'region', en: 'county council',
      },
    ],
    [
      'replik',
      {
        sv: 'replik', en: 'reply',
      },
    ],
    [
      'reservation',
      {
        sv: 'reservation', en: 'reservation',
      },
    ],
    [
      'riksbanken',
      {
        sv: 'Riksbanken', en: 'Swedish Central Bank',
      },
    ],
    [
      'riksdagsordningen',
      {
        sv: 'riksdagsordningen', en: 'the Riksdag Act',
      },
    ],
    [
      'riksgälden',
      {
        sv: 'riksgälden', en: 'Swedish National Debt Office',
      },
    ],
    [
      'riksrevisionen',
      {
        sv: 'Riksrevisionen', en: 'Swedish National Audit Office',
      },
    ],
    [
      'rättsväsende',
      {
        sv: 'rättsväsende', en: 'judiciary',
      },
    ],
];
