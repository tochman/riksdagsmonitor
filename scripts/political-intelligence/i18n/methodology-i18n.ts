/**
 * @module Infrastructure/PoliticalIntelligence/I18n/MethodologyI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Methodology metadata + 14-language descriptions
 *
 * @description
 * Pure data module — `METHODOLOGY_META` (English icon + canonical English
 * description per methodology file) and `METHODOLOGY_DESC_I18N` (per-file,
 * per-language localised description). Used by `catalog.ts` and
 * `i18n/artifact-i18n.ts`.
 *
 * Round-6 split: extracted from `scripts/generate-political-intelligence.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { LangMap } from './artifact-i18n.js';

export const METHODOLOGY_META: Record<string, { icon: string; description: string }> = {
  'ai-driven-analysis-guide.md': { icon: '🤖', description: 'The single canonical protocol every agentic workflow follows — step-by-step analysis with positive voice, color-coded Mermaid, and deep political intelligence.' },
  'analytical-supplementary-methodology.md': { icon: '📐', description: 'Supplementary analytical techniques layered on top of core methodologies for edge cases and specialised inquiries.' },
  'artifact-catalog.md': { icon: '📚', description: 'Catalog of every analytical artifact the platform can produce, with scope, inputs, and expected deliverables.' },
  'electoral-domain-methodology.md': { icon: '🗳️', description: 'Forecasting, coalition math, and voter-segmentation framework specialised for Swedish elections.' },
  'imf-indicator-mapping.md': { icon: '🌐', description: 'Mapping of IMF macroeconomic indicators into Riksdagsmonitor\'s political-economy analysis.' },
  'osint-tradecraft-standards.md': { icon: '🕵️', description: 'OSINT tradecraft standards: source evaluation, attribution, verification, and GDPR-compliant collection.' },
  'per-artifact-methodologies.md': { icon: '🧩', description: 'Per-artifact methodology notes bridging generic frameworks with artifact-specific analytical rigor.' },
  'per-document-methodology.md': { icon: '📄', description: 'Document-level methodology guidance for annotating, scoring, and contextualising parliamentary documents.' },
  'political-classification-guide.md': { icon: '🏷️', description: 'Classification taxonomy for political content: actors, stances, risk surfaces, and information-security classification.' },
  'political-risk-methodology.md': { icon: '⚠️', description: 'Comprehensive political-risk scoring methodology integrating coalition stability, policy volatility, and narrative risks.' },
  'political-style-guide.md': { icon: '🎨', description: 'Editorial and political style guide — tone, balance, attribution, and multi-language considerations.' },
  'political-swot-framework.md': { icon: '🧮', description: 'SWOT framework adapted for political actors, coalitions, and policy positions.' },
  'political-threat-framework.md': { icon: '🛡️', description: 'Threat modelling framework for political actors and decision-making processes, including adversary mapping.' },
  'reference-quality-thresholds.json': { icon: '📊', description: 'Quantitative thresholds used to evaluate reference-source quality across every analysis.' },
  'strategic-extensions-methodology.md': { icon: '🚀', description: 'Strategic extensions to core methodologies — scenario planning, wildcard analysis, and long-horizon forecasting.' },
  'structural-metadata-methodology.md': { icon: '🧬', description: 'Structural metadata extraction methodology for every parliamentary document type.' },
  'synthesis-methodology.md': { icon: '🧠', description: 'Synthesis methodology used to combine multiple artifacts into cohesive intelligence products.' },
  'worldbank-indicator-mapping.md': { icon: '🌍', description: 'Mapping of World Bank development indicators into political-economic analysis.' },
  'README.md': { icon: '📘', description: 'Overview and entry-point for the full methodology library.' },
};


export const METHODOLOGY_DESC_I18N: Record<string, LangMap> = {
  'ai-driven-analysis-guide.md': {
    en: 'The canonical AI-driven analysis protocol used by every agentic workflow, with positive voice and colour-coded Mermaid diagrams.',
    sv: 'Den kanoniska AI-drivna analysprotokollet som alla agentiska arbetsflöden följer, med positivt tonläge och färgkodade Mermaid-diagram.',
  },
  'analytical-supplementary-methodology.md': {
    en: 'Supplementary analytical techniques layered on top of core methodologies for edge cases and specialised inquiries.',
    sv: 'Kompletterande analytiska tekniker som läggs ovanpå kärnmetodikerna för specialfall och specialiserade frågor.',
  },
  'artifact-catalog.md': {
    en: 'Catalog of every analytical artifact the platform can produce, with scope, inputs and expected deliverables.',
    sv: 'Katalog över varje analytisk artefakt plattformen kan producera — omfattning, indata och förväntade leveranser.',
  },
  'electoral-domain-methodology.md': {
    en: 'Forecasting, coalition math and voter-segmentation framework specialised for Swedish elections.',
    sv: 'Ramverk för prognoser, koalitionsmatematik och väljarsegmentering specialiserat för svenska val.',
  },
  'imf-indicator-mapping.md': {
    en: 'Mapping of IMF macroeconomic indicators into Riksdagsmonitor\'s political-economy analysis.',
    sv: 'Mappning av IMF:s makroekonomiska indikatorer in i Riksdagsmonitors politiskt-ekonomiska analys.',
  },
  'osint-tradecraft-standards.md': {
    en: 'OSINT tradecraft standards: source evaluation, attribution, verification and GDPR-compliant collection.',
    sv: 'OSINT-standarder: källutvärdering, attribuering, verifiering och GDPR-efterlevande insamling.',
  },
  'per-artifact-methodologies.md': {
    en: 'Per-artifact methodology notes bridging generic frameworks with artifact-specific analytical rigor.',
    sv: 'Metodnoteringar per artefakt som kopplar generiska ramverk med artefaktspecifik analytisk stringens.',
  },
  'per-document-methodology.md': {
    en: 'Document-level methodology guidance for annotating, scoring and contextualising parliamentary documents.',
    sv: 'Dokumentnivåmetodik för att annotera, poängsätta och kontextualisera riksdagsdokument.',
  },
  'political-classification-guide.md': {
    en: 'Classification taxonomy for political content: actors, stances, risk surfaces and information-security classification.',
    sv: 'Klassificeringstaxonomi för politiskt innehåll: aktörer, positioner, riskytor och informationssäkerhetsklassificering.',
  },
  'political-risk-methodology.md': {
    en: 'Comprehensive political-risk scoring methodology integrating coalition stability, policy volatility and narrative risks.',
    sv: 'Heltäckande metodik för politisk riskpoäng som integrerar koalitionsstabilitet, policyvolatilitet och narrativa risker.',
  },
  'political-style-guide.md': {
    en: 'Editorial and political style guide — tone, balance, attribution and multi-language considerations.',
    sv: 'Redaktionell och politisk stilguide — ton, balans, attribuering och flerspråkiga överväganden.',
  },
  'political-swot-framework.md': {
    en: 'SWOT framework adapted for political actors, coalitions and policy positions.',
    sv: 'SWOT-ramverk anpassat för politiska aktörer, koalitioner och policypositioner.',
  },
  'political-threat-framework.md': {
    en: 'Threat-modelling framework for political actors and decision-making processes, including adversary mapping.',
    sv: 'Ramverk för hotmodellering av politiska aktörer och beslutsprocesser, inklusive motståndarkartläggning.',
  },
  'reference-quality-thresholds.json': {
    en: 'Quantitative thresholds used to evaluate reference-source quality across every analysis.',
    sv: 'Kvantitativa tröskelvärden som används för att bedöma referenskällors kvalitet i varje analys.',
  },
  'strategic-extensions-methodology.md': {
    en: 'Strategic extensions to core methodologies — scenario planning, wildcard analysis and long-horizon forecasting.',
    sv: 'Strategiska utökningar av kärnmetodikerna — scenarioplanering, wildcard-analys och långsiktiga prognoser.',
  },
  'structural-metadata-methodology.md': {
    en: 'Structural metadata extraction methodology for every parliamentary document type.',
    sv: 'Metodik för extrahering av strukturell metadata för varje typ av riksdagsdokument.',
  },
  'synthesis-methodology.md': {
    en: 'Synthesis methodology used to combine multiple artifacts into cohesive intelligence products.',
    sv: 'Syntesmetodik som används för att kombinera flera artefakter till sammanhängande underrättelseprodukter.',
  },
  'worldbank-indicator-mapping.md': {
    en: 'Mapping of World Bank development indicators into political-economic analysis.',
    sv: 'Mappning av Världsbankens utvecklingsindikatorer in i politisk-ekonomisk analys.',
  },
  'README.md': {
    en: 'Overview and entry-point for the full methodology library.',
    sv: 'Översikt och ingångspunkt till hela metodbiblioteket.',
  },
};

/** Per-language label + brief description pattern for every template / artifact
 *  file. Templates share a translated "kind" prefix (%k) followed by the
 *  artifact-specific localised label (%t). Filenames unknown to the system fall
 *  back to a fully localised generic phrase constructed from this pattern. */
