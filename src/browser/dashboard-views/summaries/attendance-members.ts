/**
 * @module DashboardViews/Summaries/AttendanceMembers
 * @description The attendance member list (U5 Step 17b): the serving members
 * with only the columns the attendance member lookup reads, from the
 * 60-column member export. The columns keep the export's names, so
 * `parsePoliticians` reads the summary as it read the export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { Politician } from '../../shared/analytics/records.js';
import type { SummaryTable } from './common.js';

/** The serving members, five columns. */
export function attendanceMembersSummary(politicians: readonly Politician[]): SummaryTable {
  return {
    columns: ['person_id', 'first_name', 'last_name', 'party', 'active'],
    rows: politicians.filter((p) => p.active).map((p) => [p.personId, p.firstName, p.lastName, p.party, 't']),
  };
}
