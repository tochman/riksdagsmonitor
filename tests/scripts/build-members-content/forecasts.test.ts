/**
 * @module tests/scripts/build-members-content/forecasts
 * @description The committee forecasts file (unit U8, AC8.11.1, AC8.11.2,
 * AC8.11.4): the committee decisions mapped to matters, the open matters of
 * the current term per committee, each with the expected week and its basis
 * from U3's `forecastReportWeek`, or "too little data" when the committee
 * reported fewer than five matters this term.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseCSV } from '../../../src/browser/cia/csv-utils.js';
import { forecastReportWeek } from '../../../src/browser/shared/analytics/forecast.js';
import { buildForecasts, toCommitteeMatters } from '../../../scripts/build-members-content/forecasts.js';

const TODAY = '2026-12-06';
const GENERATED_AT = '2026-12-06T04:30:00.000Z';
const ROWS = parseCSV(readFileSync(resolve(process.cwd(), 'tests/fixtures/members/committee-decisions.csv'), 'utf8'));

describe('toCommitteeMatters', () => {
  it('maps decided reports to reported matters and undecided ones to open matters, skipping non-committees', () => {
    const matters = toCommitteeMatters(ROWS);
    expect(matters).toHaveLength(9);
    expect(matters.find((matter) => matter.id === 'FiU1')).toEqual({
      id: 'FiU1', title: 'Statens budget 1', committee: 'FIU', receivedOn: '2026-10-01', reportedOn: '2026-10-21',
    });
    expect(matters.find((matter) => matter.id === 'FiU6')?.reportedOn).toBeNull();
    expect(matters.find((matter) => matter.id === 'UbU2')?.reportedOn).toBeNull();
    expect(matters.some((matter) => matter.id === 'XX1')).toBe(false);
  });
});

describe('buildForecasts', () => {
  const file = buildForecasts(toCommitteeMatters(ROWS), { today: TODAY, generatedAt: GENERATED_AT });

  it('lists each committee with the matters it has received but not reported this term (AC8.11.1)', () => {
    expect(file).toMatchObject({ version: 1, generatedAt: GENERATED_AT, term: '2026–2030' });
    expect(file.committees.map((committee) => committee.committee)).toEqual(['FIU', 'UBU']);
    expect(file.committees[0].matters.map((matter) => matter.id)).toEqual(['FiU6']);
    expect(file.committees[1].matters.map((matter) => matter.id)).toEqual(['UbU2']);
  });

  it("gives the expected week and its basis from the committee's median this term (AC8.11.2)", () => {
    const matters = toCommitteeMatters(ROWS);
    const open = matters.find((matter) => matter.id === 'FiU6')!;
    const expected = forecastReportWeek(open, matters);
    expect(expected.kind).toBe('forecast');
    const entry = file.committees[0].matters[0];
    expect(entry).toEqual({
      id: 'FiU6',
      title: 'Öppen fråga om skatter',
      receivedOn: '2026-11-02',
      forecast: { kind: 'forecast', expectedWeek: '2026-W48', expectedOn: '2026-11-26', medianDays: 24, mattersCounted: 5 },
    });
  });

  it('says there is too little data when the committee reported fewer than five matters this term (AC8.11.4)', () => {
    expect(file.committees[1].matters[0].forecast).toEqual({ kind: 'too-little-data', mattersCounted: 1, minimumMatters: 5 });
  });

  it('leaves out open matters received in an earlier term', () => {
    expect(file.committees.flatMap((committee) => committee.matters).some((matter) => matter.id === 'FiU9')).toBe(false);
  });

  it('is empty, not broken, when there are no open matters', () => {
    const reported = toCommitteeMatters(ROWS).filter((matter) => matter.reportedOn !== null);
    expect(buildForecasts(reported, { today: TODAY, generatedAt: GENERATED_AT }).committees).toEqual([]);
  });
});
