/**
 * @module Scripts/BuildDashboardSummaries/Modules/GovernmentAlignment
 * @description Writes the Government alignment dashboard's two files
 * (US-0106 U6, US5.1, AC5.1.1, AC5.1.2) from the per-vote ballot export and
 * the minister roles: `government-alignment.csv`, each party's votes with
 * the government in the newest session with full vote-by-vote records, and
 * `government-alignment-terms.csv`, every term's counts for the "More charts"
 * view. Both exports' columns are checked first, so a renamed column fails
 * the build naming the file and the column. The session file is dated by the
 * chosen session's newest vote, the terms file by the newest vote of the
 * full-record terms it shows (without any, the chosen session's date); both
 * rule `newest-record`, never the newest vote in the export, whose later
 * sessions are too thin to count. Earlier (U5) it wrote every session and
 * term in one file, dated by the newest vote.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ALIGNMENT_BALLOT_COLUMNS,
  ALIGNMENT_ROLE_COLUMNS,
  alignmentSummary,
  alignmentTermsSummary,
  analyseAlignment,
} from '../../../src/browser/dashboard-views/summaries.js';
import { parseBallotPartyRows, parseGovernmentRoles } from '../../../src/browser/shared/analytics/records.js';
import { newestDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type DataDate, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, checkedParser } from '../sources.js';

const readBallots = checkedParser(SOURCES.ballots, ALIGNMENT_BALLOT_COLUMNS, parseBallotPartyRows);
const readRoles = checkedParser(SOURCES.roles, ALIGNMENT_ROLE_COLUMNS, parseGovernmentRoles);

export const summaryModule: SummaryModule = {
  id: 'government-alignment',
  build(context) {
    const analysis = analyseAlignment(context.read(SOURCES.ballots, readBallots), context.read(SOURCES.roles, readRoles));
    const chosenDate = analysis.chosen?.newestVote ?? null;
    // The "More charts" view shows the terms with full records; without any, the chosen session's date.
    const shownDate = newestDate(analysis.terms.filter((t) => t.fullRecords).map((t) => t.newestVote)) ?? chosenDate;
    const date = (asOf: string | null): DataDate => ({ asOf, source: SOURCES.ballots, rule: 'newest-record' });
    return [
      preparedCsv(SUMMARY_OUTPUTS.governmentAlignment, alignmentSummary(analysis), date(chosenDate)),
      preparedCsv(SUMMARY_OUTPUTS.governmentAlignmentTerms, alignmentTermsSummary(analysis), date(shownDate)),
    ];
  },
};
