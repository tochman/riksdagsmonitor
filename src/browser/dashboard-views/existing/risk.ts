/**
 * @module DashboardViews/Existing/Risk
 * @description The Risk dashboard's main view (US-0106 U17, US16.1,
 * AC16.1.1–AC16.1.3), as its refined board draws it and as settled at plan
 * approval. One bar per party with the average risk score (0–100) of its
 * members, serving members and substitutes alike, highest first, the value
 * beside each bar; members who sit for no party are a bar of their own, "No
 * party (<n> members)". There is no comparison bar: the export holds no score
 * for last term.
 *
 * The "In short" summary first says a score is a prompt to look closer, not
 * a judgement (FR4.4), then which kind of warning is most common for serving
 * members, which party scores highest and lowest on average (of the parties,
 * so members for no party are left out of that sentence and of the fourth key
 * figure), and how many members are at high risk. The finding names the
 * highest party and its most common kind of warning. The risk levels are the
 * export's own, used as they are; the note under the chart gives the range of
 * scores each level covers in the data, never a threshold of this site's own.
 *
 * The drill-down names a party's five highest-scoring members, equal scores
 * in name order, each with what raised their score, built from absence and
 * party discipline only (effectiveness is 1 for nearly every member, so it
 * does not tell members apart). A serving member with a profile page links to
 * it (`../profiles/members/<id>.html`, the page sits in `dashboards/`); a
 * substitute has none and stays plain text (FR6.5). "How the scores are
 * built" links to the page's explainer section.
 *
 * It reads one prepared file, `risk-members.csv`; its date, the export's
 * newest warning, is the chart's, the figures' and the citation's. Earlier
 * (U5) this view read `distribution_risk_by_party.csv`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type {
  DashboardView,
  DrillItem,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadedTables,
  TableSpec,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { listText, partyFullName, partyName, rankDescending, show, viewKey } from '../shared.js';
import { INDEPENDENT_PARTY, isPersonId, profilePath } from '../summaries/profiles.js';
import {
  RISK_KINDS,
  levelsShown,
  RISK_SOURCES,
  parseScoredMembers,
  type RiskKind,
  type RiskLevel,
  type ScoredMember,
} from '../summaries/risk.js';
import { oneDecimal, singlePeriod } from './common.js';

const ID = 'risk';
const key = (name: string): string => viewKey(ID, name);

/** The drill-down names this many members per party. */
export const TOP_MEMBERS = 5;

/** The id of the page's explainer section, "How the scores are built". */
export const EXPLAINER_ID = 'risk-explainer';

/** What the Risk views read: every member in the risk summary. */
export interface RiskData {
  readonly members: readonly ScoredMember[];
}

/** One party's members, their average score and how many are at each level. */
export interface PartyGroup {
  readonly party: string;
  readonly members: readonly ScoredMember[];
  /** The average score, to one decimal. */
  readonly average: number;
  readonly levels: Readonly<Record<RiskLevel, number>>;
}

/** Members per level. */
export function countLevels(members: readonly ScoredMember[]): Record<RiskLevel, number> {
  const counts = { MINIMAL: 0, LOW: 0, MEDIUM: 0, HIGH: 0 };
  for (const member of members) counts[member.level] += 1;
  return counts;
}

/** The members grouped by party, highest average first; equal averages in party order. */
export function partyGroups(members: readonly ScoredMember[]): PartyGroup[] {
  const byParty = new Map<string, ScoredMember[]>();
  for (const member of members) byParty.set(member.party, [...(byParty.get(member.party) ?? []), member]);
  const groups = [...byParty].map(([party, own]) => ({
    party,
    members: own,
    average: oneDecimal(own.reduce((sum, m) => sum + m.score, 0) / own.length),
    levels: countLevels(own),
  }));
  return rankDescending(groups, (g) => g.average, (g) => g.party);
}

/** A party bar's label: "Left Party (V)", or "No party (<n> members)". */
export function groupLabel(group: PartyGroup, text: Translate): string {
  if (group.party !== INDEPENDENT_PARTY) return partyName(group.party, text);
  const count = group.members.length;
  return count === 1 ? text(key('noPartyOne')) : text(key('noParty'), { count });
}

/** Warnings of each kind in all, over `members`. */
export function kindTotals(members: readonly ScoredMember[]): Record<RiskKind, number> {
  const totals = Object.fromEntries(RISK_KINDS.map((kind) => [kind, 0])) as Record<RiskKind, number>;
  for (const member of members) for (const kind of RISK_KINDS) totals[kind] += member.warnings[kind] ?? 0;
  return totals;
}

/** The kind with the most warnings over `members`; the export's order breaks a tie. */
export function commonestKind(members: readonly ScoredMember[]): { kind: RiskKind; count: number } {
  const totals = kindTotals(members);
  const kind = RISK_KINDS.reduce((best, k) => (totals[k] > totals[best] ? k : best), RISK_KINDS[0]);
  return { kind, count: totals[kind] };
}

/** The serving members of the Riksdag among `members` (no substitutes). */
export const serving = (members: readonly ScoredMember[]): ScoredMember[] => members.filter((m) => m.serving);

/**
 * What raised a member's score, from absence and party discipline only
 * (settled at plan approval): both → "absence and party discipline"; absence
 * alone → "mostly absence" when it is the largest kind, else "absence";
 * discipline alone → "party discipline"; neither → "other warnings", or "no
 * warnings" when the member has none.
 */
export function raisedBy(member: ScoredMember): string {
  const count = (kind: RiskKind): number => member.warnings[kind] ?? 0;
  const absence = count('absence');
  const discipline = count('discipline');
  if (absence > 0 && discipline > 0) return 'absenceAndDiscipline';
  if (absence > 0) return RISK_KINDS.every((kind) => count(kind) <= absence) ? 'mostlyAbsence' : 'absence';
  if (discipline > 0) return 'discipline';
  const any = (member.total ?? 0) > 0 || RISK_KINDS.some((kind) => count(kind) > 0);
  return any ? 'other' : 'none';
}

/** The link from a page under `dashboards/` to a serving member's profile; `undefined` without one. */
export function memberHref(member: ScoredMember): string | undefined {
  return member.serving && member.profile && isPersonId(member.personId) ? `../${profilePath('member', member.personId)}` : undefined;
}

const byName = (a: ScoredMember, b: ScoredMember): number => a.name.localeCompare(b.name, 'sv');

/** A party's members, highest score first, equal scores in name order. */
export function highestFirst(members: readonly ScoredMember[]): ScoredMember[] {
  return [...members].sort((a, b) => b.score - a.score || byName(a, b));
}

function summaryOf(data: RiskData, parties: readonly PartyGroup[], context: ViewContext): string {
  const { text } = context;
  const count = (value: number): string => show(context, value, 'count');
  const total = data.members.length;
  const high = countLevels(data.members).HIGH;
  const highest = parties[0];
  const lowest = parties.at(-1);
  const highSentence = high === 0
    ? text(key('summary.highNone'), { members: count(total) })
    : text(key(high === 1 ? 'summary.highOne' : 'summary.high'), { high: count(high), members: count(total) });
  return [
    text(key('summary.prompt')),
    text(key('summary.signs'), { kind: text(key(`kindsInText.${commonestKind(serving(data.members)).kind}`)) }),
    highest && lowest && parties.length > 1
      ? text(key('summary.parties'), {
        highest: partyFullName(highest.party, text), high: show(context, highest.average, 'score'),
        lowest: partyFullName(lowest.party, text), low: show(context, lowest.average, 'score'),
      })
      : '',
    highSentence,
  ].filter(Boolean).join(' ');
}

function figuresOf(data: RiskData, parties: readonly PartyGroup[], text: Translate, context: ViewContext): Figure[] {
  const levels = countLevels(data.members);
  const common = commonestKind(serving(data.members));
  const highest = parties[0];
  return [
    { key: 'high', label: text(key('figure.high'), { members: show(context, data.members.length, 'count') }), value: levels.HIGH, unit: 'count', previous: null },
    { key: 'medium', label: text(key('figure.medium')), value: levels.MEDIUM, unit: 'count', previous: null },
    {
      key: 'commonKind',
      // Both forms of the kind's name, so each language can start the label with it or use it mid-sentence.
      label: text(key('figure.commonKind'), { kind: text(key(`kinds.${common.kind}`)), kindInText: text(key(`kindsInText.${common.kind}`)) }),
      value: common.count,
      unit: 'count',
      previous: null,
    },
    {
      key: 'highestParty',
      label: text(key('figure.highestParty'), { party: highest ? partyFullName(highest.party, text) : text('dashboardFramework.na.value') }),
      value: highest?.average ?? null,
      unit: 'score',
      previous: null,
    },
  ];
}

/** "low runs from 10 to 24.9, medium from … and high from …", over the levels the data has. */
function rangesOf(members: readonly ScoredMember[], context: ViewContext): string {
  const ranges = levelsShown(members.map((m) => m.level)).flatMap((level) => {
    const scores = members.filter((m) => m.level === level).map((m) => m.score);
    if (scores.length === 0) return [];
    return [context.text(key(`range.${level}`), {
      from: show(context, Math.min(...scores), 'score'), to: show(context, Math.max(...scores), 'score'),
    })];
  });
  return listText(ranges, context.lang);
}

function explainerOf(data: RiskData, context: ViewContext): string {
  const { text } = context;
  return [text(key('note')), text(key('ranges'), { ranges: rangesOf(data.members, context) }), text(key('source'))].join(' ');
}

function tableOf(parties: readonly PartyGroup[], text: Translate): TableSpec {
  const shown = levelsShown(parties.flatMap((p) => p.members.map((m) => m.level)));
  return {
    caption: text(key('table.caption')),
    columns: [
      text('dashboardFramework.labels.party'), text('dashboardFramework.labels.riskScore'), text(key('members')),
      ...shown.map((level) => text(key(`levels.${level}`))),
    ],
    rows: parties.map((p) => [groupLabel(p, text), p.average, p.members.length, ...shown.map((level) => p.levels[level])]),
    columnUnits: [null, 'score', 'count', ...shown.map(() => 'count' as const)],
  };
}

function memberName(member: ScoredMember, text: Translate): string {
  const party = member.party === INDEPENDENT_PARTY ? text(key('drill.independent')) : member.party;
  return text(key('drill.member'), { name: member.name, party });
}

/** A party's line and its five highest-scoring members, each with what raised the score. */
export function drillItems(group: PartyGroup, context: ViewContext): DrillItems {
  const { text } = context;
  const count = (value: number): string => show(context, value, 'count');
  const items = highestFirst(group.members).slice(0, TOP_MEMBERS).map((member): DrillItem => {
    const href = memberHref(member);
    const detail = text(key('drill.detail'), { score: show(context, member.score, 'score'), raised: text(key(`raised.${raisedBy(member)}`)) });
    return href ? { name: memberName(member, text), detail, href } : { name: memberName(member, text), detail };
  });
  return {
    more: text(key(group.levels.MINIMAL > 0 ? 'drill.moreMinimal' : 'drill.more'), {
      members: count(group.members.length), minimal: count(group.levels.MINIMAL),
      low: count(group.levels.LOW), medium: count(group.levels.MEDIUM), high: count(group.levels.HIGH),
    }),
    items,
  };
}

function drillOf(parties: readonly PartyGroup[], context: ViewContext): DrillSpec {
  const { text } = context;
  return {
    title: text(key('drill.title')),
    what: text(key('drill.what')),
    load: async (bar) => {
      const group = parties[bar.index];
      return group ? drillItems(group, context) : { items: [], why: text('dashboardFramework.drill.emptyWhy') };
    },
    link: { text: text(key('drill.link')), href: `#${EXPLAINER_ID}` },
  };
}

function build(data: RiskData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.members.length === 0) return { empty: true };
  const { text } = context;
  const groups = partyGroups(data.members);
  const parties = groups.filter((g) => g.party !== INDEPENDENT_PARTY);
  const highest = parties[0];
  return {
    finding: highest
      ? text(key('finding'), { party: partyFullName(highest.party, text), kind: text(key(`kindsInText.${commonestKind(serving(highest.members)).kind}`)) })
      : text(key('title')),
    summary: summaryOf(data, parties, context),
    figures: figuresOf(data, parties, text, context),
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels: groups.map((g) => groupLabel(g, text)),
      series: [{ label: text('dashboardFramework.labels.riskScore'), data: groups.map((g) => g.average) }],
      unit: 'score',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    drill: drillOf(groups, context),
    explainer: explainerOf(data, context),
    table: tableOf(groups, text),
  };
}

/** The members of the risk summary from the prepared file. */
export function prepareRisk(tables: LoadedTables): RiskData {
  return { members: parseScoredMembers(tables.members ?? []) };
}

/** The Risk dashboard's main view: average risk score per party. */
export const riskView: DashboardView<RiskData> = {
  id: ID,
  slug: 'risk',
  sources: { members: RISK_SOURCES.members },
  prepare: prepareRisk,
  periods: (data, { text }) => singlePeriod(data.members.length > 0, text),
  build,
};
