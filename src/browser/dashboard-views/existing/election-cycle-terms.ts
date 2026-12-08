/**
 * @module DashboardViews/Existing/ElectionCycleTerms
 * @description "Is this term like the ones before?" (US-0106 U13, US12.1,
 * AC12.1.3): a "More charts" view on the Election cycle page, in its own
 * framework section (ADR-002). The votes in each year of the term, one line
 * per term since the data starts (2002), from `election-cycle-years.csv`;
 * the table also lists each year's documents. A year counts in the term it
 * starts in. The first term starts before the data, so its line holds only
 * its last year and is marked as partial; a year the data holds only part of
 * is marked too.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { ELECTION_CYCLE_SOURCES, parseYearsSummary, type ElectionYear } from '../summaries/election-cycle.js';
import { singlePeriod } from './common.js';
import { TERM_YEARS, known, monthName, termOfYear, yearLabel, type TermOfYear } from './election-cycle.js';

const ID = 'election-cycle-terms';
const key = (name: string): string => viewKey(ID, name);

/** Every year's figures. */
export interface TermsData {
  readonly years: readonly ElectionYear[];
}

/** One term and its years in the data. */
interface TermLine {
  readonly term: TermOfYear;
  readonly years: readonly ElectionYear[];
}

function termLines(years: readonly ElectionYear[]): TermLine[] {
  const lines = new Map<string, { term: TermOfYear; years: ElectionYear[] }>();
  for (const year of [...years].sort((a, b) => a.year - b.year)) {
    const term = termOfYear(year.year);
    if (!term) continue;
    const line = lines.get(term.id) ?? { term, years: [] };
    line.years.push(year);
    lines.set(term.id, line);
  }
  return [...lines.values()];
}

/** A term's name, marked when the data starts after its first year or holds only part of a year. */
function lineLabel(line: TermLine, isFirst: boolean, context: ViewContext): string {
  const firstYear = line.years[0]!;
  const lastYear = line.years.at(-1)!;
  if (isFirst && firstYear.year > line.term.start + 1) {
    const years = firstYear.year === lastYear.year ? String(lastYear.year) : `${firstYear.year}–${lastYear.year}`;
    return context.text(key('termPartial'), { term: line.term.id, years });
  }
  if (lastYear.months < 12) {
    return context.text(key('termPartYear'), { term: line.term.id, year: lastYear.year, month: monthName(lastYear.months, context.lang) });
  }
  return line.term.id;
}

function build(data: TermsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const lines = termLines(data.years);
  if (lines.length === 0) return { empty: true };
  const { text } = context;
  const indexes = Array.from({ length: TERM_YEARS }, (_v, i) => i + 1);
  const rows = lines.flatMap((line) => line.years.map((y) => [
    line.term.id, yearLabel(y.year, y.year - line.term.start, y, context), known(y.votes) ?? text('dashboardFramework.na.value'),
    known(y.documents) ?? text('dashboardFramework.na.value'),
  ]));
  const firstLine = lines[0]!;
  const partial = firstLine.years[0]!.year > firstLine.term.start + 1;
  const explainer = [text(key('explainer'), { first: data.years.reduce((min, y) => Math.min(min, y.year), Infinity) })];
  if (partial) explainer.push(text(key('explainerPartial'), { term: firstLine.term.id }));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'line',
      labels: indexes.map((n) => text(key('yearN'), { n })),
      series: lines.map((line, i) => ({
        label: lineLabel(line, i === 0, context),
        data: indexes.map((n) => known(line.years.find((y) => y.year - line.term.start === n)?.votes)),
      })),
      unit: 'count',
      labelHeading: text(key('yearHeading')),
    },
    explainer: explainer.join(' '),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('table.term')), text(key('yearHeading')), text(key('table.votes')), text(key('table.documents'))],
      rows,
      columnUnits: [null, null, 'count', 'count'],
    },
  };
}

/** The "terms" view of the Election cycle page. */
export const electionCycleTermsView: DashboardView<TermsData> = {
  id: ID,
  slug: 'election-cycle',
  sources: { years: ELECTION_CYCLE_SOURCES.years },
  prepare: (tables: LoadedTables) => ({ years: parseYearsSummary(tables.years ?? []) }),
  periods: (data, context) => singlePeriod(data.years.length > 0, context.text),
  build,
};
