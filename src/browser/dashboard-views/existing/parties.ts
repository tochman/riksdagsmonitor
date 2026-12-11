/**
 * @module DashboardViews/Existing/Parties
 * @description The Parties dashboard's main view (US-0106 U8, US7.1,
 * AC7.1.1, AC7.1.4), as its refined board draws it. For the picked year
 * (the three newest full years, under "Year"): one bar per party with the
 * share of votes it was on the winning side of, highest first and equal
 * shares in party-code order, labelled with the party's full name and code,
 * and a thin bar for the same year of the last term, four years earlier.
 * The "In short" summary names the parties at the top share and the next
 * party, then the parties that were in government in the comparison year and
 * have lost the most ground. Four key figures: the top party's winning share
 * (equal whole percents broken by seats), the votes held in the chamber, the
 * largest fall in a party's winning share in points, and the chamber's
 * presence. The drill-down lists the members who voted against the party
 * line, names as plain text (AC7.1.4; U12 makes them profile links).
 *
 * It reads two prepared files: `parties-performance.csv` (first, so its data
 * date, the end of the newest full year, is the chart's and the figures'
 * date) and the Attendance page's `attendance.csv` for the presence. The
 * drill-down's `parties-rebels.csv` loads only when a bar is picked, once for
 * every bar, so a failure there shows the panel's failed state and never the
 * chart's. Shares are whole percents in the bars, sentences and figures, and
 * keep one decimal in the table. Earlier (U5) this view showed the votes
 * recorded per party; the old module's four charts are gone (AC7.1.3).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { loadTables } from '../../dashboard-framework/load.js';
import type {
  DashboardView,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadResult,
  LoadedTables,
  PeriodOption,
  TableSpec,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { listText, partyFullName, partyName, rankDescending, show, viewKey } from '../shared.js';
import { SUMMARY_SOURCES } from '../summaries/common.js';
import { parseAttendanceSummary } from '../summaries/attendance.js';
import {
  PARTIES_SOURCES,
  parsePartiesPerformance,
  parsePartiesRebels,
  type PartyPerformance,
  type RebelRow,
} from '../summaries/parties.js';
import { isPersonId, profilePath } from '../summaries/profiles.js';
import { oneDecimal } from './common.js';

const ID = 'parties';
const key = (name: string): string => viewKey(ID, name);

/** The comparison year is the same year of the last term, four years before the picked one (2025 against 2021). */
export const COMPARE_YEARS = 4;
/** The picker offers this many of the newest full years. */
export const PERIOD_COUNT = 3;
/** From this winning share, every government party "wins nearly every vote". */
const NEARLY_ALL = 95;
/** The finding names at most this many parties that lost the most ground. */
const MOST_GROUND_LOST = 2;
/** A share within this many points of a simple fraction is written as the fraction ("three in four"). */
const FRACTION_MARGIN = 2.5;
/** The simple fractions the summary writes in words, by text key. */
const FRACTIONS: readonly (readonly [string, number])[] = [
  ['quarter', 25], ['third', 100 / 3], ['half', 50], ['twoThirds', 200 / 3], ['threeQuarters', 75], ['nineTenths', 90],
];
/** The Politician dashboard, where every member can be opened; it has no party filter yet (U11). */
export const POLITICIAN_DASHBOARD = '/politician-dashboard.html';

/** Loads the drill-down's members file. */
export type LoadRebels = () => Promise<LoadResult>;

/** What the view reads: every party's full years, and the chamber's presence per year. */
export interface PartiesData {
  readonly years: readonly PartyPerformance[];
  /** The share of the chamber's votes members were present for, 0–100, per year. */
  readonly presence: ReadonlyMap<number, number>;
}

/** One party in the picked year, with its share four years earlier. */
interface PartyRow {
  readonly party: string;
  readonly share: number;
  readonly earlier: number | null;
  readonly year: PartyPerformance;
  readonly before: PartyPerformance | null;
}

/** The whole percent a bar, a sentence or a figure shows. */
const whole = (share: number): number => Math.round(share);

/** The years of `data` with a winning share, by party. */
function sharesIn(data: PartiesData, year: number): Map<string, PartyPerformance> {
  return new Map(data.years.filter((y) => y.year === year && y.winningShare !== null).map((y) => [y.party, y]));
}

function rowsOf(data: PartiesData, year: number): PartyRow[] {
  const before = sharesIn(data, year - COMPARE_YEARS);
  const rows = [...sharesIn(data, year).values()].map((y): PartyRow => {
    const earlier = before.get(y.party) ?? null;
    return { party: y.party, share: y.winningShare!, earlier: earlier?.winningShare ?? null, year: y, before: earlier };
  });
  // Equal shares: the larger party (by seats) first, then party code (maintainer, U8 review).
  return [...rows].sort((a, b) => b.share - a.share
    || (b.year.members ?? 0) - (a.year.members ?? 0)
    || a.party.localeCompare(b.party, 'sv'));
}

/** The parties at the top whole percent, largest first by seats, equal seats by code. */
function topParties(rows: readonly PartyRow[]): PartyRow[] {
  const top = whole(rows[0]!.share);
  return rankDescending(rows.filter((r) => whole(r.share) === top), (r) => r.year.members ?? 0, (r) => r.party);
}

/** The parties whose share fell since four years earlier, the largest fall first. */
function fallers(rows: readonly PartyRow[]): PartyRow[] {
  const change = (r: PartyRow): number => r.share - (r.earlier ?? 0);
  return rows.filter((r) => r.earlier !== null && change(r) < 0).sort((a, b) => change(a) - change(b) || a.party.localeCompare(b.party, 'sv'));
}

/** Party names as one list in the reader's language ("Green Party and Social Democrats"). */
function namesOf(rows: readonly PartyRow[], context: ViewContext): string {
  return listText(rows.map((r) => partyFullName(r.party, context.text)), context.lang);
}

/** The simple fraction a share is close to, as its text key name; `null` when none is close. */
function fractionOf(share: number): string | null {
  return FRACTIONS.find(([, value]) => Math.abs(share - value) <= FRACTION_MARGIN)?.[0] ?? null;
}

/** A share in words ("three in four") when it is close to a simple fraction, otherwise as a whole percent. */
function shareWords(share: number, context: ViewContext): string {
  const fraction = fractionOf(share);
  return fraction === null ? show(context, whole(share), 'percent') : context.text(key(`share.${fraction}`));
}

function topSentence(rows: readonly PartyRow[], year: number, context: ViewContext): string {
  const top = topParties(rows);
  const values = { parties: namesOf(top, context), share: show(context, whole(top[0]!.share), 'percent'), year };
  const next = rows.find((r) => whole(r.share) < whole(top[0]!.share));
  if (!next) return context.text(key('summary.topOnly'), values);
  return context.text(key('summary.top'), {
    ...values, next: partyFullName(next.party, context.text), nextShare: shareWords(next.share, context),
  });
}

/** The parties in government in the comparison year that are in opposition in the picked year, the largest fall first. */
function leftGovernment(rows: readonly PartyRow[]): PartyRow[] {
  return fallers(rows).filter((r) => r.before?.inGovernment === true && !r.year.inGovernment);
}

function groundSentence(rows: readonly PartyRow[], year: number, context: ViewContext): string | null {
  const compareYear = year - COMPARE_YEARS;
  const left = leftGovernment(rows);
  if (left.length > 0) {
    const then = Math.min(...left.map((r) => r.earlier!));
    const nowShare = shareWords(Math.max(...left.map((r) => r.share)), context);
    const now = left.length > 1 ? context.text(key('share.orFewer'), { share: nowShare }) : nowShare;
    const template = fractionOf(then) === null ? 'summary.leftGovernmentPercent' : 'summary.leftGovernment';
    return context.text(key(template), { parties: namesOf(left, context), compareYear, then: shareWords(then, context), now });
  }
  const fall = fallers(rows)[0];
  if (!fall) return null;
  return context.text(key('summary.fall'), {
    party: partyFullName(fall.party, context.text),
    compareYear,
    then: show(context, whole(fall.earlier!), 'percent'),
    now: show(context, whole(fall.share), 'percent'),
  });
}

function findingOf(rows: readonly PartyRow[], context: ViewContext): string {
  const government = rows.filter((r) => r.year.inGovernment);
  const losers = fallers(rows).slice(0, MOST_GROUND_LOST);
  const parties = namesOf(losers, context);
  if (government.length > 0 && government.every((r) => r.share >= NEARLY_ALL)) {
    return context.text(key(losers.length > 0 ? 'finding.government' : 'finding.governmentOnly'), { parties });
  }
  const party = partyFullName(topParties(rows)[0]!.party, context.text);
  return context.text(key(losers.length > 0 ? 'finding.top' : 'finding.topOnly'), { party, parties });
}

function figuresOf(rows: readonly PartyRow[], data: PartiesData, year: number, text: Translate): Figure[] {
  const compareYear = year - COMPARE_YEARS;
  const top = topParties(rows)[0]!;
  const lastYear = sharesIn(data, year - 1).get(top.party)?.winningShare;
  const fall = fallers(rows)[0];
  const presence = data.presence.get(year);
  const presenceBefore = data.presence.get(year - 1);
  return [
    { key: 'topShare', label: text(key('figure.topShare'), { year, party: partyFullName(top.party, text) }),
      value: whole(top.share), unit: 'percent', previous: lastYear === null || lastYear === undefined ? null : whole(lastYear) },
    { key: 'votesHeld', label: text(key('figure.votesHeld'), { year }), value: Math.max(...rows.map((r) => r.year.votesHeld)), unit: 'count' },
    fall
      ? { key: 'largestFall', label: text(key('figure.largestFall'), { party: partyFullName(fall.party, text), compareYear }),
        value: whole(fall.share) - whole(fall.earlier!), unit: 'score' }
      : { key: 'largestFall', label: text(key('figure.largestFallNone'), { compareYear }), value: null, unit: 'score',
        reason: key(rows.every((r) => r.earlier === null) ? 'na.noCompare' : 'na.noFall') },
    { key: 'presence', label: text(key('figure.presence'), { year }), value: presence === undefined ? null : whole(presence),
      unit: 'percent', previous: presenceBefore === undefined ? null : whole(presenceBefore), reason: key('na.noPresence') },
  ];
}

function tableOf(rows: readonly PartyRow[], year: number, text: Translate): TableSpec {
  const na = text('dashboardFramework.na.value');
  return {
    caption: text(key('table.caption'), { year, compareYear: year - COMPARE_YEARS }),
    columns: [
      text('dashboardFramework.labels.party'), String(year), String(year - COMPARE_YEARS),
      text(key('table.change')), text(key('table.won'), { year }), text('dashboardFramework.labels.votesHeld'),
    ],
    rows: rows.map((r) => [
      partyName(r.party, text),
      oneDecimal(r.share),
      r.earlier === null ? na : oneDecimal(r.earlier),
      r.earlier === null ? na : oneDecimal(r.share - r.earlier),
      r.year.votesWon,
      r.year.votesHeld,
    ]),
    columnUnits: [null, 'percent', 'percent', 'score', 'count', 'count'],
  };
}

function votesText(votes: number, context: ViewContext): string {
  return votes === 1 ? context.text(key('drill.votesOne')) : context.text(key('drill.votes'), { count: show(context, votes, 'count') });
}

/** The items behind one party's bar: the count line and its top members, or why there are none. */
export function drillItems(party: string, rows: readonly RebelRow[], context: ViewContext): DrillItems {
  const { text } = context;
  const own = rows.filter((r) => r.party === party);
  const count = own.find((r) => r.kind === 'count');
  const members = own.flatMap((r) => (r.kind === 'member' ? [r] : []));
  if (members.length === 0 || !count || count.members === 0) return { items: [], why: text(key('drill.none')) };
  const line = count.members === 1 ? text(key('drill.moreOne')) : text(key('drill.more'), { count: show(context, count.members, 'count') });
  return {
    more: `${line} ${text(key('drill.note'))}`,
    items: members.map((m) => {
      const votes = votesText(m.votesAgainst, context);
      const name = text(key('drill.item'), { name: m.name, party });
      // US-0106 U12 (AC11.2.5): a member with a profile page links to it; a former member stays plain text.
      return m.hasProfile && isPersonId(m.personId)
        ? { name, detail: votes, href: `../${profilePath('member', m.personId)}` }
        : { name, detail: text(key('drill.noProfile'), { detail: votes }) };
    }),
  };
}

/** The members file, loaded once for every bar; a failed load is forgotten, so Try again loads it again. */
function rebelsLoader(load: LoadRebels): () => Promise<readonly RebelRow[]> {
  let pending: Promise<readonly RebelRow[]> | null = null;
  return () => {
    pending ??= load().then((outcome) => {
      if (!outcome.ok) throw new Error(`Could not load ${outcome.file}`);
      return parsePartiesRebels(outcome.tables.rebels ?? []);
    });
    pending.catch(() => { pending = null; });
    return pending;
  };
}

function drillOf(shown: readonly PartyRow[], rebels: () => Promise<readonly RebelRow[]>, context: ViewContext): DrillSpec {
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: async (bar) => drillItems(shown[bar.index]?.party ?? '', await rebels(), context),
    link: { text: context.text(key('drill.link')), href: POLITICIAN_DASHBOARD },
  };
}

function build(data: PartiesData, periodId: string, context: ViewContext, rebels: () => Promise<readonly RebelRow[]>): ViewResult | EmptyResult {
  const year = Number(periodId);
  const rows = rowsOf(data, year);
  if (rows.length === 0) return { empty: true };
  const { text } = context;
  const compareYear = year - COMPARE_YEARS;
  const sentences = [topSentence(rows, year, context), groundSentence(rows, year, context), text(key('summary.pick'))];
  return {
    finding: findingOf(rows, context),
    summary: sentences.filter((s): s is string => s !== null).join(' '),
    figures: figuresOf(rows, data, year, text),
    chart: {
      type: 'bar',
      horizontal: true,
      labels: rows.map((r) => partyName(r.party, text)),
      series: [{ label: String(year), data: rows.map((r) => whole(r.share)) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    comparison: { label: text(key('comparison'), { year: compareYear }), data: rows.map((r) => (r.earlier === null ? null : whole(r.earlier))) },
    drill: drillOf(rows, rebels, context),
    explainer: `${text(key('explainer'), { year, compareYear })} ${text(key('source'))}`,
    table: tableOf(rows, year, text),
  };
}

/** The share of the chamber's votes members were present for, per year, from the Attendance page's file. */
function presenceOf(tables: LoadedTables): Map<number, number> {
  const totals = new Map<number, { votes: number; present: number }>();
  for (const row of parseAttendanceSummary(tables.attendance ?? [])) {
    if (row.votes === null || row.absent === null || row.votes <= 0) continue;
    const total = totals.get(row.year) ?? { votes: 0, present: 0 };
    totals.set(row.year, { votes: total.votes + row.votes, present: total.present + row.votes - row.absent });
  }
  return new Map([...totals].map(([year, t]) => [year, (t.present / t.votes) * 100]));
}

function prepare(tables: LoadedTables): PartiesData {
  return { years: parsePartiesPerformance(tables.performance ?? []), presence: presenceOf(tables) };
}

/** The newest {@link PERIOD_COUNT} years with data, newest first. */
function periods(data: PartiesData): PeriodOption[] {
  const years = [...new Set(data.years.filter((y) => y.winningShare !== null).map((y) => y.year))].sort((a, b) => b - a);
  return years.slice(0, PERIOD_COUNT).map((year) => ({ id: String(year), label: String(year) }));
}

/** The Parties main view, with `load` for the drill-down's members file (the framework's loader by default). */
export function createPartiesView(load: LoadRebels = () => loadTables({ rebels: PARTIES_SOURCES.rebels })): DashboardView<PartiesData> {
  const rebels = rebelsLoader(load);
  return {
    id: ID,
    slug: 'parties',
    sources: { performance: PARTIES_SOURCES.performance, attendance: SUMMARY_SOURCES.attendance },
    prepare,
    periods,
    defaultPeriod: (options) => options[0]?.id,
    periodLabel: 'dashboardFramework.labels.year',
    build: (data, periodId, context) => build(data, periodId, context, rebels),
  };
}

/** The Parties dashboard's main view. */
export const partiesView: DashboardView<PartiesData> = createPartiesView();
