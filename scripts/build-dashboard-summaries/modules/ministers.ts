/**
 * @module Scripts/BuildDashboardSummaries/Modules/Ministers
 * @description Writes the Ministers dashboard's three prepared files
 * (US-0106 U11, US10.1, US10.2, AC10.1.1): the government bills each
 * ministry sent in each full year of the ministry export, with its share;
 * every post a minister held in those years and every current post, with
 * the bills each minister has put to the Riksdag as a minister; and each
 * ministry's bills per year since 2015 from the annual documents export. The
 * exports' columns are checked first, so a renamed column fails the build
 * naming the file and the column. A minister record the build cannot use
 * (an empty or malformed person id, a missing name, an unknown party or an
 * unknown ministry) fails it, naming the person id (AC10.2.4); so does a
 * ministry name the module does not know, so no bills are dropped silently.
 *
 * The bills and history files are dated by the end of the newest full year
 * (rule `newest-full-year`), the full years judged by the export's own
 * document dates; the people file by the day the export's days in office run
 * to (rule `days-served`, open point 7).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  HISTORY_FIRST_YEAR,
  MINISTERS_EXPORTS as EXPORTS,
  MINISTERS_EXPORT_COLUMNS as COLUMNS,
  MINISTERS_FILES,
  fullYears,
  heldInYears,
  ministersBillsSummary,
  ministersHistorySummary,
  ministersPeopleSummary,
  ministryOf,
  parseMinisterRoleRows,
  parseMinistryBillRows,
  parseMinistryHistoryRows,
  parseMinistrySpanRows,
  type MinisterRole,
  type MinistryBills,
} from '../../../src/browser/dashboard-views/summaries/ministers.js';
import { PARTY_CODES, isPersonId } from '../../../src/browser/dashboard-views/summaries/profiles.js';
import { daysServedDate } from '../dates.js';
import { DashboardSummaryBuildError, preparedCsv, type SummaryModule } from '../module-api.js';
import { checkedParser } from '../sources.js';

/** The file each Ministers summary is written to, relative to the output directory. */
export const MINISTERS_OUTPUTS = {
  bills: MINISTERS_FILES.bills.replace(/^summaries\//, ''),
  people: MINISTERS_FILES.people.replace(/^summaries\//, ''),
  history: MINISTERS_FILES.history.replace(/^summaries\//, ''),
} as const;

const readBills = checkedParser(EXPORTS.bills, COLUMNS.bills, parseMinistryBillRows);
const readSpans = checkedParser(EXPORTS.spans, COLUMNS.spans, parseMinistrySpanRows);
const readRoles = checkedParser(EXPORTS.roles, COLUMNS.roles, parseMinisterRoleRows);
const readHistory = checkedParser(EXPORTS.history, COLUMNS.history, parseMinistryHistoryRows);

/** Fail the build naming the minister, for a record it cannot use (AC10.2.4). */
function failMinister(personId: string, problem: string): never {
  throw new DashboardSummaryBuildError(`${MINISTERS_OUTPUTS.people}: minister ${personId || '(no person id)'}: ${problem}`);
}

/** Check each kept post's person id, name, party and ministry. */
function checkPosts(posts: readonly MinisterRole[]): MinisterRole[] {
  for (const post of posts) {
    if (!isPersonId(post.personId)) failMinister(post.personId, 'not a person id (digits starting with 0)');
    if (post.firstName === '' || post.lastName === '') failMinister(post.personId, 'missing name');
    if (!PARTY_CODES.includes(post.party)) failMinister(post.personId, `unknown party "${post.party}"`);
    if (!ministryOf(post.ministry)) failMinister(post.personId, `unknown ministry "${post.ministry}"`);
  }
  return [...posts];
}

/** Check that every ministry in `counts` is known; an unknown one fails the build, naming the export. */
function checkMinistries(file: string, counts: readonly MinistryBills[]): readonly MinistryBills[] {
  const unknown = counts.find((count) => !ministryOf(count.ministry));
  if (unknown) throw new DashboardSummaryBuildError(`${file}: unknown ministry "${unknown.ministry}" (${unknown.year})`);
  return counts;
}

export const summaryModule: SummaryModule = {
  id: 'ministers',
  build(context) {
    const years = fullYears(context.read(EXPORTS.spans, readSpans));
    const lastFull = years.at(-1);
    if (lastFull === undefined) throw new DashboardSummaryBuildError(`${EXPORTS.spans}: no full year (January to December) in the export`);
    const firstFull = years[0]!;
    const bills = checkMinistries(EXPORTS.bills, context.read(EXPORTS.bills, readBills).filter((b) => years.includes(b.year)));
    const roles = context.read(EXPORTS.roles, readRoles);
    const posts = checkPosts(roles.filter((role) => heldInYears(role, firstFull, lastFull)));
    const withProfile = new Set(posts.filter((post) => post.active).map((post) => post.personId));
    const history = checkMinistries(EXPORTS.history, context.read(EXPORTS.history, readHistory)
      .filter((count) => count.year >= HISTORY_FIRST_YEAR && count.year <= lastFull));
    const yearEnd = `${lastFull}-12-31`;
    return [
      preparedCsv(MINISTERS_OUTPUTS.bills, ministersBillsSummary(bills, years), { asOf: yearEnd, source: EXPORTS.bills, rule: 'newest-full-year' }),
      preparedCsv(MINISTERS_OUTPUTS.people, ministersPeopleSummary(posts, withProfile), {
        asOf: daysServedDate(posts), source: EXPORTS.roles, rule: 'days-served',
      }),
      preparedCsv(MINISTERS_OUTPUTS.history, ministersHistorySummary(history, HISTORY_FIRST_YEAR, lastFull), {
        asOf: yearEnd, source: EXPORTS.history, rule: 'newest-full-year',
      }),
    ];
  },
};
