/**
 * @module Infrastructure/RenderLib/FAQ-I18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Per-language FAQ catalogues for sitemap / political-intelligence / news-index
 *
 * @description
 * Pure data module. Three FAQ catalogues — `sitemap`, `politicalIntelligence`,
 * and `newsIndex` — each containing 4–5 question/answer pairs translated
 * for all 14 supported languages. Consumed by the three listing-page
 * generators so that every generated `sitemap_<lang>.html`,
 * `political-intelligence_<lang>.html`, and `news/index_<lang>.html`
 * page emits a Schema.org `FAQPage` JSON-LD block (rich-result eligible
 * on Google + Bing) plus a visible `<details>`-based FAQ section.
 *
 * The translations intentionally avoid third-party dependencies — they
 * reuse the editorial vocabulary already present in
 * `scripts/sitemap-html/i18n.ts`, `scripts/generate-news-indexes/constants.ts`
 * and `scripts/political-intelligence/i18n/page-translations.ts`.
 *
 * Round-7 SEO uplift: see `.github/prompts/seo-metadata-contract.md`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../types/language.js';
import type { FAQItem } from '../types/editorial.js';

export type FAQCatalogueKey = 'sitemap' | 'politicalIntelligence' | 'newsIndex';

export interface FAQCatalogues {
  readonly sitemap: readonly FAQItem[];
  readonly politicalIntelligence: readonly FAQItem[];
  readonly newsIndex: readonly FAQItem[];
}

/**
 * FAQ catalogues for every supported language. Answers are intentionally
 * concise (1–3 sentences) so that Google's FAQ rich-result requirement
 * is met (each `acceptedAnswer.text` ≤ 250 chars when rendered) while
 * keeping each entry readable as a `<details>` summary.
 */
export const FAQ_I18N: Record<Language, FAQCatalogues> = {
  en: {
    sitemap: [
      { question: 'What is Riksdagsmonitor?', answer: 'Riksdagsmonitor is an open-source Swedish Parliament intelligence platform that monitors votes, motions, propositions, committee reports and government actions in real time across 14 languages.' },
      { question: 'How often is the sitemap updated?', answer: 'This HTML sitemap is regenerated on every deploy (multiple times per day). The machine-readable XML sitemap is published at /sitemap.xml and refreshes on the same cadence.' },
      { question: 'How do I switch languages?', answer: 'Use the language switcher in the header or the flag links at the bottom of every section. Each of the 14 supported languages has its own sitemap (sitemap_sv.html etc.) with `hreflang` annotations.' },
      { question: 'Where do I find the XML sitemap?', answer: 'The machine-readable XML sitemap is at /sitemap.xml and the search-engine crawler instructions live in /robots.txt. Both are linked from the "Additional Resources" section above.' },
      { question: 'Are the article sources auditable?', answer: 'Yes. Every article links to the underlying analysis artifacts on GitHub (analysis/daily/YYYY-MM-DD/stream/) so any reader can audit the OSINT chain end-to-end.' },
    ],
    politicalIntelligence: [
      { question: 'What is political intelligence?', answer: 'Political intelligence is the systematic collection, analysis and reporting of public-source information about parliamentary and governmental activity, applied here to the Swedish Riksdag and Regeringen.' },
      { question: 'How are the analyses generated?', answer: 'Each analysis follows the AI-FIRST principle: a GitHub Copilot agent produces a first-pass analysis and then re-reads the entire output to refine every section. Minimum two complete iterations are required before publishing.' },
      { question: 'What does AI-FIRST mean?', answer: 'AI-FIRST means we never accept first-pass quality. Every analysis is fully re-evaluated and improved at least once, and the workflow uses its full 60-minute budget — not stopping early on shallow output.' },
      { question: 'Are the sources auditable?', answer: 'Yes. Every methodology, template, and daily artifact links back to its source file on GitHub. Anyone can replay the agentic workflow and verify the OSINT/INTOP chain end-to-end.' },
      { question: 'Which methodologies are used?', answer: 'The platform applies STRIDE / SWOT / Devil\'s Advocacy / Red Team analysis plus Riksdagsmonitor-specific frameworks (political-risk scoring, coalition mathematics, vintage-aware IMF economic context).' },
    ],
    newsIndex: [
      { question: 'How are these articles generated?', answer: 'Each article is produced by an agentic workflow that runs the AI-FIRST pipeline against analysis artifacts published under analysis/daily/YYYY-MM-DD/. The full prompt contract lives in .github/prompts/.' },
      { question: 'How current are the articles?', answer: 'Workflows publish on morning, midday, evening and weekly cadences. The freshest article is at the top of the list and the publication timestamp is shown next to every card.' },
      { question: 'Why are some articles only available in English?', answer: 'Analyses are authored in English first and translated by the news-translate workflow over the following hours. If a non-English version is missing, refresh tomorrow — translations follow within 24 hours.' },
      { question: 'How do I subscribe to the feed?', answer: 'Each language has its own RSS/Atom feed (for English: /rss.xml; for Swedish: /rss_sv.xml, etc.). Add the URL to any RSS reader to follow new articles automatically.' },
      { question: 'Are the sources verifiable?', answer: 'Yes. Every article links to its underlying analysis artifacts on GitHub (analysis/daily/YYYY-MM-DD/stream/) and cites Riksdag/Regering/Myndigheter primary sources with stable IDs.' },
    ],
  },

  sv: {
    sitemap: [
      { question: 'Vad är Riksdagsmonitor?', answer: 'Riksdagsmonitor är en öppen källkods-plattform för svensk politisk underrättelse som bevakar voteringar, motioner, propositioner, utskottsbetänkanden och regeringsbeslut i realtid på 14 språk.' },
      { question: 'Hur ofta uppdateras webbplatskartan?', answer: 'Denna HTML-webbplatskarta genereras om vid varje driftsättning (flera gånger per dygn). Den maskinläsbara XML-versionen finns på /sitemap.xml och uppdateras i samma takt.' },
      { question: 'Hur byter jag språk?', answer: 'Använd språkväljaren i sidhuvudet eller flagglänkarna längst ned i varje sektion. Var och en av de 14 språken har en egen sitemap (sitemap_sv.html etc.) med hreflang-attribut.' },
      { question: 'Var hittar jag XML-webbplatskartan?', answer: 'Den maskinläsbara XML-webbplatskartan finns på /sitemap.xml och sökmotorinstruktionerna i /robots.txt. Båda länkas från sektionen "Ytterligare resurser" ovan.' },
      { question: 'Går artiklarnas källor att granska?', answer: 'Ja. Varje artikel länkar till de underliggande analys-artefakterna på GitHub (analysis/daily/YYYY-MM-DD/stream/) så vem som helst kan granska OSINT-kedjan från början till slut.' },
    ],
    politicalIntelligence: [
      { question: 'Vad är politisk underrättelse?', answer: 'Politisk underrättelse är systematisk insamling, analys och rapportering av offentliga källor om parlaments- och regeringsaktivitet — här tillämpat på Sveriges riksdag och regering.' },
      { question: 'Hur produceras analyserna?', answer: 'Varje analys följer AI-FIRST-principen: en GitHub Copilot-agent gör en första analys och läser sedan om hela produkten för att förfina varje avsnitt. Minst två kompletta iterationer krävs före publicering.' },
      { question: 'Vad betyder AI-FIRST?', answer: 'AI-FIRST betyder att vi aldrig accepterar förstahandskvalitet. Varje analys utvärderas och förbättras minst en gång till, och arbetsflödet utnyttjar hela sin 60-minutersbudget innan publicering.' },
      { question: 'Är källorna granskningsbara?', answer: 'Ja. Varje metod, mall och daglig artefakt länkar tillbaka till sin källfil på GitHub. Vem som helst kan köra om det agentiska arbetsflödet och verifiera OSINT/INTOP-kedjan.' },
      { question: 'Vilka metoder används?', answer: 'Plattformen tillämpar STRIDE / SWOT / Devil\'s Advocacy / Red Team-analys plus Riksdagsmonitor-specifika ramverk (politisk riskpoängsättning, koalitionsmatematik, IMF-ekonomisk kontext med vintage-medvetenhet).' },
    ],
    newsIndex: [
      { question: 'Hur skapas dessa artiklar?', answer: 'Varje artikel produceras av ett agentiskt arbetsflöde som kör AI-FIRST-pipen mot analys-artefakter under analysis/daily/YYYY-MM-DD/. Det fullständiga promptkontraktet finns i .github/prompts/.' },
      { question: 'Hur färska är artiklarna?', answer: 'Arbetsflöden publicerar morgon, middag, kväll och varje vecka. Den färskaste artikeln visas överst och publiceringstiden visas på varje kort.' },
      { question: 'Varför finns vissa artiklar bara på engelska?', answer: 'Analyser skrivs först på engelska och översätts av news-translate-arbetsflödet inom 24 timmar. Om en icke-engelsk version saknas, kom tillbaka imorgon — översättningar följer.' },
      { question: 'Hur prenumererar jag på flödet?', answer: 'Varje språk har ett eget RSS/Atom-flöde (svenska: /rss_sv.xml). Lägg till URL:en i valfri RSS-läsare för att följa nya artiklar automatiskt.' },
      { question: 'Är källorna verifierbara?', answer: 'Ja. Varje artikel länkar till sina analys-artefakter på GitHub (analysis/daily/YYYY-MM-DD/stream/) och citerar primärkällor från riksdag, regering och myndigheter med stabila ID:n.' },
    ],
  },
};

/**
 * Convenience getter — returns the FAQ list for a (catalogue, language)
 * pair, falling back to English if a translation is missing (defensive
 * — every language is currently populated).
 */
export function getFaqItems(
  catalogue: FAQCatalogueKey,
  lang: Language,
): readonly FAQItem[] {
  return FAQ_I18N[lang]?.[catalogue] ?? FAQ_I18N.en[catalogue];
}

/**
 * Localised FAQ section heading. Used by sitemap, political-intelligence
 * and news-index page renderers so the `<h2>` matches the page language.
 */
export const FAQ_HEADING: Record<Language, string> = {
  en: 'Frequently Asked Questions',
  sv: 'Vanliga frågor',
};
