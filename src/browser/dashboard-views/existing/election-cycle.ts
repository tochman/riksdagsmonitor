/**
 * @module DashboardViews/Existing/ElectionCycle
 * @description The Election cycle dashboard's main view (US-0106 U13,
 * US12.1, AC12.1.1), as its refined board draws it. For the picked year: the
 * votes in each year of its term as wide columns, with a narrow column for
 * the same year of the last term; the "In short" summary; four key figures
 * (the year's votes, documents and attendance, and the votes in the same
 * year of the last term); the table; and a drill-down to the year in
 * figures (votes, documents, motions, government bills and attendance).
 *
 * A year counts in the term it starts in, so 2023–2026 is the term elected
 * in 2022. It reads the prepared `election-cycle-years.csv`, whose data date
 * (the end of the newest quarter) is the chart's and the figures' date. A
 * year the data holds only part of (2026, January–June) is marked wherever
 * it is shown, and the newest full year is shown first. Earlier (U5) this
 * view showed only the votes per year of a picked term.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { termFor } from '../../shared/analytics/periods.js';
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
import { ELECTION_CYCLE_SOURCES, parseYearsSummary, type ElectionYear } from '../summaries/election-cycle.js';
import { oneDecimal } from './common.js';

const ID = 'election-cycle';

/** The full yearly export behind the prepared file: the download under "What this shows" and the drill-down link. */
export const FULL_YEARLY_SOURCE = ciaSource('election-cycle/view_election_cycle_comparative_analysis_sample.csv');
/** Years in a term. */
export const TERM_YEARS = 4;
/** Years whose attendance the COVID-19 pandemic cut (31.6 % and 23.5 %). */
export const PANDEMIC_YEARS: readonly number[] = [2020, 2021];
/** A part year of an election year that ends by this month holds the spring only. */
const SPRING_ENDS = 8;

const key = (name: string): string => viewKey(ID, name);

/** The term a year counts in (the one it starts in): its id (`2022–2026`), its election year and the year's place in it (1–4). */
export interface TermOfYear {
  readonly id: string;
  readonly start: number;
  readonly index: number;
}

/** The term `year` counts in; `null` before the first term known. */
export function termOfYear(year: number): TermOfYear | null {
  const term = termFor(`${year}-01-01`);
  if (!term) return null;
  const start = Number(term.start.slice(0, 4));
  return { id: term.id, start, index: year - start };
}

/** The name of the month a part year ends in ("June"), in the interface language. */
export function monthName(months: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, months - 1, 1)));
}

/** A count or share the data has; a zero or a missing value is `null` and shows "n/a" (FR2.4). */
export function known(value: number | null | undefined): number | null {
  return value === null || value === undefined || !Number.isFinite(value) || value === 0 ? null : value;
}

const isPart = (year: ElectionYear): boolean => year.months < 12;

/** A year of the term as the chart labels it: "Year 3 (2025)", or "Year 4 (2026, January–June only)". */
export function yearLabel(year: number, index: number, figures: ElectionYear | undefined, context: ViewContext): string {
  if (figures && isPart(figures)) {
    return context.text(key('yearPart'), { n: index, year, month: monthName(figures.months, context.lang) });
  }
  return context.text(key('yearLabel'), { n: index, year });
}

/** What the view reads: each year's figures. */
export interface ElectionCycleData {
  readonly years: ReadonlyMap<number, ElectionYear>;
}

/** One year of the picked term, with the same year of the last term. */
interface TermRow {
  readonly year: number;
  readonly index: number;
  readonly label: string;
  readonly figures: ElectionYear | undefined;
  readonly earlier: ElectionYear | undefined;
}

/** The picked year, its term and the words the texts use for it. */
interface Picked {
  readonly year: number;
  readonly figures: ElectionYear;
  readonly term: TermOfYear;
  readonly rows: readonly TermRow[];
  readonly termName: string;
  readonly thisLabel: string;
  readonly lastLabel: string;
  readonly yearsText: string;
  readonly earlierText: string;
}

const span = (from: number): string => `${from}–${from + TERM_YEARS - 1}`;

function rowsOf(data: ElectionCycleData, term: TermOfYear, context: ViewContext): TermRow[] {
  const years = [...data.years.keys()];
  const first = Math.min(...years);
  const newest = Math.max(...years);
  return Array.from({ length: TERM_YEARS }, (_v, i) => term.start + 1 + i)
    .filter((year) => year >= first && year <= newest)
    .map((year) => {
      const figures = data.years.get(year);
      return { year, index: year - term.start, label: yearLabel(year, year - term.start, figures, context), figures, earlier: data.years.get(year - TERM_YEARS) };
    });
}

function pick(data: ElectionCycleData, year: number, context: ViewContext): Picked | null {
  const figures = data.years.get(year);
  const term = termOfYear(year);
  if (!figures || !term) return null;
  const newest = termOfYear(Math.max(...data.years.keys()));
  const isNewest = newest?.id === term.id;
  const yearsText = span(term.start + 1);
  const earlierText = span(term.start + 1 - TERM_YEARS);
  const { text } = context;
  return {
    year,
    figures,
    term,
    rows: rowsOf(data, term, context),
    termName: isNewest ? text(key('termThis')) : text(key('termNamed'), { years: yearsText }),
    thisLabel: text(key(isNewest ? 'series.this' : 'series.term'), { years: yearsText }),
    lastLabel: text(key(isNewest ? 'series.last' : 'series.before'), { years: earlierText }),
    yearsText,
    earlierText,
  };
}

/** How the full years of the term so far went: did the votes rise each year, and stay below or above the last term? */
interface TermTrend {
  readonly full: readonly TermRow[];
  readonly rose: boolean;
  readonly against: 'below' | 'above' | null;
}

function trendOf(picked: Picked): TermTrend {
  const full = picked.rows.filter((r) => r.index <= picked.term.index && r.figures && !isPart(r.figures) && known(r.figures.votes) !== null);
  const votes = full.map((r) => r.figures!.votes!);
  const rose = votes.length >= 2 && votes.every((v, i) => i === 0 || v > votes[i - 1]!);
  const compared = full.filter((r) => known(r.earlier?.votes) !== null);
  const all = (test: (now: number, then: number) => boolean): boolean => compared.length > 0
    && compared.length === full.length && compared.every((r) => test(r.figures!.votes!, r.earlier!.votes!));
  const against = all((now, then) => now < then) ? 'below' : all((now, then) => now > then) ? 'above' : null;
  return { full, rose, against };
}

function findingOf(picked: Picked, trend: TermTrend, text: Translate): string {
  const term = picked.termName;
  if (trend.rose && trend.against === 'below') return text(key('findingRoseBelow'), { term });
  if (trend.rose && trend.against === 'above') return text(key('findingRoseAbove'), { term });
  if (trend.rose) return text(key('findingRose'), { term });
  if (trend.against === 'below') return text(key('findingBelow'), { term });
  if (trend.against === 'above') return text(key('findingAbove'), { term });
  return text(key('findingPlain'), { term });
}

function votesSentence(picked: Picked, trend: TermTrend, context: ViewContext): string | null {
  const { full } = trend;
  const first = full[0];
  const last = full.at(-1);
  if (!first || !last) return null;
  const count = (value: number | null | undefined): string => show(context, value ?? 0, 'count');
  if (full.length === 1) {
    const values = { count: count(first.figures?.votes), year: first.year, compare: count(first.earlier?.votes), compareYear: first.year - TERM_YEARS };
    return context.text(key(known(first.earlier?.votes) === null ? 'summary.single' : 'summary.singleCompare'), values);
  }
  const values = { term: picked.termName, first: count(first.figures?.votes), firstYear: first.year, last: count(last.figures?.votes), lastYear: last.year };
  const kind = trend.rose ? 'rose' : 'held';
  const against = trend.against === 'below' ? 'Below' : trend.against === 'above' ? 'Above' : '';
  return context.text(key(`summary.${kind}${against}`), values);
}

/** The newest earlier year with more documents than `year`; `null` when none has. */
function moreDocumentsSince(data: ElectionCycleData, year: number, documents: number): number | null {
  const earlier = [...data.years.values()].filter((y) => y.year < year && (y.documents ?? 0) > documents);
  return earlier.length === 0 ? null : Math.max(...earlier.map((y) => y.year));
}

/** The documents label and sentence for the picked year: "the most since 2021", "the most of any year since 2002", or plain. */
function documentsWording(data: ElectionCycleData, picked: Picked, context: ViewContext): { figure: string; sentence: string | null } {
  const { year, figures } = picked;
  const documents = known(figures.documents);
  const values = { year, count: documents === null ? '' : show(context, documents, 'count'), month: monthName(figures.months, context.lang) };
  if (documents === null) return { figure: context.text(key('figure.documents'), values), sentence: null };
  if (isPart(figures)) return { figure: context.text(key('figure.documentsPart'), values), sentence: context.text(key('summary.documentsPart'), values) };
  const since = moreDocumentsSince(data, year, documents);
  const first = Math.min(...data.years.keys());
  if (since === null && first < year) {
    return { figure: context.text(key('figure.documentsMost'), { ...values, first }), sentence: context.text(key('summary.documentsMost'), { ...values, first }) };
  }
  if (since !== null && since < year - 1) {
    return { figure: context.text(key('figure.documentsSince'), { ...values, since }), sentence: context.text(key('summary.documentsSince'), { ...values, since }) };
  }
  return { figure: context.text(key('figure.documents'), values), sentence: context.text(key('summary.documents'), values) };
}

function figuresOf(picked: Picked, documentsLabel: string, text: Translate, lang: string): Figure[] {
  const { year, figures, term } = picked;
  const part = isPart(figures);
  const previous = part ? { previous: null } : {};
  const ordinal = text(key(`ordinal.${term.index}`));
  const month = monthName(figures.months, lang);
  const earlier = picked.rows.find((r) => r.year === year)?.earlier;
  const attendance = known(figures.attendance);
  const noValue = key('na.noValue');
  return [
    { key: 'votes', label: text(key(part ? 'figure.votesPart' : 'figure.votes'), { year, ordinal, month }),
      value: known(figures.votes), unit: 'count', reason: noValue, ...previous },
    { key: 'documents', label: documentsLabel, value: known(figures.documents), unit: 'count', reason: noValue, ...previous },
    { key: 'attendance', label: text(key('figure.attendance'), { year }), value: attendance === null ? null : oneDecimal(attendance),
      unit: 'percent', reason: noValue, ...previous },
    { key: 'lastTerm', label: text(key('figure.lastTerm'), { compareYear: year - TERM_YEARS, n: term.index }),
      value: known(earlier?.votes), unit: 'count', previous: null, reason: key('na.noCompare') },
  ];
}

function figureText(value: number | null | undefined, unit: 'count' | 'percent', context: ViewContext): string {
  const shown = known(value);
  if (shown === null) return context.text('dashboardFramework.na.value');
  return show(context, unit === 'percent' ? oneDecimal(shown) : shown, unit);
}

/** The year in figures behind one column, with the pandemic named for a year it cut attendance in. */
export function drillItems(row: TermRow | undefined, context: ViewContext): DrillItems {
  const figures = row?.figures;
  if (!row || !figures) return { items: [], why: context.text(key('drill.none')) };
  const { text } = context;
  const votes = known(row.earlier?.votes) === null
    ? figureText(figures.votes, 'count', context)
    : text(key('drill.votesWas'), { count: figureText(figures.votes, 'count', context), compare: figureText(row.earlier?.votes, 'count', context) });
  const more = [text(key('drill.more'), { year: row.year, compareYear: row.year - TERM_YEARS })];
  if (PANDEMIC_YEARS.includes(row.year)) more.push(text(key('pandemic')));
  return {
    more: more.join(' '),
    items: [
      { name: text(key('drill.votes')), detail: votes },
      { name: text(key('drill.documents')), detail: figureText(figures.documents, 'count', context) },
      { name: text(key('drill.motions')), detail: figureText(figures.motions, 'count', context) },
      { name: text(key('drill.bills')), detail: figureText(figures.bills, 'count', context) },
      { name: text(key('drill.attendance')), detail: figureText(figures.attendance, 'percent', context) },
    ],
  };
}

function drillOf(picked: Picked, data: ElectionCycleData, context: ViewContext): DrillSpec {
  return {
    title: context.text(key('drill.title')),
    what: context.text(key('drill.what')),
    load: (bar) => Promise.resolve(drillItems(picked.rows[bar.index], context)),
    link: { text: context.text(key('drill.link'), { first: Math.min(...data.years.keys()) }), href: FULL_YEARLY_SOURCE.path },
  };
}

function explainerOf(picked: Picked, context: ViewContext): string {
  const { text } = context;
  const sentences = [text(key('explainer'), { term: picked.termName })];
  const part = picked.rows.find((r) => r.figures && isPart(r.figures));
  if (part?.figures) {
    const electionYear = part.year === picked.term.start + TERM_YEARS;
    const spring = electionYear && part.figures.months <= SPRING_ENDS;
    sentences.push(text(key(spring ? 'explainerSpring' : 'explainerPart'), { year: part.year, month: monthName(part.figures.months, context.lang) }));
  }
  if (PANDEMIC_YEARS.includes(picked.year)) sentences.push(text(key('pandemic')));
  return sentences.join(' ');
}

function tableOf(picked: Picked, text: Translate): TableSpec {
  const cellOf = (value: number | null | undefined): string | number => known(value) ?? text('dashboardFramework.na.value');
  return {
    caption: text(key('table.caption'), { years: picked.yearsText, compareYears: picked.earlierText }),
    columns: [text(key('table.yearOfTerm')), picked.thisLabel, picked.lastLabel],
    rows: picked.rows.map((r) => [r.label, cellOf(r.figures?.votes), cellOf(r.earlier?.votes)]),
    columnUnits: [null, 'count', 'count'],
  };
}

function summaryOf(picked: Picked, trend: TermTrend, documents: string | null, context: ViewContext): string {
  return [votesSentence(picked, trend, context), documents, context.text(key('summary.pick'))]
    .filter((s): s is string => s !== null).join(' ');
}

function build(data: ElectionCycleData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const picked = pick(data, Number(periodId), context);
  if (!picked) return { empty: true };
  const { text } = context;
  const trend = trendOf(picked);
  const documents = documentsWording(data, picked, context);
  return {
    finding: findingOf(picked, trend, text),
    summary: summaryOf(picked, trend, documents.sentence, context),
    figures: figuresOf(picked, documents.figure, text, context.lang),
    chart: {
      type: 'bar',
      labels: picked.rows.map((r) => r.label),
      series: [{ label: picked.thisLabel, data: picked.rows.map((r) => known(r.figures?.votes)) }],
      unit: 'count',
      labelHeading: text(key('table.yearOfTerm')),
    },
    comparison: { label: picked.lastLabel, data: picked.rows.map((r) => known(r.earlier?.votes)) },
    drill: drillOf(picked, data, context),
    explainer: explainerOf(picked, context),
    table: tableOf(picked, text),
  };
}

/** Years newest first; a year the data holds only part of says how far it runs ("2026 (January–June)"). */
function periods(data: ElectionCycleData, context: ViewContext): PeriodOption[] {
  return [...data.years.values()].sort((a, b) => b.year - a.year).map((y) => ({
    id: String(y.year),
    label: isPart(y) ? context.text(key('periodPart'), { year: y.year, month: monthName(y.months, context.lang) }) : String(y.year),
  }));
}

function prepare(tables: LoadedTables): ElectionCycleData {
  return { years: new Map(parseYearsSummary(tables.years ?? []).map((y) => [y.year, y])) };
}

/** The Election cycle dashboard's main view. */
export const electionCycleView: DashboardView<ElectionCycleData> = {
  id: ID,
  slug: 'election-cycle',
  sources: { years: ELECTION_CYCLE_SOURCES.years },
  fullSource: FULL_YEARLY_SOURCE,
  prepare,
  periods,
  // The newest full year: a part year's label is more than its id.
  defaultPeriod: (options) => (options.find((o) => o.label === o.id) ?? options[0])?.id,
  build,
};
