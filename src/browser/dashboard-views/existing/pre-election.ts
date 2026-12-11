/**
 * @module DashboardViews/Existing/PreElection
 * @description The Pre-election dashboard's main view (US-0106 U14, US13.1,
 * AC13.1.1), as its refined board draws it: one wide column per election
 * autumn (October–December of each election year since 2002) with a narrow
 * column for a usual autumn; a Votes / Documents switch, which is the view's
 * picker named "Measure"; the "In short" summary; four key figures for the
 * newest election autumn (its votes, a usual autumn's votes, the change and
 * attendance); the table; and a drill-down to that autumn in figures (votes
 * with the change against usual, documents, attendance and the data's own
 * "how unusual" label).
 *
 * It reads the prepared `pre-election-autumns.csv`, whose data date (the
 * end of the newest October–December) is the chart's and the figures' date,
 * and `pre-election-quarters.csv`, which tells whether the newest election
 * year's autumn is in the data yet. "Usual" is the data's own baseline: the
 * mean October–December of the years without an election. Earlier (U5) this
 * view showed the fourth quarter of a few recent years from another export.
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
  PRE_ELECTION_SOURCES,
  parseAutumnsSummary,
  parseElectionQuartersSummary,
  type Autumn,
} from '../summaries/pre-election.js';
import { oneDecimal } from './common.js';

const ID = 'pre-election';

/** A count or share the data has; a zero or a missing value is `null` and shows "n/a" (FR2.4). */
export function known(value: number | null | undefined): number | null {
  return value === null || value === undefined || !Number.isFinite(value) || value === 0 ? null : value;
}

/** The full export behind the prepared autumns file: the download under "What this shows". */
export const FULL_AUTUMNS_SOURCE = ciaSource('pre-election/view_riksdagen_q4_election_year_comparison_sample.csv');
/** The two measures of the "Measure" picker. */
export const MEASURES = ['votes', 'documents'] as const;
/** A run of election autumns is "far" below usual when every one is at least this far below (per cent). */
export const FAR_BELOW = -25;

export type Measure = (typeof MEASURES)[number];

const key = (name: string): string => viewKey(ID, name);
const isMeasure = (id: string): id is Measure => (MEASURES as readonly string[]).includes(id);

/** What the view reads: every autumn, and the newest election year the quarterly data holds. */
export interface PreElectionData {
  readonly autumns: readonly Autumn[];
  /** The election autumns, oldest first. */
  readonly elections: readonly Autumn[];
  /** The newest election year in the quarterly data; `null` without quarters. */
  readonly newestElectionYear: number | null;
}

/** One measure of an autumn: its value, a usual autumn's and the change in per cent. */
interface Reading {
  readonly value: number | null;
  readonly usual: number | null;
  readonly change: number | null;
}

function reading(autumn: Autumn, measure: Measure): Reading {
  return measure === 'votes'
    ? { value: known(autumn.votes), usual: known(autumn.usualVotes), change: autumn.votesChange }
    : { value: known(autumn.documents), usual: known(autumn.usualDocuments), change: autumn.documentsChange };
}

/** A change in whole per cent with its sign: `+3%`, `-67%`. */
export function signedPercent(change: number, lang: string): string {
  return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' })
    .format(Math.round(change) / 100);
}

/** How the newest election autumn compares with usual, and since when election autumns have been below. */
type Kind = 'sinceFar' | 'since' | 'below' | 'above' | 'plain';

interface Trend {
  readonly kind: Kind;
  /** The first year of the newest unbroken run below usual. */
  readonly since: number;
}

function trendOf(elections: readonly Autumn[], measure: Measure): Trend {
  const newest = elections.at(-1)!;
  const change = reading(newest, measure).change;
  if (change === null || change === 0) return { kind: 'plain', since: newest.year };
  if (change > 0) return { kind: 'above', since: newest.year };
  const run: number[] = [];
  for (let i = elections.length - 1; i >= 0; i--) {
    const c = reading(elections[i]!, measure).change;
    if (c === null || c >= 0) break;
    run.unshift(c);
  }
  const since = elections[elections.length - run.length]!.year;
  if (run.length < 2) return { kind: 'below', since };
  return { kind: run.every((c) => c <= FAR_BELOW) ? 'sinceFar' : 'since', since };
}

/** The year whose autumn is not in the data yet: the newest election year, when it has no autumn row. */
function missingAutumn(data: PreElectionData): number | null {
  const year = data.newestElectionYear;
  if (year === null) return null;
  return data.autumns.some((a) => a.year === year) ? null : year;
}

function countText(value: number | null, context: ViewContext): string {
  return value === null ? context.text('dashboardFramework.na.value') : show(context, value, 'count');
}

function measureSentence(newest: Autumn, trend: Trend, measure: Measure, context: ViewContext): string {
  const { value, usual } = reading(newest, measure);
  return context.text(key(`summary.${measure}.${trend.kind}`), {
    since: trend.since, year: newest.year, count: countText(value, context), usual: countText(usual, context),
  });
}

/** "Documents hold up better" when their fall is smaller than the votes' fall; otherwise both changes. */
function otherSentence(newest: Autumn, measure: Measure, context: ViewContext): string | null {
  const votes = newest.votesChange;
  const documents = newest.documentsChange;
  if (votes === null || documents === null) return null;
  if (measure === 'votes' && votes < 0 && documents > votes) return context.text(key('summary.documentsHoldUp'));
  return context.text(key('summary.bothChanges'), {
    year: newest.year, votes: signedPercent(votes, context.lang), documents: signedPercent(documents, context.lang),
  });
}

function summaryOf(data: PreElectionData, trend: Trend, measure: Measure, context: ViewContext): string {
  const newest = data.elections.at(-1)!;
  const missing = missingAutumn(data);
  return [
    measureSentence(newest, trend, measure, context),
    otherSentence(newest, measure, context),
    missing === null ? null : context.text(key('summary.notYet'), { year: missing }),
    context.text(key('summary.pick')),
  ].filter((s): s is string => s !== null).join(' ');
}

/** The 4 key figures of the newest election autumn; they stay on votes whichever measure is picked, as drawn. */
function figuresOf(newest: Autumn, text: Translate): Figure[] {
  const { year } = newest;
  const reason = key('na.noValue');
  const usual = known(newest.usualVotes);
  const attendance = known(newest.attendance);
  const change = newest.votesChange === null || known(newest.votes) === null ? null : Math.round(newest.votesChange);
  return [
    { key: 'votes', label: text(key('figure.votes'), { year }), value: known(newest.votes), unit: 'count', previous: null, reason },
    { key: 'usual', label: text(key('figure.usual')), value: usual === null ? null : Math.round(usual), unit: 'count', previous: null, reason },
    { key: 'change', label: text(key('figure.change'), { year }), value: change, unit: 'percent', previous: null, reason },
    { key: 'attendance', label: text(key('figure.attendance'), { year }), value: attendance === null ? null : oneDecimal(attendance),
      unit: 'percent', previous: null, reason },
  ];
}

const UNUSUAL_LABELS = ['NORMAL', 'ELEVATED', 'NOTABLE'] as const;

/** The data's own "how unusual" label in words ("Normal"); an unknown label is shown as the data has it. */
export function unusualLabel(label: string, text: Translate): string {
  if (label === '') return text('dashboardFramework.na.value');
  return (UNUSUAL_LABELS as readonly string[]).includes(label) ? text(key(`unusual.${label}`)) : label;
}

/** That autumn in figures, behind one column. */
export function drillItems(autumn: Autumn | undefined, context: ViewContext): DrillItems {
  const { text } = context;
  if (!autumn) return { items: [], why: text(key('drill.none')) };
  const votes = known(autumn.votes);
  const attendance = known(autumn.attendance);
  const votesDetail = votes === null || autumn.votesChange === null
    ? countText(votes, context)
    : text(key('drill.votesChange'), { count: countText(votes, context), change: signedPercent(autumn.votesChange, context.lang) });
  return {
    more: text(key('drill.more'), { year: autumn.year }),
    items: [
      { name: text(key('drill.votes')), detail: votesDetail },
      { name: text(key('drill.documents')), detail: countText(known(autumn.documents), context) },
      { name: text(key('drill.attendance')), detail: attendance === null ? text('dashboardFramework.na.value') : show(context, oneDecimal(attendance), 'percent') },
      { name: text(key('drill.unusual')), detail: unusualLabel(autumn.howUnusual, text) },
    ],
  };
}

function drillOf(data: PreElectionData, context: ViewContext): DrillSpec {
  const first = Math.min(...data.autumns.map((a) => a.year));
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: (bar) => Promise.resolve(drillItems(data.elections[bar.index], context)),
    link: { text: context.text(key('drill.link'), { first }), href: PRE_ELECTION_SOURCES.autumns.path },
  };
}

function explainerOf(data: PreElectionData, measure: Measure, text: Translate): string {
  const usualYears = data.autumns.filter((a) => !a.isElectionYear).map((a) => a.year);
  const missing = missingAutumn(data);
  return [
    text(key(`explainer.${measure}`)),
    usualYears.length > 0 ? text(key('usualNote'), { from: Math.min(...usualYears), to: Math.max(...usualYears) }) : null,
    missing === null ? null : text(key('notYetNote'), { year: missing }),
    text(key('unusualNote')),
  ].filter((s): s is string => s !== null).join(' ');
}

function tableOf(data: PreElectionData, measure: Measure, text: Translate): TableSpec {
  const na = text('dashboardFramework.na.value');
  return {
    caption: text(key(`table.caption.${measure}`)),
    columns: [text(key('table.year')), text(key('series.election')), text(key('series.usual')), text(key('table.change'))],
    rows: data.elections.map((autumn) => {
      const { value, usual, change } = reading(autumn, measure);
      return [String(autumn.year), value ?? na, usual ?? na, change === null || value === null ? na : Math.round(change)];
    }),
    columnUnits: [null, 'count', 'count', 'percent'],
  };
}

function build(data: PreElectionData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (!isMeasure(periodId) || data.elections.length === 0) return { empty: true };
  const measure = periodId;
  const { text } = context;
  const trend = trendOf(data.elections, measure);
  const newest = data.elections.at(-1)!;
  return {
    finding: text(key(`finding.${measure}.${trend.kind}`), { year: trend.kind.startsWith('since') ? trend.since : newest.year }),
    summary: summaryOf(data, trend, measure, context),
    figures: figuresOf(newest, text),
    chart: {
      type: 'bar',
      labels: data.elections.map((a) => String(a.year)),
      series: [{ label: text(key('series.election')), data: data.elections.map((a) => reading(a, measure).value) }],
      unit: 'count',
      labelHeading: text(key('table.year')),
    },
    comparison: { label: text(key('series.usual')), data: data.elections.map((a) => reading(a, measure).usual) },
    drill: drillOf(data, context),
    explainer: explainerOf(data, measure, text),
    table: tableOf(data, measure, text),
  };
}

function periods(data: PreElectionData, context: ViewContext): PeriodOption[] {
  if (data.elections.length === 0) return [];
  return MEASURES.map((measure) => ({ id: measure, label: context.text(key(`measures.${measure}`)) }));
}

function prepare(tables: LoadedTables): PreElectionData {
  const autumns = parseAutumnsSummary(tables.autumns ?? []).sort((a, b) => a.year - b.year);
  const quarterYears = parseElectionQuartersSummary(tables.quarters ?? []).map((q) => q.year);
  return {
    autumns,
    elections: autumns.filter((a) => a.isElectionYear),
    newestElectionYear: quarterYears.length > 0 ? Math.max(...quarterYears) : null,
  };
}

/** The Pre-election dashboard's main view. */
export const preElectionView: DashboardView<PreElectionData> = {
  id: ID,
  slug: 'pre-election',
  sources: { autumns: PRE_ELECTION_SOURCES.autumns, quarters: PRE_ELECTION_SOURCES.quarters },
  fullSource: FULL_AUTUMNS_SOURCE,
  prepare,
  periods,
  defaultPeriod: (options) => options.find((o) => o.id === 'votes')?.id ?? options[0]?.id,
  periodLabel: key('measure'),
  build,
};
