/**
 * @module DashboardViews/Summaries/CommitteeWorkload
 * @description The *committee workload* summary (U5 Step 17b): matters
 * received and reports delivered per committee and year, built by the
 * prebuild with U3's `committeeWorkload` over the yearly document counts and
 * the 11 MB committee-decisions export, so the view reads a few hundred rows.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { AnnualCommitteeDocuments, CommitteeDecision } from '../../shared/analytics/records.js';
import { committeeWorkload, type CommitteeWorkload } from '../../shared/analytics/workload.js';
import type { CSVRow } from '../../shared/types.js';
import { cellText } from '../shared.js';
import { numbers, type SummaryTable } from './common.js';

/** Matters received and reports delivered per committee and year. */
export function workloadSummary(
  documents: readonly AnnualCommitteeDocuments[],
  decisions: readonly CommitteeDecision[],
): SummaryTable {
  return {
    columns: ['year', 'committee', 'received', 'reported'],
    rows: committeeWorkload(documents, decisions).map((row) => [row.year, row.committee, row.received, row.reported]),
  };
}

/** Rows of `committee-workload.csv`; unreadable rows are skipped, never counted as 0. */
export function parseWorkloadSummary(rows: readonly CSVRow[]): CommitteeWorkload[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['year', 'received', 'reported']);
    const committee = cellText(row, 'committee');
    if (!counts || !committee) return [];
    const [year, received, reported] = counts as [number, number, number];
    return [{ committee, year, received, reported }];
  });
}
