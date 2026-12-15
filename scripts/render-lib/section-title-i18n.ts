/**
 * @module Infrastructure/RenderLib/SectionTitleI18n
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Localised article section titles — single source of truth
 *
 * @description
 * Maps a language-stable, canonical article **section slug** (the normalized
 * `<h2 id>` produced by the aggregator, e.g. `risk-assessment`,
 * `deep-dive-cross-reference-map`) to a localised, journalist-framed section
 * title across all 14 supported {@link Language}s.
 *
 * This is the single source of truth consumed by the in-article Table of
 * Contents ({@link ./article-scannability.js#generateArticleToc}) so that TOC
 * navigation chrome reads in the article's own language even though the
 * aggregated `article.md` body keeps English landmark headings (required by
 * `scripts/validators/article/rules/landmarks.ts`, and matching the
 * English-only analysis body content).
 *
 * Architecture / reuse:
 *   - Sections whose journalist label equals the backing artifact's own title
 *     delegate to the vetted {@link ARTIFACT_TITLE_I18N} constant (no string
 *     duplication) via {@link SLUG_TO_ARTIFACT_FILE}.
 *   - The `per-document-intelligence` section reuses the reader-guide
 *     `perDocLabel` chrome string so both pointers stay in lock-step.
 *   - Journalist-framed sections that intentionally differ from the backing
 *     artifact title (e.g. "Why It Matters" vs "Synthesis Summary") and the
 *     `Deep Dive: …` prefixed sections carry explicit 14-language entries in
 *     {@link JOURNALIST_SECTION_TITLE_I18N}.
 *
 * English values are byte-identical to the current body headings, so callers
 * may safely localise every language including `en`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import type { Language } from '../types/language.js';

import { ARTIFACT_TITLE_I18N } from '../political-intelligence/i18n/artifact-i18n.js';

import { READER_GUIDE_I18N } from './aggregator/reader-guide-i18n/index.js';

/** Per-language section title; `en` is always present as the fallback. */
type SectionLangMap = Record<Language, string> | (Partial<Record<Language, string>> & { en: string });

/**
 * Journalist-framed section titles that do not map 1:1 onto a backing
 * artifact title (or have no single backing artifact), plus the
 * `Deep Dive: …` prefixed deep-dive sections. Keyed by canonical slug.
 *
 * English values match the labels emitted by
 * `scripts/render-lib/aggregator/order.ts` (`SECTION_TITLES`) and the
 * sources/coverage appendices, so localising `en` is a no-op.
 */
const JOURNALIST_SECTION_TITLE_I18N: Record<string, SectionLangMap> = {
  'what-happened': {
    en: 'What Happened', sv: 'Vad som hände',
  },
  'why-it-matters': {
    en: 'Why It Matters', sv: 'Varför det spelar roll',
  },
  'key-findings': {
    en: 'Key Findings', sv: 'Nyckelfynd',
  },
  'analysis-artifact-coverage-report': {
    en: 'Analysis Artifact Coverage Report', sv: 'Täckningsrapport för analysartefakter',
  },
  'deep-dive-classification-results': {
    en: 'Deep Dive: Classification Results', sv: 'Fördjupning: Klassificeringsresultat',
  },
  'deep-dive-cross-reference-map': {
    en: 'Deep Dive: Cross-Reference Map', sv: 'Fördjupning: Korsreferenskarta',
  },
  'deep-dive-methodology--limitations': {
    en: 'Deep Dive: Methodology & Limitations', sv: 'Fördjupning: Metodik och begränsningar',
  },
  'deep-dive-data-download-manifest': {
    en: 'Deep Dive: Data Download Manifest', sv: 'Fördjupning: Datanedladdningsmanifest',
  },
  'deep-dive-political-classification': {
    en: 'Deep Dive: Political Classification', sv: 'Fördjupning: Politisk klassificering',
  },

  // ── Secondary analysis artifacts (stable section headings from order.ts) ──
  'pestle-analysis': {
    en: 'PESTLE Analysis', sv: 'PESTLE-analys',
  },
  'quantitative-swot': {
    en: 'Quantitative SWOT', sv: 'Kvantitativ SWOT',
  },
  'wildcards--black-swans': {
    en: 'Wildcards & Black Swans', sv: 'Jokrar och svarta svanar',
  },
  'political-stride-assessment': {
    en: 'Political STRIDE Assessment', sv: 'Politisk STRIDE-bedömning',
  },
  'cycle-trajectory': {
    en: 'Cycle Trajectory', sv: 'Valcykelns utveckling',
  },
  'election-cycle-analysis': {
    en: 'Election Cycle Analysis', sv: 'Valcykelanalys',
  },
  'parliamentary-season-outlook': {
    en: 'Parliamentary Season Outlook', sv: 'Utsikter för riksdagssäsongen',
  },
  'horizon-pir-roll-forward': {
    en: 'Horizon PIR Roll-Forward', sv: 'Horisont PIR-framskrivning',
  },

  // ── Recurring journalist topical sections ──
  'actor-analysis': {
    en: 'Actor Analysis', sv: 'Aktörsanalys',
  },
  'actor-assessment': {
    en: 'Actor Assessment', sv: 'Aktörsbedömning',
  },
  'actor-network': {
    en: 'Actor Network', sv: 'Aktörsnätverk',
  },
  'civil-society-analysis': {
    en: 'Civil Society Analysis', sv: 'Civilsamhällesanalys',
  },
  'coalition-stability': {
    en: 'Coalition Stability', sv: 'Koalitionsstabilitet',
  },
  'coalition-dynamics': {
    en: 'Coalition Dynamics', sv: 'Koalitionsdynamik',
  },
  'coalition-implications': {
    en: 'Coalition Implications', sv: 'Koalitionsimplikationer',
  },
  'defence-policy-analysis': {
    en: 'Defence Policy Analysis', sv: 'Försvarspolitisk analys',
  },
  'defence-security': {
    en: 'Defence & Security', sv: 'Försvar och säkerhet',
  },
  'economic-policy-analysis': {
    en: 'Economic Policy Analysis', sv: 'Ekonomisk-politisk analys',
  },
  'economic-context': {
    en: 'Economic Context', sv: 'Ekonomisk kontext',
  },
  'economic-impact': {
    en: 'Economic Impact', sv: 'Ekonomisk påverkan',
  },
  'election-proximity-analysis': {
    en: 'Election Proximity Analysis', sv: 'Analys av valnärhet',
  },
  'electoral-implications': {
    en: 'Electoral Implications', sv: 'Valmässiga implikationer',
  },
  'electoral-analysis': {
    en: 'Electoral Analysis', sv: 'Valanalys',
  },
  'electoral-forecast': {
    en: 'Electoral Forecast', sv: 'Valprognos',
  },
  'infrastructure-analysis': {
    en: 'Infrastructure Analysis', sv: 'Infrastrukturanalys',
  },
  'international-context': {
    en: 'International Context', sv: 'Internationell kontext',
  },
  'geopolitical-context': {
    en: 'Geopolitical Context', sv: 'Geopolitisk kontext',
  },
  'eu-context': {
    en: 'EU Context', sv: 'EU-kontext',
  },
  'comparative-context': {
    en: 'Comparative Context', sv: 'Jämförande kontext',
  },
  'comparative-analysis': {
    en: 'Comparative Analysis', sv: 'Jämförande analys',
  },
  'media-narrative-analysis': {
    en: 'Media Narrative Analysis', sv: 'Analys av medienarrativ',
  },
  'media-narrative': {
    en: 'Media Narrative', sv: 'Medienarrativ',
  },
  'media-framing': {
    en: 'Media Framing', sv: 'Medieram',
  },
  'opposition-mapping': {
    en: 'Opposition Mapping', sv: 'Kartläggning av opposition',
  },
  'opposition-analysis': {
    en: 'Opposition Analysis', sv: 'Oppositionsanalys',
  },
  'opposition-response': {
    en: 'Opposition Response', sv: 'Oppositionens reaktion',
  },
  'policy-implications': {
    en: 'Policy Implications', sv: 'Policyimplikationer',
  },
  'policy-impact': {
    en: 'Policy Impact', sv: 'Policypåverkan',
  },
  'policy-domain-analysis': {
    en: 'Policy Domain Analysis', sv: 'Analys av politikområde',
  },
  'social-welfare-analysis': {
    en: 'Social Welfare Analysis', sv: 'Välfärdsanalys',
  },
  'strategic-intelligence-brief': {
    en: 'Strategic Intelligence Brief', sv: 'Strategisk underrättelsebriefing',
  },
  'strategic-implications': {
    en: 'Strategic Implications', sv: 'Strategiska implikationer',
  },
  'timeline-analysis': {
    en: 'Timeline Analysis', sv: 'Tidslinjeanalys',
  },
  'key-developments': {
    en: 'Key Developments', sv: 'Viktiga händelser',
  },
  'key-actors': {
    en: 'Key Actors', sv: 'Nyckelaktörer',
  },
  'party-positions': {
    en: 'Party Positions', sv: 'Partiernas ståndpunkter',
  },
  'political-landscape': {
    en: 'Political Landscape', sv: 'Politiskt landskap',
  },
  'public-opinion': {
    en: 'Public Opinion', sv: 'Opinionsläge',
  },
  'historical-baseline': {
    en: 'Historical Baseline', sv: 'Historisk referenslinje',
  },
  'historical-context': {
    en: 'Historical Context', sv: 'Historisk kontext',
  },
  'horizon-assessment': {
    en: 'Horizon Assessment', sv: 'Horisontbedömning',
  },
  'intelligence-gaps': {
    en: 'Intelligence Gaps', sv: 'Underrättelseluckor',
  },
  'information-gaps': {
    en: 'Information Gaps', sv: 'Informationsluckor',
  },
  'institutional-constraints': {
    en: 'Institutional Constraints', sv: 'Institutionella begränsningar',
  },
  'confidence-calibration': {
    en: 'Confidence Calibration', sv: 'Konfidenskalibrering',
  },
  'confidence-assessment': {
    en: 'Confidence Assessment', sv: 'Konfidensbedömning',
  },
  'risk-register': {
    en: 'Risk Register', sv: 'Riskregister',
  },
  'risk-indicators': {
    en: 'Risk Indicators', sv: 'Riskindikatorer',
  },
  'scenario-tree': {
    en: 'Scenario Tree', sv: 'Scenarioträd',
  },
  'forward-look': {
    en: 'Forward Look', sv: 'Framåtblick',
  },
  'network-analysis': {
    en: 'Network Analysis', sv: 'Nätverksanalys',
  },
  'trend-analysis': {
    en: 'Trend Analysis', sv: 'Trendanalys',
  },
  'voting-analysis': {
    en: 'Voting Analysis', sv: 'Omröstningsanalys',
  },
  'committee-analysis': {
    en: 'Committee Analysis', sv: 'Utskottsanalys',
  },
  'legislative-calendar': {
    en: 'Legislative Calendar', sv: 'Lagstiftningskalender',
  },
  'stakeholder-mapping': {
    en: 'Stakeholder Mapping', sv: 'Intressentkartläggning',
  },
  'methodology-notes': {
    en: 'Methodology Notes', sv: 'Metodanteckningar',
  },

  // ── Source / registry & operational chrome (evening & weekly analyses) ──
  'source-registry': {
    en: 'Source Registry', sv: 'Källregister',
  },
  'source-inventory': {
    en: 'Source Inventory', sv: 'Källinventering',
  },
  'source-quality': {
    en: 'Source Quality', sv: 'Källkvalitet',
  },
  'document-registry': {
    en: 'Document Registry', sv: 'Dokumentregister',
  },
  'analysis-index': {
    en: 'Analysis Index', sv: 'Analysindex',
  },
  'reference-analysis-quality': {
    en: 'Reference Analysis Quality', sv: 'Kvalitet på referensanalys',
  },
  'workflow-audit': {
    en: 'Workflow Audit', sv: 'Granskning av arbetsflöde',
  },
  'mcp-reliability-audit': {
    en: 'MCP Reliability Audit', sv: 'Tillförlitlighetsgranskning av MCP',
  },
  'cross-session-intelligence': {
    en: 'Cross-Session Intelligence', sv: 'Sessionsövergripande underrättelser',
  },
  'cross-run-diff': {
    en: 'Cross-Run Diff', sv: 'Skillnad mellan körningar',
  },
  'session-baseline': {
    en: 'Session Baseline', sv: 'Sessionsbaslinje',
  },
  'diw-scores': {
    en: 'DIW Scores', sv: 'DIW-poäng',
  },
};

/**
 * Sections whose journalist heading equals the backing artifact's own title.
 * The localised string is reused verbatim from {@link ARTIFACT_TITLE_I18N}
 * (keyed by artifact filename) to avoid duplicating vetted translations.
 */
const SLUG_TO_ARTIFACT_FILE: Record<string, string> = {
  'significance-scoring': 'significance-scoring.md',
  'stakeholder-perspectives': 'stakeholder-perspectives.md',
  'coalition-mathematics': 'coalition-mathematics.md',
  'voter-segmentation': 'voter-segmentation.md',
  'forward-indicators': 'forward-indicators.md',
  'scenario-analysis': 'scenario-analysis.md',
  'election-2026-analysis': 'election-2026-analysis.md',
  'risk-assessment': 'risk-assessment.md',
  'swot-analysis': 'swot-analysis.md',
  'threat-analysis': 'threat-analysis.md',
  'historical-parallels': 'historical-parallels.md',
  'comparative-international': 'comparative-international.md',
  'implementation-feasibility': 'implementation-feasibility.md',
  'media-framing-analysis': 'media-framing-analysis.md',
  'devils-advocate': 'devils-advocate.md',
  'stakeholder-map': 'stakeholder-map.md',
};

/**
 * Resolve the localised journalist title for a canonical section `slug`.
 *
 * Resolution order:
 *   1. Explicit journalist / deep-dive override map.
 *   2. `per-document-intelligence` → reader-guide `perDocLabel` (reused).
 *   3. Backing-artifact title via {@link ARTIFACT_TITLE_I18N}.
 *
 * Returns `undefined` when the slug has no curated localisation, letting the
 * caller fall back gracefully to the (English) heading text.
 */
export function localizedSectionTitle(slug: string, lang: Language): string | undefined {
  const override = JOURNALIST_SECTION_TITLE_I18N[slug];
  if (override) return override[lang] ?? override.en;

  if (slug === 'per-document-intelligence') {
    const guide = READER_GUIDE_I18N[lang] ?? READER_GUIDE_I18N.en;
    return guide.chrome.perDocLabel;
  }

  const artifactFile = SLUG_TO_ARTIFACT_FILE[slug];
  if (artifactFile) {
    const map = ARTIFACT_TITLE_I18N[artifactFile];
    if (map) return map[lang] ?? map.en;
  }

  return undefined;
}
