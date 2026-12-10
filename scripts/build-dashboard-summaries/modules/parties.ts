/**
 * @module Scripts/BuildDashboardSummaries/Modules/Parties
 * @description Writes the Parties dashboard's two prepared files (US-0106
 * U8, US7.1, AC7.1.1): each party's votes held, votes won and winning share
 * per full year, with whether it held a minister post during the year, from
 * the party performance and government roles exports; and, per party, the
 * members who voted against the party line, with the top members and
 * whether each has a profile page, from the voting anomaly export and the
 * exports the profile index is built from. The exports' columns are checked
 * first, so a renamed column fails the build naming the file and the column.
 * The performance file is dated by its newest full year; the rebels file,
 * whose export has no date column, by the day the export was last refreshed
 * in the repository (rule `export-refreshed`, open point 1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  PARTIES_EXPORTS as EXPORTS,
  PARTIES_EXPORT_COLUMNS as COLUMNS,
  PARTIES_FILES,
  parsePartyPerformanceRows,
  parseProfiledRows,
  parseRebelRows,
  partiesPerformanceSummary,
  partiesRebelsSummary,
  profiledIds,
} from '../../../src/browser/dashboard-views/summaries/parties.js';
import { parseGovernmentRoles } from '../../../src/browser/shared/analytics/records.js';
import { newestFullYear } from '../dates.js';
import { preparedCsv, type SummaryModule } from '../module-api.js';
import { checkedParser } from '../sources.js';

/** The file each Parties summary is written to, relative to the output directory. */
export const PARTIES_OUTPUTS = {
  performance: PARTIES_FILES.performance.replace(/^summaries\//, ''),
  rebels: PARTIES_FILES.rebels.replace(/^summaries\//, ''),
} as const;

const readPerformance = checkedParser(EXPORTS.performance, COLUMNS.performance, parsePartyPerformanceRows);
const readRebels = checkedParser(EXPORTS.rebels, COLUMNS.rebels, parseRebelRows);
const readRoles = checkedParser(EXPORTS.roles, COLUMNS.roles, parseGovernmentRoles);
const readMinisters = checkedParser(EXPORTS.roles, COLUMNS.roles, parseProfiledRows('active'));
const readMembers = checkedParser(EXPORTS.members, COLUMNS.members, parseProfiledRows('active_parliament'));

export const summaryModule: SummaryModule = {
  id: 'parties',
  build(context) {
    const years = context.read(EXPORTS.performance, readPerformance);
    const roles = context.read(EXPORTS.roles, readRoles);
    const profiled = profiledIds([...context.read(EXPORTS.members, readMembers), ...context.read(EXPORTS.roles, readMinisters)]);
    const performance = partiesPerformanceSummary(years, roles, context.now.getUTCFullYear() - 1);
    return [
      preparedCsv(PARTIES_OUTPUTS.performance, performance, {
        asOf: newestFullYear(performance.rows.map((row) => Number(row[0])), context.now),
        source: EXPORTS.performance,
        rule: 'newest-full-year',
      }),
      preparedCsv(PARTIES_OUTPUTS.rebels, partiesRebelsSummary(context.read(EXPORTS.rebels, readRebels), profiled), {
        asOf: context.refreshed?.(EXPORTS.rebels) ?? null,
        source: EXPORTS.rebels,
        rule: 'export-refreshed',
      }),
    ];
  },
};
