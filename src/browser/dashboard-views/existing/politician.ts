/**
 * @module DashboardViews/Existing/Politician
 * @description The Politician dashboard's main view (US-0106 U12, US11.1,
 * AC11.1.1–AC11.1.3), as its refined board draws it. A "Measure" switch
 * (Documents, the default, Votes cast and Absence) in the framework's period
 * control, as Pre-election has, and no comparison bar: the member exports
 * hold one "last year" figure with nothing earlier to compare with. The ten
 * serving members highest on the picked measure, most first and equal values
 * in name order, labelled "<name> (<party>)", a member with no party as
 * "(independent)", with the value beside each bar. A member with no value for
 * the measure (the 18 serving members not in the member risk summary have no
 * vote figures) is left out of that measure's chart, and the note says how
 * many.
 *
 * The "In short" summary, the four key figures and the finding for Documents
 * are built from the documents written in the last year, whichever measure
 * is picked, as drawn: how many members wrote half of all documents (the
 * fewest members, most active first, whose documents reach half the total),
 * the typical member's count (the median), the party with the most members
 * among the ten most active writers, the members with 100 or more, and the
 * members serving now. The finding of the other two measures names the
 * highest value. The drill-down lists the member's last year in figures:
 * documents last year and in all, absence and votes in the last year ("n/a"
 * with the reason for a member not in the risk summary) and a link to the
 * member's profile (AC11.1.3), relative to the page at the site root.
 *
 * It reads one prepared file, `politician-members.csv`; its date, the risk
 * summary's newest record, is the chart's, the figures' and the citation's.
 * The documents note names the newest document in the member export. Earlier
 * (U5) this view counted members per risk level; the Risk dashboard (U17)
 * has its own.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { formatDataDate } from '../../dashboard-framework/data-dates.js';
import type {
  DashboardView,
  DrillItem,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadedTables,
  PeriodOption,
  TableSpec,
  Translate,
  ValueUnit,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { partyFullName, show, viewKey } from '../shared.js';
import { POLITICIAN_SOURCES, parsePoliticianMembers, type PoliticianMember } from '../summaries/politician.js';
import { INDEPENDENT_PARTY, isPersonId, profilePath } from '../summaries/profiles.js';

const ID = 'politician';
const key = (name: string): string => viewKey(ID, name);

/** The three measures of the "Measure" switch, in the order drawn. */
export const MEASURES = ['documents', 'votes', 'absence'] as const;
export type Measure = (typeof MEASURES)[number];

/** The chart shows this many members. */
export const TOP_MEMBERS = 10;

/** The "Members who wrote 100 or more" figure counts members from here up. */
export const MANY_DOCUMENTS = 100;

/** What the view reads: the serving members. */
export interface PoliticianData {
  readonly members: readonly PoliticianMember[];
}

const isMeasure = (value: string): value is Measure => (MEASURES as readonly string[]).includes(value);

const UNITS: Readonly<Record<Measure, ValueUnit>> = { documents: 'count', votes: 'count', absence: 'percent' };

/** A member's value on a measure; `null` when the data has none. */
export function valueOf(member: PoliticianMember, measure: Measure): number | null {
  if (measure === 'documents') return member.documentsLastYear;
  return measure === 'votes' ? member.votesLastYear : member.absenceRate;
}

const byName = (a: PoliticianMember, b: PoliticianMember): number => a.name.localeCompare(b.name, 'sv');

/** The members with a value on `measure`, highest first, equal values in name order. */
export function rankedBy(members: readonly PoliticianMember[], measure: Measure): PoliticianMember[] {
  return members
    .filter((m) => valueOf(m, measure) !== null)
    .sort((a, b) => valueOf(b, measure)! - valueOf(a, measure)! || byName(a, b));
}

/** A member's party as the chart labels it: the code, or "independent" for no party. */
export function partyText(party: string, text: Translate): string {
  return party === INDEPENDENT_PARTY ? text(key('independent')) : party;
}

/** "Name (party)", as the bars and the drill-down heading name a member. */
export function memberLabel(member: PoliticianMember, text: Translate): string {
  return text(key('label'), { name: member.name, party: partyText(member.party, text) });
}

/**
 * The link from a page at the site root (`politician-dashboard.html`) to a
 * member's profile page; `undefined` without a page.
 */
export function memberHref(member: PoliticianMember): string | undefined {
  return member.profile && isPersonId(member.personId) ? profilePath('member', member.personId) : undefined;
}

/** The middle value of `values` (the mean of the two middle ones for an even count), rounded; `null` without values. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2);
}

/** The documents figures the summary, the figures and the finding share. */
interface DocumentFigures {
  readonly counts: readonly number[];
  readonly total: number;
  readonly median: number | null;
  /** The fewest members, most active first, whose documents reach half the total. */
  readonly half: number;
  readonly many: number;
}

function documentFigures(members: readonly PoliticianMember[]): DocumentFigures {
  const counts = members.flatMap((m) => (m.documentsLastYear === null ? [] : [m.documentsLastYear])).sort((a, b) => b - a);
  const total = counts.reduce((sum, n) => sum + n, 0);
  let half = 0;
  for (let sum = 0; half < counts.length && sum * 2 < total; half += 1) sum += counts[half]!;
  return { counts, total, median: median(counts), half, many: counts.filter((n) => n >= MANY_DOCUMENTS).length };
}

/** The party with the most members among `top`, and how many; `null` when two parties share the most or the most is no party. */
function leadingParty(top: readonly PoliticianMember[]): { party: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const m of top) counts.set(m.party, (counts.get(m.party) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (!first || first[0] === INDEPENDENT_PARTY || (second && second[1] === first[1])) return null;
  return { party: first[0], count: first[1] };
}

function summaryOf(data: PoliticianData, docs: DocumentFigures, context: ViewContext): string {
  const { text } = context;
  const count = (value: number): string => show(context, value, 'count');
  const leader = leadingParty(rankedBy(data.members, 'documents').slice(0, TOP_MEMBERS));
  return [
    text(key('summary.concentration'), {
      half: count(docs.half), members: count(data.members.length), median: docs.median === null ? text('dashboardFramework.na.value') : count(docs.median),
    }),
    leader ? text(key('summary.topParty'), { count: count(leader.count), party: partyFullName(leader.party, text) }) : '',
    text(key('summary.pick')),
  ].filter(Boolean).join(' ');
}

function findingOf(shown: readonly PoliticianMember[], data: PoliticianData, measure: Measure, docs: DocumentFigures,
  context: ViewContext): string {
  const { text } = context;
  if (measure === 'documents') {
    const top = shown.reduce((sum, m) => sum + (m.documentsLastYear ?? 0), 0);
    const share = show(context, docs.total > 0 ? Math.round((top / docs.total) * 100) : 0, 'percent');
    return shown.length === TOP_MEMBERS
      ? text(key('finding.documents'), { share })
      : text(key('finding.documentsFew'), { count: show(context, shown.length, 'count'), share });
  }
  const first = shown[0]!;
  const highest = valueOf(first, measure)!;
  if (measure === 'absence') return text(key('finding.absence'), { name: first.name, share: show(context, highest, 'percent') });
  const tied = data.members.filter((m) => m.votesLastYear === highest).length;
  return tied > 1
    ? text(key('finding.votes'), { count: show(context, tied, 'count'), votes: show(context, highest, 'count') })
    : text(key('finding.votesOne'), { name: first.name, votes: show(context, highest, 'count') });
}

function figuresOf(data: PoliticianData, docs: DocumentFigures, text: Translate): Figure[] {
  return [
    { key: 'median', label: text(key('figure.median')), value: docs.median, unit: 'count', previous: null },
    { key: 'half', label: text(key('figure.half')), value: docs.half, unit: 'count', previous: null },
    { key: 'hundred', label: text(key('figure.hundred')), value: docs.many, unit: 'count', previous: null },
    { key: 'serving', label: text(key('figure.serving')), value: data.members.length, unit: 'count', previous: null },
  ];
}

function newestDocument(members: readonly PoliticianMember[]): string | null {
  const dates = members.map((m) => m.lastDocument).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort();
  return dates.at(-1) ?? null;
}

function explainerOf(data: PoliticianData, measure: Measure, context: ViewContext): string {
  const { text } = context;
  const newest = newestDocument(data.members);
  const note = measure === 'documents'
    ? (newest ? text(key('note.documents'), { date: formatDataDate(newest, context.lang) }) : text(key('note.documentsNoDate')))
    : text(key(`note.${measure}`));
  const missing = data.members.filter((m) => !m.inRiskSummary).length;
  const missingNote = measure === 'documents' || missing === 0
    ? ''
    : text(key(missing === 1 ? 'notInRiskOne' : 'notInRisk'), { count: show(context, missing, 'count') });
  return [note, missingNote, text(key('source'))].filter(Boolean).join(' ');
}

function tableOf(shown: readonly PoliticianMember[], measure: Measure, text: Translate): TableSpec {
  return {
    caption: text(key(`table.caption.${measure}`)),
    columns: [text(key('member')), text('dashboardFramework.labels.party'), text(key(`measures.${measure}`))],
    rows: shown.map((m) => [m.name, partyText(m.party, text), valueOf(m, measure)!]),
    columnUnits: [null, null, UNITS[measure]],
  };
}

/** A value in the drill-down, or "n/a" with the reason when the member is not in the risk summary. */
function drillValue(value: number | null, unit: ValueUnit, member: PoliticianMember, context: ViewContext): string {
  if (value !== null) return show(context, value, unit);
  return context.text(key(member.inRiskSummary ? 'drill.none' : 'drill.notInRisk'));
}

/** The member's last year in figures, and the link to their profile when they have one. */
export function drillItems(member: PoliticianMember, context: ViewContext): DrillItems {
  const { text } = context;
  const href = memberHref(member);
  const items: DrillItem[] = [
    { name: text(key('drill.documents')), detail: drillValue(member.documentsLastYear, 'count', member, context) },
    { name: text(key('drill.documentsTotal')), detail: drillValue(member.documentsTotal, 'count', member, context) },
    { name: text(key('drill.absence')), detail: drillValue(member.absenceRate, 'percent', member, context) },
    { name: text(key('drill.votes')), detail: drillValue(member.votesLastYear, 'count', member, context) },
    ...(href ? [{ name: text(key('drill.profile')), detail: '', href }] : []),
  ];
  return { more: text(key('drill.more')), items };
}

function drillOf(shown: readonly PoliticianMember[], context: ViewContext): DrillSpec {
  const { text } = context;
  return {
    title: text(key('drill.title')),
    what: text(key('drill.what')),
    load: async (bar) => {
      const member = shown[bar.index];
      return member ? drillItems(member, context) : { items: [], why: text('dashboardFramework.drill.emptyWhy') };
    },
  };
}

function build(data: PoliticianData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (!isMeasure(periodId)) return { empty: true };
  const measure = periodId;
  const shown = rankedBy(data.members, measure).slice(0, TOP_MEMBERS);
  if (shown.length === 0) return { empty: true };
  const { text } = context;
  const docs = documentFigures(data.members);
  return {
    finding: findingOf(shown, data, measure, docs, context),
    summary: summaryOf(data, docs, context),
    figures: figuresOf(data, docs, text),
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels: shown.map((m) => memberLabel(m, text)),
      series: [{ label: text(key(`measures.${measure}`)), data: shown.map((m) => valueOf(m, measure)) }],
      unit: UNITS[measure],
      labelHeading: text(key('member')),
    },
    drill: drillOf(shown, context),
    explainer: explainerOf(data, measure, context),
    table: tableOf(shown, measure, text),
  };
}

function periods(data: PoliticianData, context: ViewContext): PeriodOption[] {
  if (data.members.length === 0) return [];
  return MEASURES.map((measure) => ({ id: measure, label: context.text(key(`measures.${measure}`)) }));
}

function prepare(tables: LoadedTables): PoliticianData {
  return { members: parsePoliticianMembers(tables.members ?? []) };
}

/** The Politician dashboard's main view. */
export const politicianView: DashboardView<PoliticianData> = {
  id: ID,
  slug: 'politician',
  sources: { members: POLITICIAN_SOURCES.members },
  prepare,
  periods,
  defaultPeriod: (options) => options.find((o) => o.id === 'documents')?.id ?? options[0]?.id,
  periodLabel: key('measure'),
  build,
};
