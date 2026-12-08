/**
 * @module generate-news-indexes/constants/languages
 * @description Single source of truth for the 14-language LANGUAGES record
 * used by the news-index renderer. Per-language UI strings, filter labels,
 * Schema.org descriptions, and SEO keywords are colocated here so that
 * adding/editing a language is a one-file change.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { LanguageCode, LanguageConfig } from '../types.js';

/**
 * Full language configuration for all 14 supported languages.
 * Each entry contains translations for titles, subtitles, filters,
 * breadcrumbs, SEO keywords, and Schema.org descriptions.
 */
export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  en: {
    name: 'English', code: 'en', locale: 'en_US',
    title: 'News',
    subtitle: 'Latest news and analysis from Sweden\'s Riksdag, written with AI from public records on parliament, government and agencies.',
    keywords: 'riksdag news, swedish parliament, government bills, committee reports, propositions, motions, parliamentary votes, political analysis, Sweden Democrats, Social Democrats, Moderaterna, coalition politics, transparency, democracy',
    breadcrumbs: { home: 'Home', news: 'News' },
    backLink: 'Back to Main',
    filters: {
      type: 'Type:', allTypes: 'All types', prospective: 'Prospective', retrospective: 'Retrospective', analysis: 'Analysis', breaking: 'Breaking news',
      topic: 'Topic:', allTopics: 'All Topics', parliament: 'Parliament', government: 'Government', defense: 'Defense', environment: 'Environment', committees: 'Committees', legislation: 'Legislation',
      sort: 'Sort:', newest: 'Newest First', oldest: 'Oldest First', titleSort: 'Title'
    },
    noResults: 'No articles matched the filters',
    i18n: { noArticles: 'No articles available', search: 'Search:', searchPlaceholder: 'Search articles...', loadMore: 'Load more articles', showing: 'Showing {shown} of {total} articles' },
    aiNewsroomTitle: 'AI-Disrupted News Generation',
    aiNewsroomText: 'Riksdagsmonitor\'s news is written by AI. Ten automated workflows (nine on a schedule, one on demand) use Claude Opus through the GitHub Copilot coding agent to turn public records into analysis of votes, members and decisions, with sources checked, all parties covered and personal data handled under GDPR.',
    disclaimer: 'Ongoing improvements \u2014 please',
    disclaimerLink: 'report any issues on GitHub',
    schemaDescription: 'Swedish Parliament Intelligence Platform - Monitor political activity with systematic transparency'
  },
  sv: {
    name: 'Svenska', code: 'sv', locale: 'sv_SE',
    title: 'Nyheter',
    subtitle: 'Senaste nyheterna och analyserna från Sveriges riksdag, skrivna med AI utifrån offentliga handlingar om riksdag, regering och myndigheter.',
    keywords: 'riksdag nyheter, svenska riksdagen, propositioner, betänkanden, motioner, utskott, voteringar, politisk analys, Socialdemokraterna, Moderaterna, Sverigedemokraterna, koalitionspolitik, öppenhet, demokrati',
    breadcrumbs: { home: 'Hem', news: 'Nyheter' },
    backLink: 'Tillbaka till huvudsidan',
    filters: {
      type: 'Typ:', allTypes: 'Alla typer', prospective: 'Framåtblickande', retrospective: 'Återblickande', analysis: 'Analys', breaking: 'Senaste nytt',
      topic: 'Ämne:', allTopics: 'Alla ämnen', parliament: 'Riksdagen', government: 'Regeringen', defense: 'Försvar', environment: 'Miljö', committees: 'Utskott', legislation: 'Lagstiftning',
      sort: 'Sortera:', newest: 'Nyast först', oldest: 'Äldst först', titleSort: 'Titel'
    },
    noResults: 'Inga artiklar matchade filtren',
    i18n: { noArticles: 'Inga artiklar tillgängliga', search: 'Sök:', searchPlaceholder: 'Sök artiklar...', loadMore: 'Ladda fler artiklar', showing: 'Visar {shown} av {total} artiklar' },
    aiNewsroomTitle: 'AI-styrd nyhetsproduktion',
    aiNewsroomText: 'Riksdagsmonitors nyheter skrivs av AI. Tio automatiska arbetsfl\u00f6den (nio schemalagda, ett vid behov) anv\u00e4nder Claude Opus via GitHub Copilot coding agent f\u00f6r att g\u00f6ra offentliga handlingar till analyser av omr\u00f6stningar, ledam\u00f6ter och beslut, med kontrollerade k\u00e4llor, alla partier med och personuppgifter hanterade enligt GDPR.',
    disclaimer: 'P\u00e5g\u00e5ende f\u00f6rb\u00e4ttringar \u2014 v\u00e4nligen',
    disclaimerLink: 'rapportera eventuella problem p\u00e5 GitHub',
    schemaDescription: 'Svensk riksdagsbevakning - Övervaka politisk aktivitet med systematisk transparens'
  }
};
