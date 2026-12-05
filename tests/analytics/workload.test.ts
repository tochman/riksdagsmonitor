/**
 * @module Tests/Analytics/Workload
 * @description Committee workload: matters received and reported per committee and year
 * (U3, US5.4, AC5.4.1).
 *
 * Received comes from `annual-committee-documents.csv` (FIU 2024 is 120 + 5); reported counts distinct
 * committee reports in `committee-decisions.csv` by the year of `public_date` (FiU23 has two rows).
 */
import { describe, expect, it } from 'vitest';

import { committeeWorkload } from '../../src/browser/shared/analytics/workload.js';
import type { CommitteeWorkload } from '../../src/browser/shared/analytics/workload.js';
import { parseAnnualCommitteeDocuments, parseCommitteeDecisions } from '../../src/browser/shared/analytics/records.js';
import { loadFixture } from './fixture-loader.js';

const documents = parseAnnualCommitteeDocuments(loadFixture('annual-committee-documents.csv')).records;
const decisions = parseCommitteeDecisions(loadFixture('committee-decisions.csv')).records;

describe('committeeWorkload', () => {
  it('gives received and reported per committee and year', () => {
    const expected: CommitteeWorkload[] = [
      { committee: 'UBU', year: 2011, received: 0, reported: 1 },
      { committee: 'FIU', year: 2024, received: 125, reported: 1 },
      { committee: 'SOU', year: 2024, received: 80, reported: 0 },
      { committee: 'FIU', year: 2025, received: 100, reported: 1 },
      { committee: 'SOU', year: 2025, received: 0, reported: 1 },
      { committee: 'TU', year: 2025, received: 30, reported: 0 },
    ];
    expect(committeeWorkload(documents, decisions)).toEqual(expected);
  });

  it('shows 0 reported for a committee with no reports in the year', () => {
    const rows = committeeWorkload(documents, decisions, { year: 2025 });
    expect(rows.find(r => r.committee === 'TU')).toEqual({ committee: 'TU', year: 2025, received: 30, reported: 0 });
    expect(rows.map(r => r.committee)).toEqual(['FIU', 'SOU', 'TU']);
  });

  it('counts the several decision rows of one report once', () => {
    const fiu2025 = committeeWorkload([], decisions, { year: 2025 }).find(r => r.committee === 'FIU');
    expect(fiu2025?.reported).toBe(1);
  });

  it('returns no rows for no input or a year without data', () => {
    expect(committeeWorkload([], [])).toEqual([]);
    expect(committeeWorkload(documents, decisions, { year: 1999 })).toEqual([]);
  });
});
