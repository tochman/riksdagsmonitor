/**
 * @module Translation Dictionary — Political Terms (bucket a-f)
 * @category Intelligence Operations / Translation Tooling
 *
 * @description
 * Alphabet-bucket slice (Swedish lemma initial letter a-f) of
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

export const POLITICAL_TERMS_A_F: ReadonlyArray<PoliticalTerm> = [
    [
      'anmälan',
      {
        sv: 'anmälan', en: 'notification',
      },
    ],
    [
      'besvarat',
      {
        sv: 'besvarat', en: 'answered',
      },
    ],
    [
      'bordläggning',
      {
        sv: 'bordläggning', en: 'tabling',
      },
    ],
    [
      'avslag',
      {
        sv: 'avslag', en: 'rejection',
      },
    ],
    [
      'bifall',
      {
        sv: 'bifall', en: 'approval',
      },
    ],
    [
      'ärende',
      {
        sv: 'ärende', en: 'matter',
      },
    ],
    [
      'beredning',
      {
        sv: 'beredning', en: 'preparation',
      },
    ],
    [
      'anförande',
      {
        sv: 'anförande', en: 'speech',
      },
    ],
    [
      'anslag',
      {
        sv: 'anslag', en: 'appropriation',
      },
    ],
    [
      'budgetpropositionen',
      {
        sv: 'budgetpropositionen', en: 'the Budget Bill',
      },
    ],
    [
      'finansplan',
      {
        sv: 'finansplan', en: 'fiscal policy plan',
      },
    ],
    [
      'debattinlägg',
      {
        sv: 'debattinlägg', en: 'debate contribution',
      },
    ],
    [
      'europeiska unionen',
      {
        sv: 'Europeiska unionen', en: 'European Union',
      },
    ],
    [
      'eu-nämnden',
      {
        sv: 'EU-nämnden', en: 'Committee on EU Affairs',
      },
    ],
    [
      'europaparlamentet',
      {
        sv: 'Europaparlamentet', en: 'European Parliament',
      },
    ],
    [
      'europarådet',
      {
        sv: 'Europarådet', en: 'Council of Europe',
      },
    ],
    [
      'förordning',
      {
        sv: 'förordning', en: 'ordinance',
      },
    ],
    [
      'direktiv',
      {
        sv: 'direktiv', en: 'directive',
      },
    ],
    [
      'arbetsmarknad',
      {
        sv: 'arbetsmarknad', en: 'labour market',
      },
    ],
    [
      'forskning',
      {
        sv: 'forskning', en: 'research',
      },
    ],
    [
      'bistånd',
      {
        sv: 'bistånd', en: 'development aid',
      },
    ],
];
