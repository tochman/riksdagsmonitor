/**
 * @module DashboardViews/Existing/PreElectionQuarters
 * @description "What happens in the last year before an election?" (US-0106
 * U14, US13.1, AC13.1.4): a "More charts" view on the Pre-election page, in
 * its own framework section (ADR-002). The votes in each quarter of every
 * election year, one line per election year since the data starts (2002),
 * from `pre-election-quarters.csv`; the table also lists each quarter's
 * documents. The data has no July–September in any election year, so that
 * quarter is a gap, never a zero. The first election year (2002) holds
 * October–December only and the newest (2026) runs to June; both are marked.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, Translate, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { PRE_ELECTION_SOURCES, parseElectionQuartersSummary, type ElectionQuarter } from '../summaries/pre-election.js';
import { singlePeriod } from './common.js';
import { known } from './pre-election.js';

const ID = 'pre-election-quarters';
const QUARTERS = [1, 2, 3, 4] as const;
const MONTHS_PER_QUARTER = 3;

const key = (name: string): string => viewKey(ID, name);

/** Every quarter of every election year. */
export interface QuartersData {
  readonly quarters: readonly ElectionQuarter[];
}

/** One election year and its quarters in the data, in order. */
interface YearLine {
  readonly year: number;
  readonly quarters: readonly ElectionQuarter[];
}

/** The name of month `month` (1–12) in the interface language. */
function monthName(month: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 1)));
}

/** The months from the start of quarter `from` to the end of quarter `to`: "January–June". */
function quarterSpan(from: number, to: number, lang: string): string {
  return `${monthName((from - 1) * MONTHS_PER_QUARTER + 1, lang)}–${monthName(to * MONTHS_PER_QUARTER, lang)}`;
}

function yearLines(quarters: readonly ElectionQuarter[]): YearLine[] {
  const lines = new Map<number, ElectionQuarter[]>();
  for (const q of [...quarters].sort((a, b) => a.year - b.year || a.quarter - b.quarter)) {
    lines.set(q.year, [...(lines.get(q.year) ?? []), q]);
  }
  return [...lines.entries()].map(([year, list]) => ({ year, quarters: list }));
}

const firstQuarter = (line: YearLine): number => line.quarters[0]!.quarter;
const lastQuarter = (line: YearLine): number => line.quarters.at(-1)!.quarter;
const isPartial = (line: YearLine): boolean => firstQuarter(line) > 1 || lastQuarter(line) < 4;

/** An election year's name, marked when the data holds only part of it: "2026 (January–June only)". */
function lineLabel(line: YearLine, lang: string, text: Translate): string {
  if (!isPartial(line)) return String(line.year);
  return text(key('yearPart'), { year: line.year, span: quarterSpan(firstQuarter(line), lastQuarter(line), lang) });
}

/** What the data holds of the first and the newest election year, when it holds only part of them. */
function partNote(lines: readonly YearLine[], lang: string, text: Translate): string | null {
  const first = lines[0]!;
  const last = lines.at(-1)!;
  const firstPart = isPartial(first) && firstQuarter(first) > 1;
  const lastPart = lines.length > 1 && lastQuarter(last) < 4;
  const span = quarterSpan(firstQuarter(first), lastQuarter(first), lang);
  const month = monthName(lastQuarter(last) * MONTHS_PER_QUARTER, lang);
  if (firstPart && lastPart) return text(key('explainerBoth'), { first: first.year, span, last: last.year, month });
  if (firstPart) return text(key('explainerFirst'), { year: first.year, span });
  if (lastPart) return text(key('explainerLast'), { year: last.year, month });
  return null;
}

function explainerOf(lines: readonly YearLine[], lang: string, text: Translate): string {
  const noThird = lines.every((line) => line.quarters.every((q) => q.quarter !== 3));
  return [
    text(key('explainer'), { first: lines[0]!.year }),
    noThird ? text(key('explainerGap')) : null,
    partNote(lines, lang, text),
  ].filter((s): s is string => s !== null).join(' ');
}

function build(data: QuartersData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const lines = yearLines(data.quarters);
  if (lines.length === 0) return { empty: true };
  const { text, lang } = context;
  const na = text('dashboardFramework.na.value');
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'line',
      labels: QUARTERS.map((q) => quarterSpan(q, q, lang)),
      series: lines.map((line) => ({
        label: lineLabel(line, lang, text),
        data: QUARTERS.map((q) => known(line.quarters.find((item) => item.quarter === q)?.votes)),
      })),
      unit: 'count',
      labelHeading: text(key('table.quarter')),
    },
    explainer: explainerOf(lines, lang, text),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('table.year')), text(key('table.quarter')), text(key('table.votes')), text(key('table.documents'))],
      rows: lines.flatMap((line) => line.quarters.map((q) => [
        String(line.year), quarterSpan(q.quarter, q.quarter, lang), known(q.votes) ?? na, known(q.documents) ?? na,
      ])),
      columnUnits: [null, null, 'count', 'count'],
    },
  };
}

/** The "last year before an election" view of the Pre-election page. */
export const preElectionQuartersView: DashboardView<QuartersData> = {
  id: ID,
  slug: 'pre-election',
  sources: { quarters: PRE_ELECTION_SOURCES.quarters },
  prepare: (tables: LoadedTables) => ({ quarters: parseElectionQuartersSummary(tables.quarters ?? []) }),
  periods: (data, context) => singlePeriod(data.quarters.length > 0, context.text),
  build,
};
