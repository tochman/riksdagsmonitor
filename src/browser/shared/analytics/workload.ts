/**
 * @module Shared/Analytics/Workload
 * @description Committee workload: matters received and reported per committee and year
 * (ParliamentAnalytics, US5.4). Received is the committee's yearly document count; reported is the
 * number of distinct committee reports published that year (several decision rows of one report count
 * once). A committee present in either source gets a row, with 0 for the other figure.
 */
import type { AnnualCommitteeDocuments, CommitteeDecision } from './records.js';
import { groupKey } from './periods.js';

export interface CommitteeWorkload {
  committee: string;
  year: number;
  received: number;
  reported: number;
}

/** Received and reported per committee and year, sorted by year, then committee. */
export function committeeWorkload(
  documents: readonly AnnualCommitteeDocuments[],
  decisions: readonly CommitteeDecision[],
  options: { year?: number } = {},
): CommitteeWorkload[] {
  const rows = new Map<string, CommitteeWorkload>();
  const rowFor = (committee: string, year: number): CommitteeWorkload => {
    const key = groupKey(year, committee);
    let row = rows.get(key);
    if (!row) {
      row = { committee, year, received: 0, reported: 0 };
      rows.set(key, row);
    }
    return row;
  };
  const inYear = (year: number): boolean => options.year === undefined || year === options.year;

  for (const doc of documents) {
    if (inYear(doc.year)) rowFor(doc.committee, doc.year).received += doc.docCount;
  }
  const reports = new Set<string>();
  for (const decision of decisions) {
    const year = Number(decision.publicDate.slice(0, 4));
    const report = groupKey(decision.rm, decision.committeeReport);
    if (!inYear(year) || reports.has(report)) continue;
    reports.add(report);
    rowFor(decision.committee, year).reported++;
  }
  return [...rows.values()].sort((a, b) =>
    a.year !== b.year ? a.year - b.year : a.committee.localeCompare(b.committee, 'sv'));
}
