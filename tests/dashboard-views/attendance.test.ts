/**
 * @file tests/dashboard-views/attendance.test.ts
 * @description The free Attendance dashboard's main view (US-0106 U4, US3.1,
 * AC3.1.1, AC3.1.2, AC3.1.4), as its refined board draws it: one bar per
 * party for the newest full year, highest first, with the whole percent
 * beside each bar; the finding names the year and the lowest party's whole
 * percent; no period picker, key figures, summary, comparison or drill-down
 * (FR3.1). The present share is (votes − absent) / votes; a party with no
 * votes shows "n/a" (FR2.4). The counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadedTables, LoadResult, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { attendanceView } from '../../src/browser/dashboard-views/attendance.js';
import { attendanceMemberView } from '../../src/browser/dashboard-views/attendance-member.js';
import { attendanceYearsView } from '../../src/browser/dashboard-views/attendance-years.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'year,party,votes,absent,present_share';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** 2025: M 88 %, S 85 %, C 84.3 %, L 80.9 % and KD with no votes; 2024 is older and not shown. */
const TABLES: LoadedTables = {
  parties: rows(HEADER, [
    '2024,S,1000,100,90',
    '2025,S,2000,300,85',
    '2025,C,300,47,84.3333',
    '2025,KD,0,0,',
    '2025,L,1000,191,80.9',
    '2025,M,1000,120,88',
  ]),
};

const data = attendanceView.prepare!(TABLES);

function built(): ViewResult {
  const result = attendanceView.build(data, '2025', CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

const DATES = parseDataDates({ files: { 'attendance.csv': { asOf: '2025-12-31', source: 'x.csv', rule: 'newest-full-year' } } });

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Attendance</h2>';
  document.body.append(container);
  return renderDashboard(attendanceView, container, {
    text: CONTEXT.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/dashboards/attendance.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('attendanceView — the free Attendance board', () => {
  it('has no period picker: it offers only the newest full year, so there is nothing to pick', async () => {
    expect(attendanceView.periods(data, CONTEXT)).toEqual([{ id: '2025', label: '2025' }]);
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('select')).toBeNull();
  });

  it('draws one bar per party for the newest full year, highest first, with whole percents beside the bars', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'bar', unit: 'percent', horizontal: true, valuesBesideBars: true });
    expect(chart.labels).toEqual(['Moderates (M)', 'Social Democrats (S)', 'Centre Party (C)', 'Liberals (L)', 'Christian Democrats (KD)']);
    expect(chart.series).toHaveLength(1);
    expect(chart.series[0]!.data).toEqual([88, 85, 84, 81, null]);
    expect(chart.labelHeading).toBe('Party');
  });

  it('names the year and the lowest party\'s whole percent in the finding', () => {
    expect(built().finding).toBe('Every party was present for at least 81% of the chamber’s votes in 2025');
  });

  it('has no key figures, summary, comparison or drill-down (AC3.1.1)', () => {
    const result = built();
    expect(result.figures).toEqual([]);
    expect(result.summary).toBeUndefined();
    expect(result.comparison).toBeUndefined();
    expect(result.drill).toBeUndefined();
  });

  it('writes the chart note from the text keys and the data date from the dates file', async () => {
    expect(built().explainer).toBe('Share of members’ votes cast rather than missed, per party, in 2025. '
      + 'From the CIA annual party votes export. '
      + '2025 is the newest full year in the data (2026 is not complete yet).');
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of December 31, 2025.');
    expect(container.querySelector('[data-rm-part="explainer"] p')?.textContent).toContain('in 2025');
  });

  it('shows "n/a" for a party with no votes, never 0 (FR2.4), and lists every value to one decimal in the table', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Party', 'Present']);
    expect(table.columnUnits).toEqual([null, 'percent']);
    expect(table.rows).toEqual([
      ['Moderates (M)', 88], ['Social Democrats (S)', 85], ['Centre Party (C)', 84.3], ['Liberals (L)', 80.9],
      ['Christian Democrats (KD)', 'n/a'],
    ]);
  });

  it('gives the empty result without data', () => {
    const none = attendanceView.prepare!({ parties: [] });
    expect(attendanceView.periods(none, CONTEXT)).toEqual([]);
    expect(attendanceView.build(none, '2025', CONTEXT)).toEqual({ empty: true });
    expect(attendanceView.build(data, '2023', CONTEXT)).toEqual({ empty: true });
  });

  it('gives the framework\'s failed state, with Try again, when the file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: '/cia-data/summaries/attendance.csv' }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent).toBe('Attendance');
  });

  it('reads the two prepared files only: the party file here and in the year-by-year chart, the member file in the lookup', () => {
    const paths = (sources: Readonly<Record<string, { path: string }>>): string[] => Object.values(sources).map((s) => s.path);
    expect(paths(attendanceView.sources)).toEqual(['/cia-data/summaries/attendance.csv']);
    expect(paths(attendanceYearsView.sources)).toEqual(['/cia-data/summaries/attendance.csv']);
    // US-0106 U12: the lookup also reads the profile index, to link a member to their profile.
    expect(paths(attendanceMemberView.sources)).toEqual(['/cia-data/summaries/attendance-members.csv', '/cia-data/summaries/profile-index.csv']);
    expect(attendanceView.fullSource?.path).toBe('/cia-data/party/distribution_annual_party_votes.csv');
  });
});
