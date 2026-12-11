/**
 * @module DashboardViews/Existing/AnomalyDetection
 * @description The Anomaly detection dashboard's main view (US-0106 U16,
 * US15.1, AC15.1.1, AC15.1.2), as its refined board draws it: one bar per
 * unusual quarter in the picked period ("Since 2020" or "Since 2002"),
 * oldest first, valued at its largest distance from normal in standard
 * deviations; the "In short" summary; four key figures (the unusual
 * quarters, attendance in the pandemic quarters against a usual attendance,
 * the newest unusual quarter's driving measure and the largest distance);
 * and a drill-down to what drove each quarter (votes against usual,
 * documents and attendance, each with its distance).
 *
 * It reads the prepared `anomaly-quarters.csv`, whose data date (the end of
 * the newest quarter the anomaly export marks) is the chart's and the
 * figures' date, and `anomaly-timeline.csv`, every quarter of the quarterly
 * export. A quarter is unusual when the export gives it one of its four
 * anomaly kinds; `NO_ANOMALY` quarters are left out. The usual attendance is
 * the average of the timeline quarters not driven by attendance, because the
 * export's own baseline includes the pandemic quarters. "The pandemic
 * quarters" is a fixed, dated label for the attendance-driven quarters from
 * April 2020 to June 2021 (settled at plan approval); any other
 * attendance-driven quarter is "driven by attendance". Earlier (U5) this view
 * counted the unusual quarters by kind.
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
  PeriodOption,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { ciaSource, show, viewKey } from '../shared.js';
import {
  ANOMALY_DETECTION_EXPORTS,
  ANOMALY_DETECTION_SOURCES,
  parseAnomalyQuartersSummary,
  parseAnomalyTimelineSummary,
  type AnomalyQuarter,
  type TimelineQuarter,
} from '../summaries/anomaly-detection.js';

const ID = 'anomaly-detection';

/** The full export behind the prepared quarters file: the download under "What this shows". */
export const FULL_QUARTERS_SOURCE = ciaSource(ANOMALY_DETECTION_EXPORTS.quarters);
/** The first year of the "Since 2020" period, as the board draws it. */
export const RECENT_FROM = 2020;
/** The pandemic quarters: attendance-driven quarters from April–June 2020 to April–June 2021. */
export const PANDEMIC = { from: { year: 2020, quarter: 2 }, to: { year: 2021, quarter: 2 } } as const;
/** Count words are used up to this number; larger counts are written in digits. */
const COUNT_WORDS = 20;

/** The measures behind a distance. */
export const MEASURES = ['votes', 'documents', 'attendance'] as const;
export type Measure = (typeof MEASURES)[number];

/** The measures that drove a quarter, by the export's own kind. */
export const KIND_MEASURES: Readonly<Record<string, readonly Measure[]>> = {
  BALLOT_ANOMALY: ['votes'],
  DOCUMENT_ANOMALY: ['documents'],
  ATTENDANCE_ANOMALY: ['attendance'],
  BALLOT_ATTENDANCE_ANOMALY: ['votes', 'attendance'],
};

/** The text key suffix of each kind's "Driven by ..." line. */
const DRIVEN: Readonly<Record<string, string>> = {
  BALLOT_ANOMALY: 'votes',
  DOCUMENT_ANOMALY: 'documents',
  ATTENDANCE_ANOMALY: 'attendance',
  BALLOT_ATTENDANCE_ANOMALY: 'votesAttendance',
};

const key = (name: string): string => viewKey(ID, name);
const PERIOD_PREFIX = 'since-';

/** A count or share the data has; a zero or a missing value is `null` and shows "n/a" (FR2.4). */
export function known(value: number | null | undefined): number | null {
  return value === null || value === undefined || !Number.isFinite(value) || value === 0 ? null : value;
}

/** A value to one decimal, rounded half away from zero as the reader's numbers are, and never `-0`. */
export function tenth(value: number): number {
  const rounded = (Math.sign(value) * Math.round(Math.abs(value) * 10)) / 10;
  return rounded === 0 ? 0 : rounded;
}

/** A distance to one decimal, or `null` when the data has none. */
export function tenthOrNull(value: number | null): number | null {
  return value === null ? null : tenth(value);
}

/** A quarter as the chart labels it: "2020 Apr–Jun". */
export function quarterLabel(q: Pick<TimelineQuarter, 'year' | 'quarter'>, text: Translate): string {
  return `${q.year} ${text(key(`quarters.short.${q.quarter}`))}`;
}

/** What the view reads: the unusual quarters, the first year of the timeline and the usual attendance. */
export interface AnomalyData {
  /** The quarters the export gives an anomaly kind, oldest first. */
  readonly unusual: readonly AnomalyQuarter[];
  /** The first year of the timeline (or of the quarters, without a timeline); `null` without data. */
  readonly firstYear: number | null;
  /** The average attendance of the timeline quarters not driven by attendance; `null` when there are none. */
  readonly usualAttendance: number | null;
}

const measuresOf = (q: AnomalyQuarter): readonly Measure[] => KIND_MEASURES[q.kind] ?? [];
const byAttendance = (q: AnomalyQuarter): boolean => measuresOf(q).includes('attendance');
const ordinal = (q: Pick<TimelineQuarter, 'year' | 'quarter'>): number => q.year * 4 + q.quarter;

/** Orders quarters oldest first. */
export function byQuarter(a: Pick<TimelineQuarter, 'year' | 'quarter'>, b: Pick<TimelineQuarter, 'year' | 'quarter'>): number {
  return ordinal(a) - ordinal(b);
}

/** An attendance-driven quarter from April 2020 to June 2021. */
export function isPandemic(q: AnomalyQuarter): boolean {
  return byAttendance(q) && ordinal(q) >= ordinal(PANDEMIC.from) && ordinal(q) <= ordinal(PANDEMIC.to);
}

const distanceOf = (q: AnomalyQuarter, measure: Measure): number | null =>
  measure === 'votes' ? q.votesDistance : measure === 'documents' ? q.documentsDistance : q.attendanceDistance;

/** The driving measure farthest from normal: the one the summary and the key figure name. */
function leadMeasure(q: AnomalyQuarter): Measure {
  const measures = measuresOf(q);
  return measures.reduce((lead, m) => (Math.abs(distanceOf(q, m) ?? 0) > Math.abs(distanceOf(q, lead) ?? 0) ? m : lead), measures[0]!);
}

/** Whether a distance lies below or above normal. */
const directionOf = (distance: number | null): 'low' | 'high' => ((distance ?? 0) < 0 ? 'low' : 'high');

function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length;
}

const startOf = (periodId: string): number | null => {
  const year = Number(periodId.slice(PERIOD_PREFIX.length));
  return periodId.startsWith(PERIOD_PREFIX) && Number.isInteger(year) ? year : null;
};

/** The period's start years, oldest last as drawn: 2020 first, then the first year of the data. */
function periodStarts(data: AnomalyData): number[] {
  if (data.firstYear === null || data.unusual.length === 0) return [];
  return data.firstYear < RECENT_FROM ? [RECENT_FROM, data.firstYear] : [data.firstYear];
}

const countText = (value: number | null, context: ViewContext): string =>
  value === null ? context.text('dashboardFramework.na.value') : show(context, value, 'count');
const percentText = (value: number | null, context: ViewContext): string =>
  value === null ? context.text('dashboardFramework.na.value') : show(context, Math.round(value), 'percent');

/** A distance with one decimal and its sign: "-2.7", "0.0". */
export function distanceText(value: number, lang: string): string {
  return new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'negative' }).format(tenth(value));
}

/** A count as a word at the start of a sentence ("Eight"), or in digits above twenty. */
function countWord(count: number, context: ViewContext): string {
  return count >= 1 && count <= COUNT_WORDS ? context.text(key(`countWords.${count}`)) : show(context, count, 'count');
}

/** The finding's first part: what most unusual quarters of the period had in common. */
function commonPart(quarters: readonly AnomalyQuarter[], year: number, text: Translate): string {
  if (quarters.filter(isPandemic).length * 2 > quarters.length) return text(key('finding.pandemic'), { year });
  const counts = MEASURES.map((m) => quarters.filter((q) => measuresOf(q).includes(m)).length);
  const top = counts.indexOf(Math.max(...counts));
  const measure = text(key(`measure.${MEASURES[top]!}`));
  return text(key(counts[top]! * 2 > quarters.length ? 'finding.most' : 'finding.often'), { year, measure });
}

/** The finding's second part: when the newest unusual quarter was and what made it stand out. */
function newestPart(newest: AnomalyQuarter, text: Translate): string {
  const measure = leadMeasure(newest);
  return text(key('finding.newest'), {
    when: text(key(`when.${newest.quarter}`), { year: newest.year }),
    what: text(key(`what.${measure}.${directionOf(distanceOf(newest, measure))}`)),
  });
}

/** The quarters that show attendance: the pandemic ones when there are any, otherwise every attendance-driven one. */
function attendanceGroup(quarters: readonly AnomalyQuarter[]): { readonly pandemic: boolean; readonly quarters: AnomalyQuarter[] } {
  const pandemic = quarters.filter(isPandemic);
  return pandemic.length > 0 ? { pandemic: true, quarters: pandemic } : { pandemic: false, quarters: quarters.filter(byAttendance) };
}

function attendanceOf(quarters: readonly AnomalyQuarter[]): number | null {
  const value = average(quarters.map((q) => known(q.attendance)).filter((v): v is number => v !== null));
  return value === null ? null : Math.round(value);
}

/** The sentences on attendance: the pandemic quarters, then any other attendance-driven quarters. */
function attendanceSentences(quarters: readonly AnomalyQuarter[], context: ViewContext): string[] {
  const pandemic = quarters.filter(isPandemic);
  const others = quarters.filter((q) => byAttendance(q) && !isPandemic(q)).length;
  const sentences: string[] = [];
  if (pandemic.length > 0) {
    sentences.push(context.text(key('summary.pandemic'), {
      count: countWord(pandemic.length, context), attendance: percentText(attendanceOf(pandemic), context),
    }));
  }
  if (others > 0) {
    const which = pandemic.length > 0 ? 'attendanceMore' : 'attendance';
    sentences.push(context.text(key(`summary.${which}${others === 1 ? 'One' : 'Many'}`), { count: countWord(others, context) }));
  }
  return sentences;
}

const quarterValues = (q: AnomalyQuarter, context: ViewContext, form: 'long' | 'words'): Record<string, string | number> => ({
  quarter: context.text(key(`quarters.${form}.${q.quarter}`)), year: q.year,
});

/** The newest unusual quarter's driving measure, in a sentence. */
function newestSentence(newest: AnomalyQuarter, context: ViewContext): string {
  const measure = leadMeasure(newest);
  const values = quarterValues(newest, context, 'words');
  const distance = distanceOf(newest, measure);
  const size = distance === null ? context.text('dashboardFramework.na.value') : distanceText(Math.abs(distance), context.lang);
  if (measure === 'votes') {
    const usual = known(newest.usualVotes);
    return context.text(key(usual === null ? 'summary.newest.votesPlain' : 'summary.newest.votes'), {
      ...values, count: countText(known(newest.votes), context), usual: countText(usual === null ? null : Math.round(usual), context),
    });
  }
  const value = measure === 'documents' ? countText(known(newest.documents), context) : percentText(known(newest.attendance), context);
  return context.text(key(`summary.newest.${measure}.${directionOf(distance)}`), { ...values, value, distance: size });
}

function summaryOf(quarters: readonly AnomalyQuarter[], year: number, context: ViewContext): string {
  const count = quarters.length;
  return [
    context.text(key(count === 1 ? 'summary.countOne' : 'summary.countMany'), { count: countWord(count, context), year }),
    ...attendanceSentences(quarters, context),
    newestSentence(quarters.at(-1)!, context),
    context.text(key('summary.pick')),
  ].join(' ');
}

/** The newest unusual quarter's driving measure, as a key figure. */
function newestFigure(newest: AnomalyQuarter, context: ViewContext): Figure {
  const measure = leadMeasure(newest);
  const values = quarterValues(newest, context, 'long');
  const reason = key('na.noValue');
  if (measure === 'votes') {
    const usual = known(newest.usualVotes);
    const label = usual === null
      ? context.text(key('figure.newest.votesPlain'), values)
      : context.text(key('figure.newest.votes'), { ...values, usual: countText(Math.round(usual), context) });
    return { key: 'newest', label, value: known(newest.votes), unit: 'count', previous: null, reason };
  }
  const value = measure === 'documents' ? known(newest.documents) : attendanceOf([newest]);
  return {
    key: 'newest', label: context.text(key(`figure.newest.${measure}`), values), value,
    unit: measure === 'documents' ? 'count' : 'percent', previous: null, reason,
  };
}

function attendanceFigure(quarters: readonly AnomalyQuarter[], data: AnomalyData, context: ViewContext): Figure {
  const group = attendanceGroup(quarters);
  const usual = percentText(data.usualAttendance, context);
  const label = context.text(key(group.pandemic ? 'figure.attendancePandemic' : 'figure.attendanceDriven'), { usual });
  const reason = key(group.quarters.length === 0 ? 'na.noAttendance' : 'na.noValue');
  return { key: 'attendance', label, value: attendanceOf(group.quarters), unit: 'percent', previous: null, reason };
}

function largestOf(quarters: readonly AnomalyQuarter[]): AnomalyQuarter {
  return quarters.reduce((top, q) => ((q.largestDistance ?? 0) > (top.largestDistance ?? 0) ? q : top), quarters[0]!);
}

function figuresOf(quarters: readonly AnomalyQuarter[], data: AnomalyData, year: number, context: ViewContext): Figure[] {
  const largest = largestOf(quarters);
  return [
    { key: 'unusual', label: context.text(key('figure.unusual'), { year }), value: quarters.length, unit: 'count', previous: null },
    attendanceFigure(quarters, data, context),
    newestFigure(quarters.at(-1)!, context),
    {
      key: 'largest', label: context.text(key('figure.largest'), quarterValues(largest, context, 'long')),
      value: tenthOrNull(largest.largestDistance), unit: 'score', previous: null, reason: key('na.noValue'),
    },
  ];
}

/** One measure of a quarter in words: its value and, when known, its distance in brackets. */
function withDistance(value: string, distance: number | null, context: ViewContext): string {
  return distance === null ? value : context.text(key('drill.withDistance'), { value, distance: distanceText(distance, context.lang) });
}

/** What drove a quarter, behind its bar. */
export function drillItems(q: AnomalyQuarter | undefined, context: ViewContext): DrillItems {
  const { text } = context;
  if (!q) return { items: [], why: text(key('drill.none')) };
  const votes = known(q.votes);
  const usual = known(q.usualVotes);
  const votesText = votes !== null && usual !== null
    ? text(key('drill.votesUsual'), { count: countText(votes, context), usual: countText(Math.round(usual), context) })
    : countText(votes, context);
  const items: DrillItem[] = [
    { name: text(key('drill.votes')), detail: withDistance(votesText, q.votesDistance, context) },
    { name: text(key('drill.documents')), detail: withDistance(countText(known(q.documents), context), q.documentsDistance, context) },
    { name: text(key('drill.attendance')), detail: withDistance(percentText(known(q.attendance), context), q.attendanceDistance, context) },
  ];
  return { more: text(key(`drill.driven.${DRIVEN[q.kind]!}`)), items };
}

function drillOf(quarters: readonly AnomalyQuarter[], data: AnomalyData, context: ViewContext): DrillSpec {
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: (bar) => Promise.resolve(drillItems(quarters[bar.index], context)),
    link: { text: context.text(key('drill.link'), { first: data.firstYear ?? '' }), href: ANOMALY_DETECTION_SOURCES.timeline.path },
  };
}

function explainerOf(data: AnomalyData, context: ViewContext): string {
  const { text } = context;
  const newest = data.unusual.at(-1)!;
  return [
    text(key('explainer.main')),
    data.usualAttendance === null ? null
      : text(key('explainer.usual'), { usual: percentText(data.usualAttendance, context), first: data.firstYear ?? '' }),
    text(key('explainer.pandemic')),
    text(key('explainer.newest'), quarterValues(newest, context, 'long')),
  ].filter((s): s is string => s !== null).join(' ');
}

function build(data: AnomalyData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = startOf(periodId);
  if (year === null || !periodStarts(data).includes(year)) return { empty: true };
  const quarters = data.unusual.filter((q) => q.year >= year);
  if (quarters.length === 0) return { empty: true };
  const { text } = context;
  return {
    finding: text(key('finding.join'), { first: commonPart(quarters, year, text), then: newestPart(quarters.at(-1)!, text) }),
    summary: summaryOf(quarters, year, context),
    figures: figuresOf(quarters, data, year, context),
    chart: {
      type: 'bar',
      labels: quarters.map((q) => quarterLabel(q, text)),
      series: [{ label: text(key('series.largest')), data: quarters.map((q) => tenthOrNull(q.largestDistance)) }],
      unit: 'score',
      labelHeading: text(key('table.quarter')),
    },
    drill: drillOf(quarters, data, context),
    explainer: explainerOf(data, context),
  };
}

function periods(data: AnomalyData, context: ViewContext): PeriodOption[] {
  return periodStarts(data).map((year) => ({ id: `${PERIOD_PREFIX}${year}`, label: context.text(key('periods.since'), { year }) }));
}

/** The average attendance of the timeline quarters that are not attendance-driven quarters of the anomaly export. */
function usualAttendanceOf(timeline: readonly TimelineQuarter[], unusual: readonly AnomalyQuarter[]): number | null {
  const driven = new Set(unusual.filter(byAttendance).map(ordinal));
  return average(timeline.filter((q) => !driven.has(ordinal(q))).map((q) => known(q.attendance)).filter((v): v is number => v !== null));
}

function prepare(tables: LoadedTables): AnomalyData {
  const unusual = parseAnomalyQuartersSummary(tables.quarters ?? []).filter((q) => q.kind in KIND_MEASURES).sort(byQuarter);
  const timeline = parseAnomalyTimelineSummary(tables.timeline ?? []);
  const years = (timeline.length > 0 ? timeline : unusual).map((q) => q.year);
  return {
    unusual,
    firstYear: years.length > 0 ? Math.min(...years) : null,
    usualAttendance: usualAttendanceOf(timeline, unusual),
  };
}

/** The Anomaly detection dashboard's main view. */
export const anomalyDetectionView: DashboardView<AnomalyData> = {
  id: ID,
  slug: 'anomaly-detection',
  sources: { quarters: ANOMALY_DETECTION_SOURCES.quarters, timeline: ANOMALY_DETECTION_SOURCES.timeline },
  fullSource: FULL_QUARTERS_SOURCE,
  prepare,
  periods,
  defaultPeriod: (options) => options.find((o) => o.id === `${PERIOD_PREFIX}${RECENT_FROM}`)?.id ?? options[0]?.id,
  build,
};
