/**
 * @file tests/dashboard-views/anomaly-detection-timeline.test.ts
 * @description The "More charts" view kept on the Anomaly detection page
 * (US-0106 U16, US15.1, AC15.1.4), its own framework view in its own section
 * (ADR-002): "Which quarters were unusual since 2002?", every quarter's
 * largest distance from normal by size as a timeline, with the 2.0 line
 * marked and every quarter's three signed distances in its table. The
 * distances are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { anomalyDetectionTimelineView } from '../../src/browser/dashboard-views/existing/anomaly-detection-timeline.js';
import { ANOMALY_DETECTION_SOURCES } from '../../src/browser/dashboard-views/summaries/anomaly-detection.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** Out of order on purpose; 2020 July–September has a large negative attendance distance; 2019 has no documents distance. */
const timeline = anomalyDetectionTimelineView.prepare!({
  timeline: rows('year,quarter,votes,documents,attendance,votes_distance,documents_distance,attendance_distance,largest_distance', [
    '2020,3,5,850,16.2,-0.09,-0.02,-3.52,3.52',
    '2002,4,90,3200,89.1,-0.11,0.7,0.4,0.7',
    '2019,1,150,250,86.1,0.3,,0.3,0.3',
    '2026,2,230,300,93.1,0.55,0.75,0.68,0.75',
  ]),
});

function built(): ViewResult {
  const options = anomalyDetectionTimelineView.periods(timeline, CONTEXT);
  const result = anomalyDetectionTimelineView.build(timeline, options[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

describe('anomalyDetectionTimelineView — which quarters were unusual since 2002', () => {
  it('draws one point per quarter, oldest first, at its largest distance by size', () => {
    const result = built();
    expect(result.chart).toMatchObject({ type: 'line', unit: 'score' });
    expect(result.chart.labels).toEqual(['2002 Oct–Dec', '2019 Jan–Mar', '2020 Jul–Sep', '2026 Apr–Jun']);
    expect(result.chart.series[0]).toEqual({ label: 'Largest distance from normal', data: [0.7, 0.3, 3.5, 0.8] });
    expect(Object.values(anomalyDetectionTimelineView.sources)[0]?.path).toBe(ANOMALY_DETECTION_SOURCES.timeline.path);
  });

  it('marks the 2.0 line, where a quarter counts as unusual', () => {
    const result = built();
    expect(result.chart.series[1]).toEqual({ label: 'Unusual from 2.0', data: [2, 2, 2, 2] });
    expect(result.explainer).toBe('Every quarter’s largest distance from normal since 2002, by size, in standard deviations. '
      + 'The line at 2.0 marks where a quarter counts as unusual. '
      + 'The table gives each quarter’s three distances; a negative distance is below normal.');
  });

  it('lists the three signed distances of every quarter in the table', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Quarter', 'Votes', 'Documents', 'Attendance']);
    expect(table.rows).toEqual([
      ['2002 Oct–Dec', -0.1, 0.7, 0.4],
      ['2019 Jan–Mar', 0.3, 'n/a', 0.3],
      ['2020 Jul–Sep', -0.1, 0, -3.5],
      ['2026 Apr–Jun', 0.6, 0.8, 0.7],
    ]);
    expect(table.columnUnits).toEqual([null, 'score', 'score', 'score']);
  });

  it('is titled with the board\'s question, and is empty without data', () => {
    expect(built().finding).toBe('Which quarters were unusual since 2002?');
    expect(built().figures).toEqual([]);
    const none = anomalyDetectionTimelineView.prepare!({ timeline: [] });
    expect(anomalyDetectionTimelineView.periods(none, CONTEXT)).toEqual([]);
    expect(anomalyDetectionTimelineView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
