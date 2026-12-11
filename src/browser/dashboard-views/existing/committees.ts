/**
 * @module DashboardViews/Existing/Committees
 * @description The Committees dashboard's main view (US-0106 U10, US9.1,
 * AC9.1.1), as its refined board draws it. For the picked year: the "In
 * short" summary, four key figures (the busiest committee's documents, the
 * committee reports the chamber decided, the decisions settled by a vote and
 * the largest fall in a committee's documents since four years earlier), the
 * documents of the top 10 committees with a thin bar for the same committee
 * four years earlier, every committee in the table, and a drill-down to each
 * committee's newest decided reports with how the chamber decided them.
 *
 * It reads three prepared files (`committees-documents.csv`,
 * `committees-decisions.csv`, `committees-latest.csv`), never the 11 MB
 * decisions export. The documents file comes first, so its data date (the
 * end of its newest complete year) is the chart's and the figures' date.
 * Earlier (U5) this view showed only the documents per committee.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { percentOf } from '../../dashboard-framework/model.js';
import type {
  DashboardView,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadedTables,
  PeriodOption,
  TableSpec,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { ciaSource, rankDescending, show, viewKey } from '../shared.js';
import {
  COMMITTEES_SOURCES,
  committeeOf,
  parseDecisionsSummary,
  parseDocumentsSummary,
  parseLatestSummary,
  type CommitteeDocumentCount,
  type DecisionYear,
  type LatestReport,
} from '../summaries/committees.js';
import { oneDecimal } from './common.js';

const ID = 'committees';

/** The comparison year is this many years before the picked one (2025 against 2021). */
export const COMPARE_YEARS = 4;
/** The chart shows this many committees; the table lists every one. */
export const CHART_LIMIT = 10;
/** From this share of decisions won, the summary says "nearly every decision". */
const NEARLY_ALL = 95;
/** Where the Riksdag lists every committee report. */
export const ALL_REPORTS_URL = 'https://www.riksdagen.se/sv/dokument-och-lagar/?doktyp=bet';

const key = (name: string): string => viewKey(ID, name);

/** A committee's name in the interface language (the code itself when it is not a known committee). */
export function committeeName(code: string, text: Translate): string {
  const info = committeeOf(code);
  return info ? text(key(`names.${info.key}`)) : code;
}

/** A committee as charts and tables show it: "Health and Welfare (SoU)". */
export function committeeLabel(code: string, text: Translate): string {
  return text(key('committeeLabel'), { name: committeeName(code, text), code });
}

/** The sum of `value` per committee, in first-seen order. */
export function totalPerCommittee<T extends { readonly committee: string }>(
  rows: readonly T[],
  value: (row: T) => number,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.committee, (totals.get(row.committee) ?? 0) + value(row));
  return totals;
}

/** The lookup key of one committee's cell in a series: `SoU|2025`. */
export function cellOf(committee: string, column: number): string {
  return `${committee}|${column}`;
}

/** Years newest first; the framework shows the first. */
export function newestFirst(years: Iterable<number>): PeriodOption[] {
  return [...new Set(years)].sort((a, b) => b - a).map((year) => ({ id: String(year), label: String(year) }));
}

/** What the view reads. */
export interface CommitteesData {
  readonly documents: readonly CommitteeDocumentCount[];
  readonly decisions: ReadonlyMap<number, DecisionYear>;
  readonly latest: ReadonlyMap<string, readonly LatestReport[]>;
}

/** One committee in the picked year, with its count four years earlier. */
interface CommitteeYear {
  readonly code: string;
  readonly documents: number;
  readonly earlier: number | null;
}

function documentsIn(data: CommitteesData, year: number): Map<string, number> {
  return new Map(data.documents.filter((d) => d.year === year).map((d) => [d.committee, d.documents]));
}

/** Change in percent, one decimal, from `earlier` to `now`; `null` without an earlier value. */
function changePercent(row: CommitteeYear): number | null {
  const change = percentOf(row.earlier === null ? null : row.documents - row.earlier, row.earlier);
  return change === null ? null : oneDecimal(change);
}

/** How many committees with both counts fell and rose, and the risers in chart order. */
function trend(rows: readonly CommitteeYear[]): { compared: number; fell: number; risers: CommitteeYear[] } {
  const compared = rows.filter((r) => r.earlier !== null);
  return {
    compared: compared.length,
    fell: compared.filter((r) => r.documents < (r.earlier ?? 0)).length,
    risers: compared.filter((r) => r.documents > (r.earlier ?? 0)),
  };
}

function findingOf(rows: readonly CommitteeYear[], text: Translate): string {
  const { compared, fell, risers } = trend(rows);
  const committee = committeeName(rows[0]!.code, text);
  if (compared > 0 && fell > compared / 2) return text(key('findingFewer'), { committee });
  if (compared > 0 && risers.length > compared / 2) return text(key('findingMore'), { committee });
  return text(key('findingPlain'), { committee });
}

function busiestSentence(busiest: CommitteeYear, year: number, context: ViewContext): string {
  const values = {
    committee: committeeName(busiest.code, context.text),
    year,
    compareYear: year - COMPARE_YEARS,
    count: show(context, busiest.documents, 'count'),
  };
  if (busiest.earlier === null) return context.text(key('summary.busiestOnly'), values);
  if (busiest.documents < busiest.earlier) return context.text(key('summary.busiestFewer'), values);
  if (busiest.documents > busiest.earlier) return context.text(key('summary.busiestMore'), values);
  return context.text(key('summary.busiestSame'), values);
}

function trendSentence(rows: readonly CommitteeYear[], context: ViewContext): string | null {
  const { compared, fell, risers } = trend(rows);
  if (compared === 0) return null;
  if (fell <= compared / 2) return context.text(key('summary.trendCount'), { fell, total: compared });
  if (risers.length === 0) return context.text(key('summary.trendAllFewer'));
  const names = risers.map((r) => committeeName(r.code, context.text));
  return context.text(key('summary.trendMostFewer'), { risers: new Intl.ListFormat(context.lang, { type: 'conjunction' }).format(names) });
}

function decisionsSentence(decided: DecisionYear | undefined, context: ViewContext): string | null {
  const share = percentOf(decided?.byVote, decided?.decisions);
  const won = percentOf(decided?.committeeWon, decided?.decisions);
  if (share === null || won === null) return null;
  const values = { share: show(context, oneDecimal(share), 'percent'), won: show(context, oneDecimal(won), 'percent') };
  if (won === 100) return context.text(key('summary.decisionsAll'), values);
  if (won >= NEARLY_ALL) return context.text(key('summary.decisionsNearly'), values);
  return context.text(key('summary.decisionsShare'), values);
}

function figuresOf(rows: readonly CommitteeYear[], data: CommitteesData, year: number, text: Translate): Figure[] {
  const busiest = rows[0]!;
  const decided = data.decisions.get(year);
  const byVote = percentOf(decided?.byVote, decided?.decisions);
  const falls = rows.map((r) => ({ code: r.code, change: changePercent(r) }))
    .filter((r): r is { code: string; change: number } => r.change !== null && r.change < 0)
    .sort((a, b) => a.change - b.change);
  const compareYear = year - COMPARE_YEARS;
  const fall = falls[0];
  const noCompare = rows.every((r) => r.earlier === null);
  return [
    { key: 'busiest', label: text(key('figure.busiest'), { committee: committeeName(busiest.code, text), year }),
      value: busiest.documents, unit: 'count', previous: documentsIn(data, year - 1).get(busiest.code) ?? null },
    { key: 'reports', label: text(key('figure.reports'), { year }), value: decided?.reportsDecided ?? null,
      unit: 'count', reason: key('na.noDecisions') },
    { key: 'byVote', label: text(key('figure.byVote'), { year }), value: byVote === null ? null : oneDecimal(byVote),
      unit: 'percent', reason: key('na.noDecisions') },
    fall
      ? { key: 'largestFall', label: text(key('figure.largestFall'), { committee: committeeName(fall.code, text), compareYear }),
        value: fall.change, unit: 'percent' }
      : { key: 'largestFall', label: text(key('figure.largestFallNone'), { compareYear }), value: null, unit: 'percent',
        reason: key(noCompare ? 'na.noCompare' : 'na.noFall') },
  ];
}

function drillDetail(report: LatestReport, context: ViewContext): string {
  const date = new Intl.DateTimeFormat(context.lang, { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(`${report.date}T00:00:00Z`));
  const how = `drill.${report.kind}${report.committeeWon ? 'Won' : 'Lost'}`;
  return context.text(key(how), { date });
}

/** The items behind one committee's bar: its newest decided reports, or why there are none. */
export function drillItems(reports: readonly LatestReport[], context: ViewContext): DrillItems {
  if (reports.length === 0) return { items: [], why: context.text(key('drill.none')) };
  return {
    more: reports.length === 1 ? context.text(key('drill.moreOne')) : context.text(key('drill.more'), { count: reports.length }),
    items: reports.map((r) => ({
      name: context.text(key('drill.item'), { title: r.title, report: r.report }),
      detail: drillDetail(r, context),
      ...(r.link ? { href: r.link } : {}),
    })),
  };
}

function drillOf(shown: readonly CommitteeYear[], data: CommitteesData, context: ViewContext): DrillSpec {
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: (bar) => Promise.resolve(drillItems(data.latest.get(shown[bar.index]?.code ?? '') ?? [], context)),
    link: { text: context.text(key('drill.link')), href: ALL_REPORTS_URL },
  };
}

function tableOf(rows: readonly CommitteeYear[], year: number, text: Translate): TableSpec {
  return {
    caption: text(key('table.caption'), { year, compareYear: year - COMPARE_YEARS }),
    columns: [text('dashboardFramework.labels.committee'), String(year), String(year - COMPARE_YEARS)],
    rows: rows.map((r) => [committeeLabel(r.code, text), r.documents, r.earlier ?? text('dashboardFramework.na.value')]),
    columnUnits: [null, 'count', 'count'],
  };
}

function rowsOf(data: CommitteesData, year: number): CommitteeYear[] {
  const earlier = documentsIn(data, year - COMPARE_YEARS);
  const rows = [...documentsIn(data, year)].map(([code, documents]) => ({ code, documents, earlier: earlier.get(code) ?? null }));
  return rankDescending(rows, (r) => r.documents, (r) => r.code);
}

function build(data: CommitteesData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  const rows = rowsOf(data, year);
  if (rows.length === 0) return { empty: true };
  const { text } = context;
  const shown = rows.slice(0, CHART_LIMIT);
  const sentences = [busiestSentence(rows[0]!, year, context), trendSentence(rows, context), decisionsSentence(data.decisions.get(year), context)];
  const note = rows.length > CHART_LIMIT ? 'explainer' : 'explainerAll';
  return {
    finding: findingOf(rows, text),
    summary: sentences.filter((s): s is string => s !== null).join(' '),
    figures: figuresOf(rows, data, year, text),
    chart: {
      type: 'bar',
      horizontal: true,
      labels: shown.map((r) => committeeLabel(r.code, text)),
      series: [{ label: String(year), data: shown.map((r) => r.documents) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.committee'),
    },
    comparison: { label: String(year - COMPARE_YEARS), data: shown.map((r) => r.earlier) },
    drill: drillOf(shown, data, context),
    explainer: text(key(note), { year, compareYear: year - COMPARE_YEARS, shown: shown.length, total: rows.length }),
    table: tableOf(rows, year, text),
  };
}

function prepare(tables: LoadedTables): CommitteesData {
  const latest = new Map<string, LatestReport[]>();
  for (const report of parseLatestSummary(tables.latest ?? [])) {
    latest.set(report.committee, [...(latest.get(report.committee) ?? []), report]);
  }
  return {
    documents: parseDocumentsSummary(tables.documents ?? []),
    decisions: new Map(parseDecisionsSummary(tables.decisions ?? []).map((d) => [d.year, d])),
    latest,
  };
}

/** The Committees dashboard's main view. */
export const committeesView: DashboardView<CommitteesData> = {
  id: ID,
  slug: 'committees',
  sources: { documents: COMMITTEES_SOURCES.documents, decisions: COMMITTEES_SOURCES.decisions, latest: COMMITTEES_SOURCES.latest },
  fullSource: ciaSource('distribution_annual_committee_documents.csv'),
  prepare,
  periods: (data) => newestFirst(data.documents.map((d) => d.year)),
  defaultPeriod: (options) => options[0]?.id,
  build,
};
