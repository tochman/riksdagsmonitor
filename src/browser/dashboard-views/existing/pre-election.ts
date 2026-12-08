/**
 * @module DashboardViews/Existing/PreElection
 * @description The pre-election dashboard's framework section (U5, US4.1):
 * the fourth quarter of each year before the election, from the pre-election
 * quarterly activity. The data holds a few years in one snapshot, so the view
 * has one period and compares the latest year with the year before it.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellNumber, cellText, ciaSource, show, viewKey } from '../shared.js';
import { oneDecimal, prepareRows, singlePeriod, type RowsData } from './common.js';

const ID = 'pre-election';

interface QuarterYear {
  readonly year: string;
  readonly votes: number;
  readonly documents: number;
  readonly attendance: number | null;
}

function years(data: RowsData): QuarterYear[] {
  return data.rows
    .map((row) => ({
      year: cellText(row, 'year'),
      votes: cellNumber(row, 'total_ballots'),
      documents: cellNumber(row, 'total_documents') ?? 0,
      attendance: cellNumber(row, 'avg_attendance_rate'),
    }))
    .filter((y): y is QuarterYear => /^\d{4}$/.test(y.year) && y.votes !== null)
    .sort((a, b) => a.year.localeCompare(b.year));
}

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const rows = years(data);
  const latest = rows.at(-1);
  if (!latest) return { empty: true };
  const before = rows.at(-2);
  return {
    finding: text(viewKey(ID, 'finding'), { year: latest.year, count: show(context, latest.votes, 'count') }),
    figures: [
      { key: 'votes', label: text('dashboardFramework.figure.votesHeld'), value: latest.votes, unit: 'count',
        previous: before?.votes ?? null },
      { key: 'documents', label: text('dashboardFramework.figure.documents'), value: latest.documents, unit: 'count',
        previous: before?.documents ?? null },
      { key: 'attendance', label: text('dashboardFramework.labels.attendance'), value: oneDecimal(latest.attendance ?? 0),
        unit: 'percent', previous: before?.attendance === null || !before ? null : oneDecimal(before.attendance) },
    ],
    chart: {
      type: 'bar',
      labels: rows.map((y) => y.year),
      series: [{ label: text('dashboardFramework.labels.votesHeld'), data: rows.map((y) => y.votes) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    table: {
      caption: text(viewKey(ID, 'title')),
      columns: [
        text('dashboardFramework.labels.year'),
        text('dashboardFramework.labels.votesHeld'),
        text('dashboardFramework.labels.documents'),
        text('dashboardFramework.labels.attendance'),
      ],
      rows: rows.map((y) => [y.year, y.votes, y.documents, y.attendance === null ? '—' : oneDecimal(y.attendance)]),
      columnUnits: [null, 'count', 'count', 'percent'],
    },
    explainer: text(viewKey(ID, 'explainer'), { years: rows.length }),
  };
}

/** The pre-election dashboard's "fourth quarter" view. */
export const preElectionView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(years(data).length > 0, text),
  build,
};
