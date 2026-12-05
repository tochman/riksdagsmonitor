/**
 * @module DashboardViews/Existing/AnomalyDetection
 * @description The anomaly-detection dashboard's framework section (U5,
 * US4.1): the quarters whose votes, attendance or documents were unusual for
 * that time of year, by kind, from the seasonal anomaly detection. Normal
 * quarters are left out. The finding names the most common kind.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, singlePeriod, type RowsData } from './common.js';

const ID = 'anomaly-detection';

/** The kinds the CIA export uses, and their text key suffix. */
const KINDS: Readonly<Record<string, string>> = {
  ATTENDANCE_ANOMALY: 'attendance',
  BALLOT_ANOMALY: 'votes',
  DOCUMENT_ANOMALY: 'document',
  BALLOT_ATTENDANCE_ANOMALY: 'votesAndAttendance',
};

function unusual(data: RowsData) {
  return data.rows.filter((row) => cellText(row, 'anomaly_type') in KINDS);
}

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const rows = unusual(data);
  if (rows.length === 0) return { empty: true };
  const kindLabel = (code: string): string => text(viewKey(ID, `types.${KINDS[code]}`));
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = kindLabel(cellText(row, 'anomaly_type'));
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const kinds = rankDescending([...counts].map(([kind, count]) => ({ kind, count })), (k) => k.count, (k) => k.kind);
  const common = kinds[0]!;
  const critical = rows.filter((row) => cellText(row, 'anomaly_severity') === 'CRITICAL').length;
  return {
    finding: text(viewKey(ID, 'finding'), { type: common.kind, count: common.count, total: rows.length }),
    figures: [
      { key: 'unusual', label: text('dashboardFramework.figure.unusualQuarters'), value: rows.length, unit: 'count' },
      { key: 'critical', label: text('dashboardFramework.figure.criticalQuarters'), value: critical, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: kinds.map((k) => k.kind),
      series: [{ label: text('dashboardFramework.figure.unusualQuarters'), data: kinds.map((k) => k.count) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.kind'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, rows.length, 'count') }),
  };
}

/** The anomaly-detection dashboard's "unusual quarters" view. */
export const anomalyDetectionView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(unusual(data).length > 0, text),
  build,
};
