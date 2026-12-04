/**
 * @module Infrastructure/RenderLib/Aggregator/ReaderGuideDescriptionsI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Centralised reader-value (description) translations for every analysis artifact
 *
 * @description
 * Single source of truth for the per-artifact "reader value" sentences
 * shown in the Reader Intelligence Guide table and the Analysis Sources
 * card grid. Structured exactly like
 * {@link ../../political-intelligence/i18n/artifact-i18n.js#ARTIFACT_TITLE_I18N}
 * — `Record<filename, LangMap>` — so adding a new artifact requires
 * exactly one entry covering all 14 languages.
 *
 * Why a separate map (rather than 14 per-language ENTRIES blocks)?
 *
 * - Eliminates the silent fallback to the generic
 *   "supporting analytical lens with primary-source evidence and
 *   audit-traceable citations" sentence that previously repeated
 *   itself across 15+ rows in every rendered article.
 * - One source of truth means new artifacts get translated in all 14
 *   languages in a single, reviewable diff — no risk of one language
 *   silently lagging the other 13.
 * - Reused by both the markdown table builder
 *   ({@link ./reader-guide.js#buildReaderGuide}) and the HTML
 *   navigation table + sources cards ({@link ../article-aside.js}).
 *
 * Lookup precedence used by callers:
 *
 *   1. Per-language curated entry in {@link ./reader-guide-i18n.js}
 *      (existing 7 lenses; localised label + readerValue tuned per
 *      language).
 *   2. Centralised entry in this file (covers everything else).
 *   3. Generic English {@link ./reader-guide.js#READER_GUIDE_ENTRIES}
 *      curated default.
 *   4. Localised `defaultReaderValue` from
 *      {@link ./reader-guide-i18n.js} chrome.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { aliasGroupFor } from './order.js';
import type { Language } from '../../types/language.js';
import type { LangMap } from '../../political-intelligence/i18n/artifact-i18n.js';

/**
 * Per-artifact, per-language reader-value description. Add new
 * artifacts here as a single 14-language block.
 *
 * Translations are kept concise (target ~80–140 characters; some
 * checklist-style artifacts such as `media-framing-analysis.md` may
 * extend up to ~180 characters when they enumerate distinct deliverables)
 * and concrete — naming the analytical method, the kind of evidence,
 * or the decision-relevant signal the reader will extract. They are
 * NOT generic filler; if you cannot describe a unique reader benefit
 * within ~180 characters, the artifact does not belong in
 * {@link ./order.js#AGGREGATION_ORDER}. The card UI clamps to three
 * lines (see `.rm-source-card-desc` in `styles.css`).
 */
export const READER_VALUE_I18N: Record<string, LangMap> = {
  // ─── Phase A — Lead & headline judgments (BLUF) ────────────────────
  'executive-brief.md': {
    en: 'fast answer to what happened, why it matters, who is accountable, and the next dated trigger',
    sv: 'snabbt svar på vad som hände, varför det spelar roll, vem som är ansvarig och nästa daterade utlösare',
  },
  'synthesis-summary.md': {
    en: 'evidence-anchored narrative consolidating primary sources into one coherent story line',
    sv: 'bevisförankrad berättelse som konsoliderar primärkällor till en sammanhängande handling',
  },
  'intelligence-assessment.md': {
    en: 'confidence-bearing political-intelligence conclusions and collection gaps',
    sv: 'konfidensgrundade politisk-underrättelse slutsatser och insamlingsgap',
  },
  'significance-scoring.md': {
    en: 'why this story outranks or trails other same-day parliamentary signals',
    sv: 'varför denna nyhet rangordnas högre eller lägre än andra parlamentariska signaler samma dag',
  },
  // ─── Phase C — Actors & political arithmetic ───────────────────────
  'stakeholder-perspectives.md': {
    en: 'winners, losers and undecided actors with stake-weighted positions and pressure points',
    sv: 'vinnare, förlorare och obeslutsamma aktörer med viktade positioner och påtryckningspunkter',
  },
  'coalition-mathematics.md': {
    en: 'parliamentary arithmetic showing exactly who can pass or block this measure and at what margin',
    sv: 'parlamentarisk aritmetik som visar exakt vem som kan driva igenom eller blockera åtgärden, och med vilken marginal',
  },
  'voter-segmentation.md': {
    en: 'voter-bloc exposure: which demographics gain, lose or shift on this issue',
    sv: 'väljarblockens exponering: vilka demografiska grupper som vinner, förlorar eller skiftar i frågan',
  },
  // ─── Phase D — Forward trajectory ──────────────────────────────────
  'forward-indicators.md': {
    en: 'dated watch items that let readers verify or falsify the assessment later',
    sv: 'daterade bevakningspunkter som låter läsare verifiera eller falsifiera bedömningen senare',
  },
  'scenario-analysis.md': {
    en: 'alternative outcomes with probabilities, triggers, and warning signs',
    sv: 'alternativa utfall med sannolikheter, utlösare och varningssignaler',
  },
  'election-2026-analysis.md': {
    en: 'electoral implications for the 2026 cycle — seats at stake, swing voters and coalition viability',
    sv: 'valpåverkan inför valet 2026 — mandat på spel, marginalväljare och koalitionsutsikter',
  },
  'election-cycle-analysis.md': {
    en: 'electoral implications for the next cycle — seats at stake, swing voters and coalition viability',
    sv: 'valpåverkan inför nästa cykel — mandat på spel, marginalväljare och koalitionsutsikter',
  },
  'election-2026-implications.md': {
    en: 'electoral implications for the 2026 cycle — seats at stake, swing voters and coalition viability',
    sv: 'valpåverkan inför valet 2026 — mandat på spel, marginalväljare och koalitionsutsikter',
  },
  'cycle-trajectory.md': {
    en: 'election-cycle trajectory: turning points, polling momentum and coalition realignment paths',
    sv: 'valcykelns bana: vändpunkter, opinionsmomentum och vägar för koalitionsomgruppering',
  },
  'parliamentary-season.md': {
    en: 'parliamentary calendar pacing — sittings, recesses and decision windows for the period ahead',
    sv: 'parlamentariska kalenderns rytm — sammanträden, uppehåll och beslutsfönster för den kommande perioden',
  },
  // ─── Phase E — Risk, threat & strategic posture ────────────────────
  'risk-assessment.md': {
    en: 'policy, electoral, institutional, communications and implementation risk register',
    sv: 'policy-, val-, institutionell-, kommunikations- och implementeringsriskregister',
  },
  'swot-analysis.md': {
    en: 'strengths, weaknesses, opportunities and threats matrix grounded in primary-source evidence',
    sv: 'matris av styrkor, svagheter, möjligheter och hot förankrad i primärkällsbevisning',
  },
  'quantitative-swot.md': {
    en: 'weighted, scored SWOT register with explicit confidence ratings and decision implications',
    sv: 'viktat och poängsatt SWOT-register med uttryckliga konfidensnivåer och beslutsimplikationer',
  },
  'threat-analysis.md': {
    en: 'actor capabilities, intent and threat vectors targeting institutional integrity',
    sv: 'aktörers förmågor, avsikter och hotvektorer mot institutionell integritet',
  },
  'political-stride-assessment.md': {
    en: 'STRIDE-based threat model adapted to political institutions and democratic processes',
    sv: 'STRIDE-baserad hotmodell anpassad till politiska institutioner och demokratiska processer',
  },
  'wildcards-blackswans.md': {
    en: 'low-probability, high-impact disruptive events that could derail the base-case forecast',
    sv: 'lågsannolika men kraftfulla störningar som kan välta basscenariot',
  },
  'pestle-analysis.md': {
    en: 'political, economic, social, technological, legal and environmental drivers shaping the outcome',
    sv: 'politiska, ekonomiska, sociala, teknologiska, juridiska och miljömässiga drivkrafter som formar utfallet',
  },
  // ─── Phase F — Context & narrative environment ─────────────────────
  'historical-parallels.md': {
    en: 'comparable past episodes from Swedish and international politics, with explicit lessons learned',
    sv: 'jämförbara tidigare händelser från svensk och internationell politik, med tydliga lärdomar',
  },
  'comparative-international.md': {
    en: 'peer-country comparisons (Nordic, EU, OECD) showing how similar measures fared elsewhere',
    sv: 'jämförelser med jämförliga länder (Norden, EU, OECD) — hur liknande åtgärder utföll på annat håll',
  },
  'implementation-feasibility.md': {
    en: 'delivery feasibility, capability gaps, timelines and execution risks for the proposed action',
    sv: 'genomförbarhet, kapacitetsglapp, tidsplaner och exekveringsrisker för den föreslagna åtgärden',
  },
  'media-framing-analysis.md': {
    en: 'frame packages, cognitive-vulnerability map, DISARM indicators, narrative-laundering chain, frame lifecycle, outlet-bias audit and L1–L5 counter-resilience ladder',
    sv: 'gestaltningspaket, kognitiv sårbarhetsanalys, DISARM-indikatorer, narrativtvättkedja, gestaltningens livscykel, mediabias-revision och L1–L5-motståndsstege',
  },
  // ─── Phase G — Critique & alt hypotheses ───────────────────────────
  'devils-advocate.md': {
    en: 'alternative hypotheses, steel-manned counter-arguments and the strongest case against the lead reading',
    sv: 'alternativa hypoteser, motargument i sin starkast möjliga form och det starkaste fallet mot huvudtolkningen',
  },
  // ─── Phase H — Audit appendix ──────────────────────────────────────
  'classification-results.md': {
    en: 'ISMS data classification: CIA-triad rating, RTO/RPO targets and handling instructions',
    sv: 'ISMS-dataklassificering: CIA-triad-betyg, RTO/RPO-mål och hanteringsinstruktioner',
  },
  'cross-reference-map.md': {
    en: 'links to related Riksdagsmonitor coverage, prior analyses and source documents that inform this story',
    sv: 'länkar till relaterad Riksdagsmonitor-bevakning, tidigare analyser och källdokument som informerar artikeln',
  },
  'horizon-pir-rollforward.md': {
    en: 'Priority Intelligence Requirements rolled forward across long horizons (T+72h → T+1460d)',
    sv: 'prioriterade underrättelsekrav (PIR) framskjutna över långa horisonter (T+72h → T+1460d)',
  },
  'methodology-reflection.md': {
    en: 'analytical assumptions, limitations, known biases and where the assessment could be wrong',
    sv: 'analytiska antaganden, begränsningar, kända biaser och var bedömningen kan vara fel',
  },
  'data-download-manifest.md': {
    en: 'machine-readable manifest of every source dataset, retrieval timestamp and provenance hash',
    sv: 'maskinläsbart manifest över varje källdatamängd, hämtningstidpunkt och proveniens-hash',
  },
};

/**
 * Lookup the localised reader-value description for an artifact.
 * Returns `undefined` when the artifact is not in the central map so
 * callers can fall through to the next tier of their localisation
 * chain (curated per-language entry → English curated → localised
 * default).
 *
 * Alias-group resolution: when the requested filename has no direct
 * entry, we consult {@link aliasGroupFor} (the single source of truth
 * for filename-variant equivalence) so any new alias filename inherits
 * its group's description automatically without having to update this
 * file in lockstep.
 */
export function readerValueFor(file: string, lang: Language): string | undefined {
  const baseName = file.includes('/') ? file.slice(file.lastIndexOf('/') + 1) : file;
  const direct = READER_VALUE_I18N[file]?.[lang] ?? READER_VALUE_I18N[baseName]?.[lang];
  if (direct !== undefined) return direct;
  const aliases = aliasGroupFor(baseName);
  if (aliases) {
    for (const alias of aliases) {
      if (alias === baseName) continue;
      const value = READER_VALUE_I18N[alias]?.[lang];
      if (value !== undefined) return value;
    }
  }
  return undefined;
}
