/**
 * @module Translation Dictionary — Party and Ministry Names
 * @description Swedish political party names and ministry names
 * for all 14 supported languages.
 *
 * Split from translation-dictionary.ts for maintainability.
 * Imported and combined in translation-dictionary.ts.
 */

import type { Language } from './types/language.js';

/**
 * Swedish ministry names and political party group names.
 * Each entry: [Swedish term, per-language translations].
 */
export const PARTY_NAME_TERMS: ReadonlyArray<readonly [string, Record<Language, string>]> = [
    // ---- Swedish Ministry names (11 ministries) ----
    [
      'finansdepartementet',
      {
        sv: 'finansdepartementet', en: 'Ministry of Finance',
      },
    ],
    [
      'justitiedepartementet',
      {
        sv: 'justitiedepartementet', en: 'Ministry of Justice',
      },
    ],
    [
      'utrikesdepartementet',
      {
        sv: 'utrikesdepartementet', en: 'Ministry for Foreign Affairs',
      },
    ],
    [
      'försvarsdepartementet',
      {
        sv: 'försvarsdepartementet', en: 'Ministry of Defence',
      },
    ],
    [
      'socialdepartementet',
      {
        sv: 'socialdepartementet', en: 'Ministry of Health and Social Affairs',
      },
    ],
    [
      'utbildningsdepartementet',
      {
        sv: 'utbildningsdepartementet', en: 'Ministry of Education and Research',
      },
    ],
    [
      'klimat- och näringslivsdepartementet',
      {
        sv: 'klimat- och näringslivsdepartementet', en: 'Ministry of Climate and Enterprise',
      },
    ],
    [
      'näringsdepartementet',
      {
        sv: 'näringsdepartementet', en: 'Ministry of Enterprise and Innovation',
      },
    ],
    [
      'kulturdepartementet',
      {
        sv: 'kulturdepartementet', en: 'Ministry of Culture',
      },
    ],
    [
      'infrastrukturdepartementet',
      {
        sv: 'infrastrukturdepartementet', en: 'Ministry of Infrastructure',
      },
    ],
    [
      'arbetsmarknadsdepartementet',
      {
        sv: 'arbetsmarknadsdepartementet', en: 'Ministry of Employment',
      },
    ],
    // ---- Swedish political party group names (8 parliamentary parties) ----
    [
      'socialdemokraterna',
      {
        sv: 'Socialdemokraterna', en: 'Social Democrats',
      },
    ],
    [
      'moderaterna',
      {
        sv: 'Moderaterna', en: 'Moderate Party',
      },
    ],
    [
      'sverigedemokraterna',
      {
        sv: 'Sverigedemokraterna', en: 'Sweden Democrats',
      },
    ],
    [
      'centerpartiet',
      {
        sv: 'Centerpartiet', en: 'Centre Party',
      },
    ],
    [
      'vänsterpartiet',
      {
        sv: 'Vänsterpartiet', en: 'Left Party',
      },
    ],
    [
      'kristdemokraterna',
      {
        sv: 'Kristdemokraterna', en: 'Christian Democrats',
      },
    ],
    [
      'liberalerna',
      {
        sv: 'Liberalerna', en: 'Liberals',
      },
    ],
    [
      'miljöpartiet',
      {
        sv: 'Miljöpartiet', en: 'Green Party',
      },
    ],
];
