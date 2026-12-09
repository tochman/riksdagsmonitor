/**
 * @module Scripts/BuildDashboardSummaries/Modules/AnomalyDetection
 * @description Writes the Anomaly detection dashboard's two prepared files
 * (US-0106 U16, US15.1, AC15.1.1): every quarter the seasonal anomaly export
 * marks as notable, with its kind, votes, usual votes, documents, attendance,
 * the three distances from normal and the largest; and every quarter of the
 * quarterly activity export with the same distances and the largest by size.
 * The exports' columns are checked first, so a renamed column fails the
 * build naming the file and the column. Each file is dated with the end of
 * its newest quarter (31 March 2026 and 30 June 2026 in the data).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  ANOMALY_DETECTION_EXPORTS as EXPORTS,
  ANOMALY_DETECTION_EXPORT_COLUMNS as COLUMNS,
  ANOMALY_DETECTION_FILES,
  anomalyQuartersSummary,
  anomalyTimelineSummary,
  newestQuarterEndOf,
  parseAnomalyRows,
  parseTimelineRows,
} from '../../../src/browser/dashboard-views/summaries/anomaly-detection.js';
import { preparedCsv, type SourceParser, type SummaryModule } from '../module-api.js';
import { requireColumns } from '../sources.js';

/** The file each Anomaly detection summary is written to, relative to the output directory. */
export const ANOMALY_DETECTION_OUTPUTS = {
  quarters: ANOMALY_DETECTION_FILES.quarters.replace(/^summaries\//, ''),
  timeline: ANOMALY_DETECTION_FILES.timeline.replace(/^summaries\//, ''),
} as const;

/** A parser that first checks the export has every column it reads. */
function checked<T>(file: string, columns: readonly string[], parse: SourceParser<T>): SourceParser<T> {
  return (rows: readonly CsvRow[]) => {
    const first = rows[0];
    const header = first ? [Object.fromEntries(Object.keys(first).map((column) => [column, '']))] : [];
    requireColumns(file, header, columns);
    return parse(rows);
  };
}

const readQuarters = checked(EXPORTS.quarters, COLUMNS.quarters, parseAnomalyRows);
const readTimeline = checked(EXPORTS.timeline, COLUMNS.timeline, parseTimelineRows);

export const summaryModule: SummaryModule = {
  id: 'anomaly-detection',
  build(context) {
    const quarters = context.read(EXPORTS.quarters, readQuarters);
    const timeline = context.read(EXPORTS.timeline, readTimeline);
    return [
      preparedCsv(ANOMALY_DETECTION_OUTPUTS.quarters, anomalyQuartersSummary(quarters),
        { asOf: newestQuarterEndOf(quarters), source: EXPORTS.quarters, rule: 'newest-record' }),
      preparedCsv(ANOMALY_DETECTION_OUTPUTS.timeline, anomalyTimelineSummary(timeline),
        { asOf: newestQuarterEndOf(timeline), source: EXPORTS.timeline, rule: 'newest-record' }),
    ];
  },
};
