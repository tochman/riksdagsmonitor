/**
 * @module Scripts/BuildDashboardSummaries/Modules/Coalitions
 * @description Writes the Coalitions dashboard's three prepared files
 * (US-0106 U9, US8.1, AC8.1.1): every real pair of parties with its shared
 * and agreed votes and the share from those counts, from the pairs export;
 * each pair's votes and splits in the newest session with full vote-by-vote
 * records, with its newest split anywhere in the records, from the per-vote
 * ballot export; and, per session, how often the government parties and the
 * opposition parties voted the same way among themselves, from the ballot
 * export and the government roles. The exports' columns are checked first,
 * so a renamed column fails the build naming the file and the column. The
 * pairs file, whose export adds up all years and has no date column, is
 * dated by the day the export was last refreshed in the repository (rule
 * `export-refreshed`, open point 5); the splits file by the chosen session's
 * newest vote and the blocs file by the newest vote of the sessions it holds
 * (rule `newest-record`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  COALITIONS_EXPORTS as EXPORTS,
  COALITIONS_EXPORT_COLUMNS as COLUMNS,
  COALITIONS_FILES,
  analyseCoalitions,
  coalitionsPairsSummary,
  parsePairRows,
} from '../../../src/browser/dashboard-views/summaries/coalitions.js';
import { parseBallotPartyRows, parseGovernmentRoles } from '../../../src/browser/shared/analytics/records.js';
import { preparedCsv, type DataDate, type SummaryModule } from '../module-api.js';
import { checkedParser } from '../sources.js';

/** The file each Coalitions summary is written to, relative to the output directory. */
export const COALITIONS_OUTPUTS = {
  pairs: COALITIONS_FILES.pairs.replace(/^summaries\//, ''),
  splits: COALITIONS_FILES.splits.replace(/^summaries\//, ''),
  blocs: COALITIONS_FILES.blocs.replace(/^summaries\//, ''),
} as const;

const readPairs = checkedParser(EXPORTS.pairs, COLUMNS.pairs, parsePairRows);
const readBallots = checkedParser(EXPORTS.ballots, COLUMNS.ballots, parseBallotPartyRows);
const readRoles = checkedParser(EXPORTS.roles, COLUMNS.roles, parseGovernmentRoles);

export const summaryModule: SummaryModule = {
  id: 'coalitions',
  build(context) {
    const pairs = coalitionsPairsSummary(context.read(EXPORTS.pairs, readPairs));
    const analysis = analyseCoalitions(context.read(EXPORTS.ballots, readBallots), context.read(EXPORTS.roles, readRoles));
    const voteDate = (asOf: string | null): DataDate => ({ asOf, source: EXPORTS.ballots, rule: 'newest-record' });
    return [
      preparedCsv(COALITIONS_OUTPUTS.pairs, pairs, {
        asOf: context.refreshed?.(EXPORTS.pairs) ?? null,
        source: EXPORTS.pairs,
        rule: 'export-refreshed',
      }),
      preparedCsv(COALITIONS_OUTPUTS.splits, analysis.splits, voteDate(analysis.chosen?.newestVote ?? null)),
      preparedCsv(COALITIONS_OUTPUTS.blocs, analysis.blocs, voteDate(analysis.blocsNewestVote)),
    ];
  },
};
