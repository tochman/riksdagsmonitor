/**
 * @module DashboardViews/Existing/CommitteesYearly
 * @description "How much does each committee deliver, year by year?" (US-0106
 * U10, US9.1, AC9.1.3): a "More charts" view on the Committees page, in its
 * own framework section (ADR-002). One line per committee over the complete
 * years since 2002, from `committees-documents.csv`; a year a committee has
 * no count for is a gap, never a zero.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { COMMITTEES_SOURCES, parseDocumentsSummary, type CommitteeDocumentCount } from '../summaries/committees.js';
import { committeeLabel } from './committees.js';
import { singlePeriod } from './common.js';

const ID = 'committees-yearly';

/** The board's series starts in 2002. */
export const FIRST_YEAR = 2002;

/** The documents per committee and year from 2002. */
export interface YearlyData {
  readonly documents: readonly CommitteeDocumentCount[];
}

function build(data: YearlyData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.documents.length === 0) return { empty: true };
  const { text } = context;
  const years = [...new Set(data.documents.map((d) => d.year))].sort((a, b) => a - b);
  const first = years[0]!;
  const last = years.at(-1)!;
  const labels = Array.from({ length: last - first + 1 }, (_v, i) => first + i);
  const totals = new Map<string, number>();
  for (const d of data.documents) totals.set(d.committee, (totals.get(d.committee) ?? 0) + d.documents);
  const codes = [...totals.keys()].sort((a, b) => a.localeCompare(b, 'sv'));
  const counts = new Map(data.documents.map((d) => [`${d.committee}|${d.year}`, d.documents]));
  return {
    finding: text(viewKey(ID, 'title')),
    figures: [],
    chart: {
      type: 'line',
      labels: labels.map(String),
      series: codes.map((code) => ({ label: committeeLabel(code, text), data: labels.map((year) => counts.get(`${code}|${year}`) ?? null) })),
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    explainer: text(viewKey(ID, 'explainer'), { first, last }),
  };
}

/** The "year by year" view of the Committees page. */
export const committeesYearlyView: DashboardView<YearlyData> = {
  id: ID,
  slug: 'committees',
  sources: { documents: COMMITTEES_SOURCES.documents },
  prepare: (tables: LoadedTables) => ({
    documents: parseDocumentsSummary(tables.documents ?? []).filter((d) => d.year >= FIRST_YEAR),
  }),
  periods: (data, context) => singlePeriod(data.documents.length > 0, context.text),
  build,
};
