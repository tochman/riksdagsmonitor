/**
 * @file tests/dashboard-views/anomaly-detection.test.ts
 * @description The Anomaly detection main view (US-0106 U16, US15.1,
 * AC15.1.1, AC15.1.2), built as its refined board draws it: one bar per
 * unusual quarter in the picked period ("Since 2020" or "Since 2002"),
 * valued at its largest distance from normal; the "In short" summary; four
 * key figures; and a drill-down to what drove each quarter. The usual
 * attendance is the average of the timeline quarters not driven by
 * attendance, and "the pandemic quarters" are the attendance-driven quarters
 * from April 2020 to June 2021 only. Fixture tables are rows of the prepared
 * files with made-up counts and distances; they include a `NO_ANOMALY`
 * quarter and an attendance-driven quarter outside 2020–2021.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadedTables, LoadResult, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { anomalyDetectionView } from '../../src/browser/dashboard-views/existing/anomaly-detection.js';
import { ANOMALY_DETECTION_SOURCES } from '../../src/browser/dashboard-views/summaries/anomaly-detection.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const QUARTERS = 'year,quarter,kind,votes,usual_votes,documents,attendance,votes_distance,documents_distance,attendance_distance,largest_distance';
const TIMELINE = 'year,quarter,votes,documents,attendance,votes_distance,documents_distance,attendance_distance,largest_distance';

/** Eight unusual quarters since 2002, five since 2020 (three of them the pandemic's); 2010 is driven by attendance outside 2020–2021. */
const QUARTER_LINES = [
  '2004,1,BALLOT_ANOMALY,250,140.4,160,81.5,2.9,-0.7,0.05,2.9',
  '2006,1,DOCUMENT_ANOMALY,200,140.4,1500,80.2,1.8,10.5,-0.04,10.5',
  '2010,3,ATTENDANCE_ANOMALY,6,5.5,900,60.4,0.1,0.05,-2.4,2.4',
  '2014,2,NO_ANOMALY,190,200.2,410,87.6,-0.08,1.7,0.4,1.7',
  '2020,2,ATTENDANCE_ANOMALY,220,200.2,210,15.6,0.3,-0.16,-2.75,2.75',
  '2020,3,ATTENDANCE_ANOMALY,5,5.5,850,16.2,-0.09,-0.02,-3.52,3.52',
  '2021,2,BALLOT_ATTENDANCE_ANOMALY,340,200.2,280,16.1,2.15,0.49,-2.72,2.72',
  '2021,3,NO_ANOMALY,8,5.5,1900,88,0.6,1.96,0.38,1.96',
  '2022,2,BALLOT_ANOMALY,420,200.2,360,84.4,3.36,1.24,0.29,3.36',
  '2026,1,BALLOT_ANOMALY,210,140.4,470,85.3,2.21,1.84,0.29,2.21',
];

/** Out of the attendance-driven quarters, the usual attendance is (89.1 + 81.5 + 86.1 + 85.3 + 93.1) / 5 = 87.02. */
const TIMELINE_LINES = [
  '2002,4,90,3200,89.1,-0.11,0.7,0.4,0.7',
  '2004,1,250,160,81.5,2.9,-0.7,0.05,2.9',
  '2010,3,6,900,60.4,0.1,0.05,-2.4,2.4',
  '2019,1,150,250,86.1,0.3,0,0.3,0.3',
  '2020,2,220,210,15.6,0.3,-0.16,-2.75,2.75',
  '2020,3,5,850,16.2,-0.09,-0.02,-3.52,3.52',
  '2021,2,340,280,16.1,2.15,0.49,-2.72,2.72',
  '2026,1,210,470,85.3,2.21,1.84,0.29,2.21',
  '2026,2,230,300,93.1,0.55,0.75,0.68,0.75',
];

function tables(quarterLines: readonly string[] = QUARTER_LINES): LoadedTables {
  return { quarters: rows(QUARTERS, quarterLines), timeline: rows(TIMELINE, TIMELINE_LINES) };
}

const data = anomalyDetectionView.prepare!(tables());

function build(period: string, context: ViewContext = ENGLISH, from = data): ViewResult {
  const result = anomalyDetectionView.build(from, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

describe('anomalyDetectionView — the Anomaly detection dashboard', () => {
  it('offers "Since 2020" and "Since 2002", with "Since 2020" shown first', () => {
    const options = anomalyDetectionView.periods(data, ENGLISH);
    expect(options).toEqual([{ id: 'since-2020', label: 'Since 2020' }, { id: 'since-2002', label: 'Since 2002' }]);
    expect(anomalyDetectionView.defaultPeriod?.(options)).toBe('since-2020');
    expect(anomalyDetectionView.periodLabel).toBeUndefined();
  });

  it('charts one bar per unusual quarter in the period, oldest first, labelled with year and quarter, at its largest distance with one decimal', () => {
    const chart = build('since-2020').chart;
    expect(chart).toMatchObject({ type: 'bar', unit: 'score' });
    expect(chart.labels).toEqual(['2020 Apr–Jun', '2020 Jul–Sep', '2021 Apr–Jun', '2022 Apr–Jun', '2026 Jan–Mar']);
    expect(chart.series).toEqual([{ label: 'Largest distance from normal', data: [2.8, 3.5, 2.7, 3.4, 2.2] }]);
    expect(build('since-2002').chart.labels).toHaveLength(8);
    expect(build('since-2002').chart.series[0]!.data.slice(0, 3)).toEqual([2.9, 10.5, 2.4]);
  });

  it('leaves out a quarter the export marks NO_ANOMALY', () => {
    const labels = build('since-2002').chart.labels;
    expect(labels).not.toContain('2014 Apr–Jun');
    expect(labels).not.toContain('2021 Jul–Sep');
  });

  it('builds the finding from the period\'s numbers, including a period where attendance drove none', () => {
    expect(build('since-2020').finding).toBe('Most unusual quarters since 2020 came from the pandemic; early 2026 stood out for its many votes');
    expect(build('since-2002').finding).toBe('Unusual quarters since 2002 were most often driven by votes; early 2026 stood out for its many votes');
    const votesOnly = anomalyDetectionView.prepare!(tables(QUARTER_LINES.filter((l) => /^(2022|2026)/.test(l))));
    expect(build('since-2020', ENGLISH, votesOnly).finding)
      .toBe('Most unusual quarters since 2020 were driven by votes; early 2026 stood out for its many votes');
  });

  it('gives 4 key figures for the period, with their values, units and named quarters', () => {
    const figures = build('since-2020').figures;
    expect(figures.map((f) => [f.key, f.value, f.unit, f.previous])).toEqual([
      ['unusual', 5, 'count', null],
      ['attendance', 16, 'percent', null],
      ['newest', 210, 'count', null],
      ['largest', 3.5, 'score', null],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Unusual quarters since 2020',
      'Attendance in the pandemic quarters, against a usual 87%',
      'Votes in January–March 2026, against a usual 140',
      'Largest distance from normal, July–September 2020',
    ]);
    const all = build('since-2002').figures;
    expect(all.find((f) => f.key === 'unusual')?.value).toBe(8);
    expect(all.find((f) => f.key === 'largest')).toMatchObject({ value: 10.5, label: 'Largest distance from normal, January–March 2006' });
  });

  it('takes the usual attendance as the average of the timeline quarters not driven by attendance', () => {
    expect(data.usualAttendance).toBeCloseTo(87.02, 2);
    expect(build('since-2020').explainer).toContain('The usual attendance, 87%, is the average of the quarters since 2002 not driven by attendance.');
  });

  it('calls only the attendance-driven quarters from April 2020 to June 2021 the pandemic quarters', () => {
    expect(build('since-2002').summary).toContain('Three came from the pandemic, when attendance fell to 16%. One more was driven by attendance.');
    const outside = anomalyDetectionView.prepare!(tables(QUARTER_LINES.filter((l) => !/^202[01]/.test(l))));
    const result = build('since-2002', ENGLISH, outside);
    expect(result.summary).toContain('One was driven by attendance.');
    expect(result.summary).not.toContain('pandemic');
    // Without the 2020–2021 rows in the quarters file, the timeline's low 2020–2021 attendance counts in the usual (60.4).
    expect(result.figures.find((f) => f.key === 'attendance')).toMatchObject({
      value: 60, label: 'Attendance in the quarters driven by attendance, against a usual 60%',
    });
  });

  it('shows "n/a" with a reason, never 0, for a zero or missing value (FR2.4)', async () => {
    const zero = anomalyDetectionView.prepare!(tables(['2026,1,BALLOT_ANOMALY,0,140.4,,,2.21,,0.29,2.21']));
    const result = build('since-2020', ECHO, zero);
    expect(result.figures.find((f) => f.key === 'newest')).toMatchObject({ value: null, reason: 'dashboardViews.anomalyDetection.na.noValue' });
    expect(result.figures.find((f) => f.key === 'attendance')).toMatchObject({ value: null, reason: 'dashboardViews.anomalyDetection.na.noAttendance' });
    const items = await build('since-2020', ENGLISH, zero).drill!.load({ index: 0, label: '2026 Jan–Mar' });
    expect(items.items.map((i) => i.detail)).toEqual(['n/a (2.2)', 'n/a', 'n/a (0.3)']);
  });

  it('writes the "In short" summary from the numbers', () => {
    expect(build('since-2020').summary).toBe([
      'Five quarters since 2020 stood out.',
      'Three came from the pandemic, when attendance fell to 16%.',
      'The newest, January to March 2026, had 210 votes against a usual 140.',
      'Pick a quarter to see what drove it.',
    ].join(' '));
    expect(build('since-2002').summary?.startsWith('Eight quarters since 2002 stood out.')).toBe(true);
  });

  it('lists what drove a quarter: the driving line, votes against usual, documents and attendance, each with its distance', async () => {
    const drill = build('since-2020').drill!;
    expect(drill.title).toBe('what drove it');
    expect(drill.what).toBe('what drove it');
    expect(drill.link).toEqual({ text: 'Open every quarter since 2002', href: ANOMALY_DETECTION_SOURCES.timeline.path });
    const pandemic = await drill.load({ index: 1, label: '2020 Jul–Sep' });
    expect(pandemic.more).toBe('Driven by attendance. Each measure against the usual for that quarter:');
    expect(pandemic.items).toEqual([
      { name: 'Votes', detail: '5 against a usual 6 (-0.1)' },
      { name: 'Documents', detail: '850 (0.0)' },
      { name: 'Attendance', detail: '16% (-3.5)' },
    ]);
    expect((await drill.load({ index: 2, label: '2021 Apr–Jun' })).more)
      .toBe('Driven by votes and attendance. Each measure against the usual for that quarter:');
    expect((await drill.load({ index: 9, label: '?' })).why).toBe('The data has no figures for this quarter.');
  });

  it('has the newest unusual quarter, the one the board draws open, as the last bar with its figures', async () => {
    const result = build('since-2020');
    expect(result.chart.labels.at(-1)).toBe('2026 Jan–Mar');
    const items = await result.drill!.load({ index: result.chart.labels.length - 1, label: '2026 Jan–Mar' });
    expect(items.more).toBe('Driven by votes. Each measure against the usual for that quarter:');
    expect(items.items).toEqual([
      { name: 'Votes', detail: '210 against a usual 140 (2.2)' },
      { name: 'Documents', detail: '470 (1.8)' },
      { name: 'Attendance', detail: '85% (0.3)' },
    ]);
  });

  describe('empty and failed data (AC15.1.2)', () => {
    let container: HTMLElement;

    beforeEach(() => {
      container = document.createElement('section');
      document.body.append(container);
    });

    afterEach(() => {
      container.remove();
    });

    it('gives the empty result without data, and the framework\'s failed state with no invented quarter when a file fails to load', async () => {
      const none = anomalyDetectionView.prepare!({ quarters: [], timeline: [] });
      expect(anomalyDetectionView.periods(none, ENGLISH)).toEqual([]);
      expect(anomalyDetectionView.build(none, 'since-2020', ENGLISH)).toEqual({ empty: true });
      expect(anomalyDetectionView.build(data, 'since-1990', ENGLISH)).toEqual({ empty: true });
      const handle = await renderDashboard(anomalyDetectionView, container, {
        text: echoText,
        lang: 'en',
        load: async (): Promise<LoadResult> => ({ ok: false, reason: 'gone', file: ANOMALY_DETECTION_SOURCES.timeline.path }),
        loadDates: async () => null,
        location: { href: 'https://riksdagsmonitor.com/dashboards/anomaly-detection.html', search: '' },
        history: { replaceState: () => undefined },
      });
      expect(handle.ok).toBe(false);
      expect(container.querySelector('.rm-dashboard-failed')).not.toBeNull();
      expect(container.querySelector('.rm-value-bar')).toBeNull();
      expect(container.textContent).not.toContain('Apr–Jun');
    });
  });

  it('downloads the quarters file, whose date in the dates file is the chart\'s and the figures\' date', () => {
    const first = Object.values(anomalyDetectionView.sources)[0]!;
    expect(first.path).toBe(ANOMALY_DETECTION_SOURCES.quarters.path);
    const dates = parseDataDates({ files: { 'anomaly-quarters.csv': { asOf: '2026-03-31' } } });
    expect(dataDateFor(dates, first.path)).toBe('2026-03-31');
    expect(anomalyDetectionView.slug).toBe('anomaly-detection');
    expect(anomalyDetectionView.fullSource?.path).toBe('/cia-data/seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv');
  });
});
