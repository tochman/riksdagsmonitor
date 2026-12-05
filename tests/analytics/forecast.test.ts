/**
 * @module Tests/Analytics/Forecast
 * @description Committee forecasts: the expected report week of an open matter from the committee's
 * median handling time this term (U3, US8.11, AC8.11.2–AC8.11.4).
 *
 * Worked values: the FiU matters reported in the 2022–2026 term took 50, 70, 49, 80 and 60 days, so the
 * median is 60. An open matter received 2025-01-15 is expected 2025-03-16, in ISO week 2025-W11.
 */
import { describe, expect, it } from 'vitest';

import { MIN_REPORTED_MATTERS, forecastReportWeek } from '../../src/browser/shared/analytics/forecast.js';
import type { CommitteeMatter } from '../../src/browser/shared/analytics/forecast.js';

const reportedThisTerm: CommitteeMatter[] = [
  { committee: 'FiU', receivedOn: '2023-01-10', reportedOn: '2023-03-01' },
  { committee: 'FiU', receivedOn: '2023-02-01', reportedOn: '2023-04-12' },
  { committee: 'FiU', receivedOn: '2023-09-15', reportedOn: '2023-11-03' },
  { committee: 'FiU', receivedOn: '2024-01-08', reportedOn: '2024-03-28' },
  { committee: 'FiU', receivedOn: '2024-10-01', reportedOn: '2024-11-30' },
];
const reportedBeforeTerm: CommitteeMatter = { committee: 'FiU', receivedOn: '2022-05-01', reportedOn: '2022-06-15' };
const otherCommittee: CommitteeMatter = { committee: 'SoU', receivedOn: '2023-01-01', reportedOn: '2023-12-31' };
const open: CommitteeMatter = { committee: 'FiU', receivedOn: '2025-01-15', reportedOn: null };

describe('forecastReportWeek', () => {
  it('expects the report in the ISO week of received date plus the median handling days', () => {
    const forecast = forecastReportWeek(open, [...reportedThisTerm, otherCommittee, open]);
    expect(forecast).toMatchObject({
      kind: 'forecast',
      expectedOn: '2025-03-16',
      expectedWeek: { year: 2025, week: 11, label: '2025-W11' },
    });
  });

  it('returns its basis: median days, matters counted, committee and term', () => {
    expect(forecastReportWeek(open, reportedThisTerm).basis).toEqual({
      committee: 'FIU',
      term: '2022–2026',
      medianDays: 60,
      mattersCounted: 5,
      minimumMatters: MIN_REPORTED_MATTERS,
    });
  });

  it('says there is too little data with fewer than five reported matters', () => {
    const forecast = forecastReportWeek(open, reportedThisTerm.slice(0, 4));
    expect(forecast).toEqual({
      kind: 'too-little-data',
      basis: { committee: 'FIU', term: '2022–2026', medianDays: null, mattersCounted: 4, minimumMatters: 5 },
    });
  });

  it('uses the mean of the two middle values for an even count', () => {
    const sixth: CommitteeMatter = { committee: 'FIU', receivedOn: '2024-11-01', reportedOn: '2025-01-30' };
    const forecast = forecastReportWeek(open, [...reportedThisTerm, sixth]);
    expect(forecast.basis.medianDays).toBe(65);
    expect(forecast).toMatchObject({ kind: 'forecast', expectedOn: '2025-03-21', expectedWeek: { label: '2025-W12' } });
  });

  it('ignores matters reported before the term and matters with an impossible order of dates', () => {
    const reversed: CommitteeMatter = { committee: 'FiU', receivedOn: '2024-05-01', reportedOn: '2024-04-01' };
    const forecast = forecastReportWeek(open, [...reportedThisTerm, reportedBeforeTerm, reversed]);
    expect(forecast.basis.mattersCounted).toBe(5);
    expect(forecast.basis.medianDays).toBe(60);
  });

  it('says there is too little data for a matter received before any known term', () => {
    const old: CommitteeMatter = { committee: 'FiU', receivedOn: '1990-01-01', reportedOn: null };
    expect(forecastReportWeek(old, reportedThisTerm)).toEqual({
      kind: 'too-little-data',
      basis: { committee: 'FIU', term: null, medianDays: null, mattersCounted: 0, minimumMatters: 5 },
    });
  });

  it('rounds a half-day median to the nearest day for the date and keeps it exact in the basis', () => {
    const odd: CommitteeMatter[] = [
      ...reportedThisTerm,
      { committee: 'FiU', receivedOn: '2024-11-01', reportedOn: '2024-12-31' },
    ];
    const forecast = forecastReportWeek(open, odd);
    expect(forecast.basis.medianDays).toBe(60);
    const halfDay = forecastReportWeek(open, [...odd.slice(0, 5), { committee: 'FiU', receivedOn: '2024-11-01', reportedOn: '2025-01-01' }]);
    expect(halfDay.basis.medianDays).toBe(60.5);
    expect(halfDay).toMatchObject({ expectedOn: '2025-03-17' });
  });
});
