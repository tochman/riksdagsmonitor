/**
 * @module Infrastructure/PoliticalIntelligence/I18n/TemplateI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Template metadata + 14-language descriptions
 *
 * @description
 * Pure data module — `TEMPLATE_META` (English icon + canonical English
 * description), `TEMPLATE_DESC_I18N` (per-file, per-language localised
 * description), and `TEMPLATE_GENERIC_DESC_I18N` (generic fallback when
 * no entry exists for a template).
 *
 * Round-6 split: extracted from `scripts/generate-political-intelligence.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';

import type { LangMap } from './artifact-i18n.js';

export const TEMPLATE_META: Record<string, { icon: string; description: string }> = {
  'analysis-index.md': { icon: '📇', description: 'Master index template linking every artifact produced during a given workflow run.' },
  'coalition-mathematics.md': { icon: '🧮', description: 'Coalition-math template: seat arithmetic, blocking minorities, and majority feasibility scenarios.' },
  'comparative-international.md': { icon: '🌐', description: 'Comparative international template contextualising Swedish developments against peer democracies.' },
  'cross-reference-map.md': { icon: '🔗', description: 'Cross-reference map linking every claim to its supporting sources and analytical dependencies.' },
  'cross-run-diff.md': { icon: '🔁', description: 'Diff template comparing analyses across runs, exposing new signals, reversals, and drift.' },
  'cross-session-intelligence.md': { icon: '🧵', description: 'Cross-session intelligence template synthesising learning across consecutive workflow runs.' },
  'data-download-manifest.md': { icon: '📥', description: 'Manifest template documenting every dataset downloaded for an analysis, including hashes and provenance.' },
  'devils-advocate.md': { icon: '😈', description: 'Devil\'s-advocate template stress-testing conclusions with the strongest counter-arguments.' },
  'election-2026-analysis.md': { icon: '🗳️', description: 'Structured template specialised for the Swedish 2026 election cycle.' },
  'executive-brief.md': { icon: '📋', description: 'Executive-brief template — the top-line intelligence summary for senior decision-makers.' },
  'forward-indicators.md': { icon: '🔭', description: 'Forward-indicator template listing the signals worth monitoring over the coming days and weeks.' },
  'historical-parallels.md': { icon: '📜', description: 'Historical-parallels template drawing on 50+ years of parliamentary data.' },
  'implementation-feasibility.md': { icon: '🛠️', description: 'Implementation-feasibility template assessing whether proposed policies can realistically be delivered.' },
  'intelligence-assessment.md': { icon: '🎯', description: 'Full intelligence-assessment template covering judgements, confidence, gaps, and dissenting views.' },
  'mcp-reliability-audit.md': { icon: '🔒', description: 'MCP reliability audit template documenting every MCP tool invocation and its verification status.' },
  'media-framing-analysis.md': { icon: '📺', description: 'Media-framing & influence-operations template (v2.1 — no-neutral-media doctrine) — frame packages with Entman functions, DISARM manipulation indicators, CIB ABCDE block, narrative-laundering chain, comparative-international cognates, Outlet Bias Audit (every outlet declared with ownership/funding/board/lean — no outlet is neutral), frame lifecycle, RRPA impact, and L1–L5 counter-resilience ladder.' },
  'methodology-reflection.md': { icon: '🪞', description: 'Methodology-reflection template capturing lessons learned for continuous improvement.' },
  'per-file-political-intelligence.md': { icon: '🧾', description: 'Per-file political-intelligence template used to annotate individual parliamentary documents.' },
  'pestle-analysis.md': { icon: '🌳', description: 'PESTLE analysis template: Political, Economic, Social, Technological, Legal, Environmental factors.' },
  'political-classification.md': { icon: '🏷️', description: 'Political-classification template applying the classification taxonomy to the current artifact.' },
  'political-stride-assessment.md': { icon: '🛡️', description: 'STRIDE-inspired political-threat assessment template.' },
  'quantitative-swot.md': { icon: '📊', description: 'Quantitative SWOT template converting SWOT items into scored, comparable dimensions.' },
  'reference-analysis-quality.md': { icon: '⭐', description: 'Reference-quality template scoring sources against the platform\'s thresholds.' },
  'risk-assessment.md': { icon: '⚠️', description: 'Risk-assessment template enumerating risk vectors, likelihood, impact, and mitigations.' },
  'scenario-analysis.md': { icon: '🎲', description: 'Scenario-analysis template projecting alternative futures with probabilities and drivers.' },
  'session-baseline.md': { icon: '📍', description: 'Session-baseline template capturing the starting state for a workflow run.' },
  'significance-scoring.md': { icon: '🏆', description: 'Significance-scoring template ranking artifacts by political and societal importance.' },
  'stakeholder-impact.md': { icon: '👥', description: 'Stakeholder-impact template mapping affected groups and expected consequences.' },
  'swot-analysis.md': { icon: '📈', description: 'Classic SWOT-analysis template customised for political actors and policies.' },
  'synthesis-summary.md': { icon: '🧠', description: 'Synthesis-summary template consolidating multiple artifacts into a single intelligence product.' },
  'threat-analysis.md': { icon: '🛡️', description: 'Threat-analysis template identifying adversaries, TTPs, and political-threat surfaces.' },
  'voter-segmentation.md': { icon: '👥', description: 'Voter-segmentation template modelling constituencies, demographics, and behavioural clusters.' },
  'wildcards-blackswans.md': { icon: '🦢', description: 'Wildcards & black-swans template capturing low-probability, high-impact events.' },
  'workflow-audit.md': { icon: '🔍', description: 'Workflow-audit template documenting every step, tool call, and artifact of a run.' },
  'README.md': { icon: '📘', description: 'Overview and entry-point for the full template library.' },
};

/** Icon + description for each known content stream under analysis/daily/{date}/{stream}. */

export const TEMPLATE_DESC_I18N: Record<string, LangMap> = {
  'executive-brief.md': {
    en: 'Executive brief: concise 2-page decision-maker summary with top findings and recommendations.',
    sv: 'Chefsbriefing: koncis 2-sidig beslutsfattarsammanfattning med främsta fynd och rekommendationer.',
  },
  'risk-assessment.md': {
    en: 'Risk assessment: enumerated risks with likelihood, impact, mitigations and monitoring indicators.',
    sv: 'Riskbedömning: listade risker med sannolikhet, konsekvens, åtgärder och övervakningsindikatorer.',
  },
  'swot-analysis.md': {
    en: 'SWOT analysis: strengths, weaknesses, opportunities and threats mapped to actors or positions.',
    sv: 'SWOT-analys: styrkor, svagheter, möjligheter och hot kopplade till aktörer eller positioner.',
  },
  'stakeholder-map.md': {
    en: 'Stakeholder map: actors, interests, influence and alignment across the covered issue.',
    sv: 'Intressentkarta: aktörer, intressen, inflytande och samsyn kring den aktuella frågan.',
  },
  'threat-analysis.md': {
    en: 'Threat analysis: adversary mapping, attack surfaces and defence priorities.',
    sv: 'Hotanalys: motståndarkartläggning, angreppsytor och försvarsprioriteringar.',
  },
  'scenario-planning.md': {
    en: 'Scenario planning: 3-5 plausible futures with drivers, indicators and decision points.',
    sv: 'Scenarioplanering: 3–5 troliga framtider med drivkrafter, indikatorer och beslutspunkter.',
  },
  'behavioral-analysis.md': {
    en: 'Behavioural analysis: political psychology patterns, incentives and likely responses.',
    sv: 'Beteendeanalys: politisk-psykologiska mönster, incitament och troliga reaktioner.',
  },
  'synthesis.md': {
    en: 'Synthesis: integrated narrative weaving together every artifact into a coherent intelligence product.',
    sv: 'Syntes: integrerad berättelse som väver samman varje artefakt till en sammanhängande underrättelseprodukt.',
  },
  'timeline.md': {
    en: 'Timeline: chronological narrative of events with dates, actors and causal links.',
    sv: 'Tidslinje: kronologisk redogörelse av händelser med datum, aktörer och kausala länkar.',
  },
  'classification-results.json': {
    en: 'Classification results: structured JSON with CIA/RTO/RPO scoring and information-security labelling.',
    sv: 'Klassificeringsresultat: strukturerad JSON med CIA/RTO/RPO-poäng och informationssäkerhetsmärkning.',
  },
  'economic-data.json': {
    en: 'Economic data: curated macroeconomic indicators feeding downstream political-economy analyses.',
    sv: 'Ekonomisk data: kurerade makroekonomiska indikatorer som matar nedströms politisk-ekonomiska analyser.',
  },
  'README.md': {
    en: 'Overview and entry-point for the full template library.',
    sv: 'Översikt och ingångspunkt till hela mallbiblioteket.',
  },
};

/** Generic "template in the X library" fallback phrase, localised per language.
 *  The two placeholders are replaced with the prettified filename and library name. */
export const TEMPLATE_GENERIC_DESC_I18N: Record<Language, string> = {
  en: '%t — reference template in the %l library.',
  sv: '%t — referensmall i biblioteket %l.',
};

/** Per-language display title for every artifact filename that appears in daily
 *  streams. Falls back to the English prettified filename when missing. */
