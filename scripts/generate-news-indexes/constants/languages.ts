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
    subtitle: 'Latest news and analysis from Sweden\'s Riksdag. AI-generated political intelligence based on OSINT/INTOP data covering parliament, government, and agencies.',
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
    aiNewsroomText: 'Riksdagsmonitor\'s agentic news generation pipeline is the world\'s first fully AI-driven political intelligence newsroom for parliamentary monitoring. Powered by Claude Opus via GitHub Copilot Coding Agent, our 10 specialized workflows (9 scheduled + 1 on-demand) autonomously produce deep political analysis \u2014 not shallow summaries, but structured intelligence products with source verification, multi-party balance, and GDPR-compliant OSINT methodology.',
    disclaimer: 'Ongoing improvements \u2014 please',
    disclaimerLink: 'report any issues on GitHub',
    schemaDescription: 'Swedish Parliament Intelligence Platform - Monitor political activity with systematic transparency'
  },
  sv: {
    name: 'Svenska', code: 'sv', locale: 'sv_SE',
    title: 'Nyheter',
    subtitle: 'Senaste nyheterna och analyser från Sveriges Riksdag. AI-genererad politisk intelligens baserad på OSINT/INTOP-data om riksdag, regering och myndigheter.',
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
    aiNewsroomText: 'Riksdagsmonitors agentbaserade nyhetsproduktionskedja \u00e4r v\u00e4rldens f\u00f6rsta helt AI-drivna politiska underr\u00e4ttelseredaktion f\u00f6r parlaments\u00f6vervakning. Med kraft fr\u00e5n Claude Opus via GitHub Copilot Coding Agent producerar v\u00e5ra 10 specialiserade arbetsfl\u00f6den (9 schemalagda + 1 vid behov) sj\u00e4lvst\u00e4ndigt djupg\u00e5ende politiska analyser \u2014 inte ytliga sammanfattningar, utan strukturerade underr\u00e4ttelseprodukter med k\u00e4llverifiering, flerpartibalans och GDPR-kompatibel OSINT-metodik.',
    disclaimer: 'P\u00e5g\u00e5ende f\u00f6rb\u00e4ttringar \u2014 v\u00e4nligen',
    disclaimerLink: 'rapportera eventuella problem p\u00e5 GitHub',
    schemaDescription: 'Svensk riksdagsbevakning - Övervaka politisk aktivitet med systematisk transparens'
  }
};
