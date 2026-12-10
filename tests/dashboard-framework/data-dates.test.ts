/**
 * @file tests/dashboard-framework/data-dates.test.ts
 * @description The data date of a prepared file (US-0106 U1, FR1.4,
 * ADR-003): read from the builder's `data-dates.json`, loaded once per page.
 * An unknown file, or a dates file that fails, gives no date, so the line is
 * left out; it is never filled with today's date. Dates are written in the
 * page language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DATA_DATES_PATH,
  formatDataDate,
  readDataDate,
  resetDataDates,
} from '../../src/browser/dashboard-framework/data-dates.js';

const DATES = {
  files: {
    'attendance.csv': { asOf: '2025-06-18', source: 'view_riksdagen_committee_ballot_decision_party_summary.csv', rule: 'newest-record' },
    // US-0106 U7: the newest report of the newest full year (AC6.1.2).
    'committee-workload.csv': { asOf: '2025-12-29', source: 'view_riksdagen_committee_decisions.csv', rule: 'newest-record' },
    'attendance-members.csv': { asOf: null, source: 'view_riksdagen_politician_sample.csv', rule: 'newest-record' },
  },
};

beforeEach(() => {
  resetDataDates();
});

describe('data dates', () => {
  it('gives the newest record date of a prepared file, by its site path', async () => {
    const fetchDates = vi.fn(async () => DATES);
    expect(DATA_DATES_PATH).toBe('/cia-data/summaries/data-dates.json');
    expect(await readDataDate('/cia-data/summaries/attendance.csv', fetchDates)).toBe('2025-06-18');
    expect(await readDataDate('/cia-data/summaries/committee-workload.csv', fetchDates)).toBe('2025-12-29');
  });

  it('gives no date for a file the dates file does not list, or lists without a date', async () => {
    const fetchDates = vi.fn(async () => DATES);
    expect(await readDataDate('/cia-data/summaries/unknown.csv', fetchDates)).toBeNull();
    expect(await readDataDate('/cia-data/party/view_riksdagen_party_summary.csv', fetchDates)).toBeNull();
    expect(await readDataDate('/cia-data/summaries/attendance-members.csv', fetchDates)).toBeNull();
  });

  it('gives no date, never today\'s, when the dates file fails or is not what the builder writes', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const failing = vi.fn(async () => { throw new Error('404'); });
    const first = await readDataDate('/cia-data/summaries/attendance.csv', failing);
    expect(first).toBeNull();
    expect(first).not.toBe(today);
    resetDataDates();
    expect(await readDataDate('/cia-data/summaries/attendance.csv', async () => ({ files: 'nope' }))).toBeNull();
    resetDataDates();
    expect(await readDataDate('/cia-data/summaries/attendance.csv', async () => ({
      files: { 'attendance.csv': { asOf: 'yesterday', source: 'x', rule: 'newest-record' } },
    }))).toBeNull();
  });

  it('loads the dates file once per page, however many dates are read', async () => {
    const fetchDates = vi.fn(async () => DATES);
    await Promise.all([
      readDataDate('/cia-data/summaries/attendance.csv', fetchDates),
      readDataDate('/cia-data/summaries/committee-workload.csv', fetchDates),
    ]);
    await readDataDate('/cia-data/summaries/attendance.csv', fetchDates);
    expect(fetchDates).toHaveBeenCalledTimes(1);
  });

  it('writes a date in the page language', () => {
    expect(formatDataDate('2025-06-18', 'en')).toBe('June 18, 2025');
    expect(formatDataDate('2025-06-18', 'sv')).toBe('18 juni 2025');
    expect(formatDataDate('2025-12-31', 'de')).toBe('31. Dezember 2025');
  });
});
