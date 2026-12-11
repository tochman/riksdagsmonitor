/**
 * @module Scripts/BuildDashboardSummaries/Modules/Risk
 * @description Writes the Risk dashboard's prepared file (US-0106 U17,
 * US16.1, AC16.1.3): `risk-members.csv`, one row per member in the member
 * risk summary, serving members and substitutes alike, with the export's
 * risk score and level, the warnings of the five kinds it names and all
 * warnings. Every score the Risk dashboard shows comes from this file, never
 * from a random or made-up number.
 *
 * The exports' columns are checked first, so a renamed column fails the
 * build naming the file and the column. A record the build cannot use (an
 * empty or malformed person id, a score outside 0–100 or missing, a risk
 * level other than LOW, MEDIUM or HIGH, a member listed twice) fails it,
 * naming the person id, as the profiles and Politician modules do.
 *
 * The profile flag follows the profile index rule (U2): a person serving now
 * (`active_parliament = t` in the member export) has a profile page, which is
 * the rule `profile-index.csv` is written by. A module reads CIA exports
 * only, so it applies the rule rather than reading the other module's file;
 * substitutes have no profile page. The file is dated by the export's newest
 * warning (`latest_violation_date`, rule `newest-record`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { isPersonId } from '../../../src/browser/dashboard-views/summaries/profiles.js';
import {
  RISK_EXPORTS as EXPORTS,
  RISK_EXPORT_COLUMNS as COLUMNS,
  RISK_FILES,
  isRiskLevel,
  parseRiskMemberExportRows,
  parseRiskRows,
  riskMembersSummary,
  type RiskRecord,
} from '../../../src/browser/dashboard-views/summaries/risk.js';
import { newestDate } from '../dates.js';
import { DashboardSummaryBuildError, preparedCsv, type SummaryModule } from '../module-api.js';
import { checkedParser } from '../sources.js';

/** The file the Risk summary is written to, relative to the output directory. */
export const RISK_OUTPUTS = {
  members: RISK_FILES.members.replace(/^summaries\//, ''),
} as const;

/** The lowest and highest risk score the export gives. */
export const SCORE_RANGE = { min: 0, max: 100 } as const;

const readRisk = checkedParser(EXPORTS.risk, COLUMNS.risk, parseRiskRows);
const readMembers = checkedParser(EXPORTS.members, COLUMNS.members, parseRiskMemberExportRows);

/** Fail the build naming the member, for a record it cannot use. */
function failMember(personId: string, problem: string): never {
  throw new DashboardSummaryBuildError(`${RISK_OUTPUTS.members}: member ${personId || '(no person id)'}: ${problem}`);
}

const scoreInRange = (score: number | null): boolean => score !== null && score >= SCORE_RANGE.min && score <= SCORE_RANGE.max;

/** Check each member's person id, score and level, and that no one is listed twice. */
function checkRecords(records: readonly RiskRecord[]): RiskRecord[] {
  const seen = new Set<string>();
  for (const record of records) {
    if (!isPersonId(record.personId)) failMember(record.personId, 'not a person id (digits starting with 0)');
    if (!scoreInRange(record.score)) failMember(record.personId, `score "${record.scoreText}" is not between 0 and 100`);
    if (!isRiskLevel(record.level)) failMember(record.personId, `unknown risk level "${record.level}"`);
    if (seen.has(record.personId)) failMember(record.personId, 'listed more than once');
    seen.add(record.personId);
  }
  return [...records];
}

export const summaryModule: SummaryModule = {
  id: 'risk',
  build(context) {
    const records = checkRecords(context.read(EXPORTS.risk, readRisk));
    // The profile index rule (U2): a person serving now has a profile page.
    const withProfile = new Set(context.read(EXPORTS.members, readMembers).filter((m) => m.current).map((m) => m.personId));
    return [
      preparedCsv(RISK_OUTPUTS.members, riskMembersSummary(records, withProfile), {
        asOf: newestDate(records.map((record) => record.latestDate)), source: EXPORTS.risk, rule: 'newest-record',
      }),
    ];
  },
};
