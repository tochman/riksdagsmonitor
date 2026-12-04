/**
 * @module Translation Dictionary — Committee Names
 * @description Committee names and Swedish parliamentary institution names
 * for all 14 supported languages.
 *
 * Split from translation-dictionary.ts for maintainability.
 * Imported and combined in translation-dictionary.ts.
 */

import type { Language } from './types/language.js';

/**
 * Swedish parliamentary institution names and committee names.
 * Each entry: [Swedish term, per-language translations].
 */
export const COMMITTEE_NAME_TERMS: ReadonlyArray<readonly [string, Record<Language, string>]> = [
    // ---- Swedish parliamentary institution names ----
    [
      'riksdagen',
      {
        sv: 'riksdagen', en: 'the Riksdag',
      },
    ],
    [
      'regeringen',
      {
        sv: 'regeringen', en: 'the Government',
      },
    ],
    // ---- Committee names ----
    [
      'arbetsmarknadsutskottet',
      {
        sv: 'arbetsmarknadsutskottet', en: 'Committee on Labour Market Affairs',
      },
    ],
    [
      'civilutskottet',
      {
        sv: 'civilutskottet', en: 'Committee on Civil Affairs',
      },
    ],
    [
      'finansutskottet',
      {
        sv: 'finansutskottet', en: 'Committee on Finance',
      },
    ],
    [
      'försvarsutskottet',
      {
        sv: 'försvarsutskottet', en: 'Committee on Defence',
      },
    ],
    [
      'justitieutskottet',
      {
        sv: 'justitieutskottet', en: 'Committee on Justice',
      },
    ],
    [
      'konstitutionsutskottet',
      {
        sv: 'konstitutionsutskottet', en: 'Committee on the Constitution',
      },
    ],
    [
      'kulturutskottet',
      {
        sv: 'kulturutskottet', en: 'Committee on Cultural Affairs',
      },
    ],
    [
      'miljö- och jordbruksutskottet',
      {
        sv: 'miljö- och jordbruksutskottet', en: 'Committee on Environment and Agriculture',
      },
    ],
    [
      'näringsutskottet',
      {
        sv: 'näringsutskottet', en: 'Committee on Industry and Trade',
      },
    ],
    [
      'skatteutskottet',
      {
        sv: 'skatteutskottet', en: 'Committee on Taxation',
      },
    ],
    [
      'socialförsäkringsutskottet',
      {
        sv: 'socialförsäkringsutskottet', en: 'Committee on Social Insurance',
      },
    ],
    [
      'socialutskottet',
      {
        sv: 'socialutskottet', en: 'Committee on Social Affairs',
      },
    ],
    [
      'trafikutskottet',
      {
        sv: 'trafikutskottet', en: 'Committee on Transport',
      },
    ],
    [
      'utbildningsutskottet',
      {
        sv: 'utbildningsutskottet', en: 'Committee on Education',
      },
    ],
    [
      'utrikesutskottet',
      {
        sv: 'utrikesutskottet', en: 'Committee on Foreign Affairs',
      },
    ],
];
