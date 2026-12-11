/**
 * @module Scripts/BuildDashboardSummaries/Modules/Politician
 * @description Writes the Politician dashboard's prepared file (US-0106 U12,
 * US11.1, US11.2, AC11.1.1, AC11.2.2, AC11.2.6): `politician-members.csv`,
 * one row per serving member of the Riksdag (`active_parliament = t`), with
 * the documents from the member export and the votes, absence and rate of
 * votes against the party line from the member risk summary. The exports'
 * columns are checked first, so a renamed column fails the build naming the
 * file and the column. A serving member's record the build cannot use (an
 * empty or malformed person id, a missing name, an unknown party code, a
 * member listed twice) fails it, naming the person id (AC11.2.6), as the
 * profiles module does; former members' rows are never checked.
 *
 * Every serving member has a profile page (the profile index rule, U2), so
 * every row's profile flag is set. The file is dated by the risk summary's
 * newest record (rule `newest-record`), as the member profiles' free figure
 * is (open point 1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { PARTY_CODES, isPersonId } from '../../../src/browser/dashboard-views/summaries/profiles.js';
import {
  POLITICIAN_EXPORTS as EXPORTS,
  POLITICIAN_EXPORT_COLUMNS as COLUMNS,
  POLITICIAN_FILES,
  parsePoliticianMemberRows,
  parsePoliticianRiskRows,
  politicianMembersSummary,
  type PoliticianMemberRecord,
  type PoliticianRiskRecord,
} from '../../../src/browser/dashboard-views/summaries/politician.js';
import { newestDate } from '../dates.js';
import { DashboardSummaryBuildError, preparedCsv, type SummaryModule } from '../module-api.js';
import { checkedParser } from '../sources.js';

/** The file the Politician summary is written to, relative to the output directory. */
export const POLITICIAN_OUTPUTS = {
  members: POLITICIAN_FILES.members.replace(/^summaries\//, ''),
} as const;

const readMembers = checkedParser(EXPORTS.members, COLUMNS.members, parsePoliticianMemberRows);
const readRisk = checkedParser(EXPORTS.risk, COLUMNS.risk, parsePoliticianRiskRows);

/** Fail the build naming the member, for a record it cannot use (AC11.2.6). */
function failMember(personId: string, problem: string): never {
  throw new DashboardSummaryBuildError(`${POLITICIAN_OUTPUTS.members}: member ${personId || '(no person id)'}: ${problem}`);
}

/** Check each serving member's person id, name and party, and that no one is listed twice. */
function checkMembers(members: readonly PoliticianMemberRecord[]): PoliticianMemberRecord[] {
  const seen = new Set<string>();
  for (const member of members) {
    if (!isPersonId(member.personId)) failMember(member.personId, 'not a person id (digits starting with 0)');
    if (member.firstName === '' || member.lastName === '') failMember(member.personId, 'missing name');
    if (!PARTY_CODES.includes(member.party)) failMember(member.personId, `unknown party "${member.party}"`);
    if (seen.has(member.personId)) failMember(member.personId, 'listed more than once');
    seen.add(member.personId);
  }
  return [...members];
}

/** The risk summary by person id; the first row of a person listed twice is kept. */
function riskByPerson(risk: readonly PoliticianRiskRecord[]): Map<string, PoliticianRiskRecord> {
  const byPerson = new Map<string, PoliticianRiskRecord>();
  for (const record of risk) if (!byPerson.has(record.personId)) byPerson.set(record.personId, record);
  return byPerson;
}

export const summaryModule: SummaryModule = {
  id: 'politician',
  build(context) {
    const members = checkMembers(context.read(EXPORTS.members, readMembers).filter((member) => member.serving));
    const risk = context.read(EXPORTS.risk, readRisk);
    // The profile index rule (U2): every serving member has a profile page.
    const withProfile = new Set(members.map((member) => member.personId));
    return [
      preparedCsv(POLITICIAN_OUTPUTS.members, politicianMembersSummary(members, riskByPerson(risk), withProfile), {
        asOf: newestDate(risk.map((record) => record.latestDate)), source: EXPORTS.risk, rule: 'newest-record',
      }),
    ];
  },
};
