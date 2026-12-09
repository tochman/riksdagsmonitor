/**
 * @module DashboardViews/Existing/AnomalyDetectionTimeline
 * @description "Which quarters were unusual since 2002?" (US-0106 U16,
 * US15.1, AC15.1.4): the "More charts" view on the Anomaly detection page,
 * in its own framework section (ADR-002). Every quarter of the quarterly
 * export as a timeline, at its largest distance from normal by size, so the
 * pandemic's low attendance shows as a large distance too; the 2.0 line,
 * where a quarter counts as unusual, is drawn as a second, flat series. The
 * table gives every quarter's three signed distances. It reads
 * `anomaly-timeline.csv`, which runs a quarter further than the anomaly
 * export (to June 2026), so its data date is its own.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { ANOMALY_DETECTION_SOURCES, parseAnomalyTimelineSummary, type TimelineQuarter } from '../summaries/anomaly-detection.js';
import { byQuarter, distanceText, quarterLabel, tenthOrNull } from './anomaly-detection.js';
import { singlePeriod } from './common.js';

const ID = 'anomaly-detection-timeline';
/** A quarter counts as unusual from this distance, in standard deviations. */
export const UNUSUAL_FROM = 2;

const key = (name: string): string => viewKey(ID, name);

/** Every quarter of the quarterly export, oldest first. */
export interface TimelineData {
  readonly quarters: readonly TimelineQuarter[];
}

function build(data: TimelineData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { quarters } = data;
  if (quarters.length === 0) return { empty: true };
  const { text } = context;
  const na = text('dashboardFramework.na.value');
  const first = quarters[0]!.year;
  const labels = quarters.map((q) => quarterLabel(q, text));
  return {
    finding: text(key('title'), { first }),
    figures: [],
    chart: {
      type: 'line',
      labels,
      series: [
        { label: text(key('series.largest')), data: quarters.map((q) => tenthOrNull(q.largestDistance)) },
        { label: text(key('series.line'), { from: distanceText(UNUSUAL_FROM, context.lang) }), data: quarters.map(() => UNUSUAL_FROM) },
      ],
      unit: 'score',
      labelHeading: text(key('table.quarter')),
    },
    explainer: text(key('explainer'), { first }),
    table: {
      caption: text(key('table.caption'), { first }),
      columns: [text(key('table.quarter')), text(key('table.votes')), text(key('table.documents')), text(key('table.attendance'))],
      rows: quarters.map((q, i) => [
        labels[i]!, tenthOrNull(q.votesDistance) ?? na, tenthOrNull(q.documentsDistance) ?? na, tenthOrNull(q.attendanceDistance) ?? na,
      ]),
      columnUnits: [null, 'score', 'score', 'score'],
    },
  };
}

function prepare(tables: LoadedTables): TimelineData {
  const quarters = parseAnomalyTimelineSummary(tables.timeline ?? []).sort(byQuarter);
  return { quarters };
}

/** The "which quarters were unusual" view of the Anomaly detection page. */
export const anomalyDetectionTimelineView: DashboardView<TimelineData> = {
  id: ID,
  slug: 'anomaly-detection',
  sources: { timeline: ANOMALY_DETECTION_SOURCES.timeline },
  prepare,
  periods: (data, context) => singlePeriod(data.quarters.length > 0, context.text),
  build,
};
