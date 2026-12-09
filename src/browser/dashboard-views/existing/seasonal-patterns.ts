/**
 * @module DashboardViews/Existing/SeasonalPatterns
 * @description The Seasonal patterns dashboard's main view (US-0106 U15,
 * US14.1, AC14.1.1), as its refined board draws it: one wide column per
 * quarter (January–March to October–December) of the newest full year with
 * a narrow column for the average of that quarter since the data starts; the
 * "In short" summary; four key figures (votes in the quarter with the most
 * votes on average, that quarter's average, documents in the quarter with
 * the most documents, and votes in the quietest quarter); the table; and a
 * drill-down to the quarter in figures (votes and documents, each with its
 * average). The view has one period, so the framework shows no picker.
 *
 * It reads the prepared `seasonal-quarters.csv`, whose data date (the end of
 * the newest quarter) is the figures' date. The newest full year is the
 * newest year with an October–December row; a later, partial year is left
 * out of the chart and the averages. An average is of the years that have a
 * row for the quarter: the export has no row for a quarter without activity.
 * The quarters are picked from the numbers, so the figures follow the data
 * when a new year arrives. Earlier (U5) this view showed the votes per
 * quarter of a chosen year from another export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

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
import { ciaSource, show, viewKey } from '../shared.js';
import {
  SEASONAL_PATTERNS_EXPORTS,
  SEASONAL_PATTERNS_SOURCES,
  parseSeasonalQuartersSummary,
  type SeasonalQuarter,
} from '../summaries/seasonal-patterns.js';
import { known } from './pre-election.js';

const ID = 'seasonal-patterns';
const QUARTERS = [1, 2, 3, 4] as const;
/** The quarters with a fixed name in the figures: the summer break and the motion period. */
const NOTED_QUARTERS: readonly number[] = [3, 4];

/** The full export behind the prepared quarters file: the download under "What this shows". */
export const FULL_QUARTERS_SOURCE = ciaSource(SEASONAL_PATTERNS_EXPORTS.quarters);

const key = (name: string): string => viewKey(ID, name);

/** One quarter of the newest full year with its average over the years up to it. */
export interface QuarterStats {
  readonly quarter: number;
  /** That year's value; `null` when the export has no row or no value for it. */
  readonly votes: number | null;
  readonly documents: number | null;
  /** The mean over the years with a value, whole numbers; `null` when no year has one. */
  readonly averageVotes: number | null;
  readonly averageDocuments: number | null;
  /** How many years up to the newest full year have a row for the quarter. */
  readonly years: number;
}

/** What the view reads: every quarter, the newest full year and the first year in the data. */
export interface SeasonalData {
  readonly quarters: readonly SeasonalQuarter[];
  /** The newest year with an October–December row; `null` without one. */
  readonly fullYear: number | null;
  readonly firstYear: number | null;
}

function mean(values: readonly (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  return present.length === 0 ? null : Math.round(present.reduce((sum, v) => sum + v, 0) / present.length);
}

/** Each quarter of `year` with its average over the years up to `year` that have a row. */
export function quarterStats(quarters: readonly SeasonalQuarter[], year: number): QuarterStats[] {
  return QUARTERS.map((quarter) => {
    const rows = quarters.filter((q) => q.quarter === quarter && q.year <= year);
    const own = rows.find((q) => q.year === year);
    return {
      quarter,
      votes: own?.votes ?? null,
      documents: own?.documents ?? null,
      averageVotes: mean(rows.map((q) => q.votes)),
      averageDocuments: mean(rows.map((q) => q.documents)),
      years: rows.length,
    };
  });
}

/** The quarter with the highest (or, with `lowest`, the lowest) value; earlier quarters win ties. */
function pick(stats: readonly QuarterStats[], value: (s: QuarterStats) => number | null, lowest = false): QuarterStats | null {
  let found: QuarterStats | null = null;
  for (const s of stats) {
    const v = value(s);
    if (v === null) continue;
    const best = found === null ? null : value(found);
    if (best === null || (lowest ? v < best : v > best)) found = s;
  }
  return found;
}

/** How the newest full year's votes in a quarter compare with the quarter's average. */
type Against = 'more' | 'fewer' | 'same' | 'plain';

function against(stats: QuarterStats): Against {
  const votes = known(stats.votes);
  if (votes === null || stats.averageVotes === null) return 'plain';
  if (votes === stats.averageVotes) return 'same';
  return votes > stats.averageVotes ? 'more' : 'fewer';
}

function countText(value: number | null, context: ViewContext): string {
  return value === null ? context.text('dashboardFramework.na.value') : show(context, value, 'count');
}

const quarterText = (text: Translate, kind: string, quarter: number): string => text(key(`quarters.${kind}.${quarter}`));

/** The busiest quarter's sentence, the documents sentence and the prompt. */
function summaryOf(stats: readonly QuarterStats[], busiest: QuarterStats, year: number, context: ViewContext): string {
  const { text } = context;
  const sentences = [text(key(`summary.peak.${against(busiest)}`), {
    quarter: quarterText(text, 'peakWords', busiest.quarter), year,
    count: countText(known(busiest.votes), context), average: countText(busiest.averageVotes, context),
  })];
  const writing = pick(stats, (s) => known(s.documents));
  if (writing) {
    const total = stats.reduce((sum, s) => sum + (s.documents ?? 0), 0);
    sentences.push(writing.documents! * 2 > total
      ? text(key(`summary.documents.most.${writing.quarter}`))
      : text(key('summary.documents.top'), { year, quarter: quarterText(text, 'words', writing.quarter) }));
  }
  sentences.push(text(key('summary.pick')));
  return sentences.join(' ');
}

/** A figure for one quarter of `year`, named with its fixed name when it has one ("the summer break"). */
function quarterFigure(figureKey: string, measure: 'votes' | 'documents', stats: QuarterStats | null, year: number, text: Translate): Figure {
  const reason = key('na.noValue');
  if (!stats) return { key: figureKey, label: text(key(`figure.${figureKey}None`), { year }), value: null, unit: 'count', previous: null, reason };
  const quarter = quarterText(text, 'long', stats.quarter);
  const noted = NOTED_QUARTERS.includes(stats.quarter);
  const label = noted
    ? text(key(`figure.${measure}Noted`), { quarter, year, note: quarterText(text, 'note', stats.quarter) })
    : text(key(`figure.${measure}`), { quarter, year });
  return { key: figureKey, label, value: known(stats[measure]), unit: 'count', previous: null, reason };
}

function figuresOf(stats: readonly QuarterStats[], busiest: QuarterStats, data: SeasonalData, year: number, text: Translate): Figure[] {
  const average: Figure = {
    key: 'average',
    label: text(key('figure.average'), { quarter: quarterText(text, 'long', busiest.quarter), first: data.firstYear ?? year }),
    value: known(busiest.averageVotes), unit: 'count', previous: null, reason: key('na.noValue'),
  };
  return [
    quarterFigure('busiest', 'votes', busiest, year, text),
    average,
    quarterFigure('documents', 'documents', pick(stats, (s) => known(s.documents)), year, text),
    quarterFigure('quietest', 'votes', pick(stats, (s) => s.averageVotes, true), year, text),
  ];
}

/** "254 (average 208)"; the count alone when there is no average. */
function withAverage(value: number | null, average: number | null, context: ViewContext): string {
  const count = countText(known(value), context);
  return average === null ? count : context.text(key('drill.withAverage'), { count, average: countText(average, context) });
}

/** The quarter in figures, behind one column. */
export function drillItems(stats: QuarterStats | undefined, year: number, first: number, context: ViewContext): DrillItems {
  const { text } = context;
  if (!stats || stats.years === 0) return { items: [], why: text(key('drill.none')) };
  return {
    more: text(key('drill.more'), { quarter: quarterText(text, 'short', stats.quarter), year, first }),
    items: [
      { name: text(key('drill.votes')), detail: withAverage(stats.votes, stats.averageVotes, context) },
      { name: text(key('drill.documents')), detail: withAverage(stats.documents, stats.averageDocuments, context) },
    ],
  };
}

function drillOf(stats: readonly QuarterStats[], year: number, first: number, context: ViewContext): DrillSpec {
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: (bar) => Promise.resolve(drillItems(stats[bar.index], year, first, context)),
    link: { text: context.text(key('drill.link'), { first }), href: SEASONAL_PATTERNS_SOURCES.quarters.path },
  };
}

/** "January–June": the months of the partial year after the newest full year; `null` without one. */
function partialMonths(data: SeasonalData, year: number, text: Translate): { year: number; months: string } | null {
  const later = data.quarters.filter((q) => q.year > year);
  if (later.length === 0) return null;
  const partial = Math.max(...later.map((q) => q.year));
  const quarters = later.filter((q) => q.year === partial).map((q) => q.quarter);
  const from = quarterText(text, 'from', Math.min(...quarters));
  const to = quarterText(text, 'to', Math.max(...quarters));
  return { year: partial, months: `${from}–${to}` };
}

function explainerOf(stats: readonly QuarterStats[], data: SeasonalData, year: number, first: number, text: Translate): string {
  const partial = partialMonths(data, year, text);
  const fewest = pick(stats, (s) => s.years, true);
  const most = Math.max(...stats.map((s) => s.years));
  return [
    text(key('explainer.main'), { year, first }),
    partial === null
      ? text(key('explainer.fullYear'), { year })
      : text(key('explainer.fullYearPartial'), { year, partial: partial.year, months: partial.months }),
    fewest === null || fewest.years === most
      ? text(key('explainer.averageAll'), { from: first, to: year })
      : text(key('explainer.average'), { quarter: quarterText(text, 'long', fewest.quarter), count: fewest.years, from: first, to: year }),
  ].join(' ');
}

function tableOf(stats: readonly QuarterStats[], year: number, first: number, text: Translate): TableSpec {
  const na = text('dashboardFramework.na.value');
  return {
    caption: text(key('table.caption'), { year, first }),
    columns: [text(key('table.quarter')), String(year), text(key('series.average'), { from: first, to: year })],
    rows: stats.map((s) => [quarterText(text, 'short', s.quarter), known(s.votes) ?? na, s.averageVotes ?? na]),
    columnUnits: [null, 'count', 'count'],
  };
}

function build(data: SeasonalData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = data.fullYear;
  if (year === null || periodId !== String(year)) return { empty: true };
  const { text } = context;
  const first = data.firstYear ?? year;
  const stats = quarterStats(data.quarters, year);
  const busiest = pick(stats, (s) => s.averageVotes);
  if (!busiest) return { empty: true };
  const findingKind = against(busiest);
  return {
    finding: text(key(`finding.${findingKind}`), { when: quarterText(text, 'peak', busiest.quarter), year }),
    summary: summaryOf(stats, busiest, year, context),
    figures: figuresOf(stats, busiest, data, year, text),
    chart: {
      type: 'bar',
      labels: stats.map((s) => quarterText(text, 'short', s.quarter)),
      series: [{ label: String(year), data: stats.map((s) => known(s.votes)) }],
      unit: 'count',
      labelHeading: text(key('table.quarter')),
    },
    comparison: { label: text(key('series.average'), { from: first, to: year }), data: stats.map((s) => s.averageVotes) },
    drill: drillOf(stats, year, first, context),
    explainer: explainerOf(stats, data, year, first, text),
    table: tableOf(stats, year, first, text),
  };
}

function periods(data: SeasonalData): PeriodOption[] {
  return data.fullYear === null ? [] : [{ id: String(data.fullYear), label: String(data.fullYear) }];
}

function prepare(tables: LoadedTables): SeasonalData {
  const quarters = parseSeasonalQuartersSummary(tables.quarters ?? []).sort((a, b) => a.year - b.year || a.quarter - b.quarter);
  const fullYears = quarters.filter((q) => q.quarter === 4).map((q) => q.year);
  return {
    quarters,
    fullYear: fullYears.length > 0 ? Math.max(...fullYears) : null,
    firstYear: quarters[0]?.year ?? null,
  };
}

/** The Seasonal patterns dashboard's main view. */
export const seasonalPatternsView: DashboardView<SeasonalData> = {
  id: ID,
  slug: 'seasonal-patterns',
  sources: { quarters: SEASONAL_PATTERNS_SOURCES.quarters },
  fullSource: FULL_QUARTERS_SOURCE,
  prepare,
  periods,
  build,
};
