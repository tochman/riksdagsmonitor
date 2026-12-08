/**
 * @module DashboardViews/Summaries/GovernmentAlignment
 * @description The *votes with the government* summary (U5 Step 17a): every
 * party's votes with the government per session and per term, built by the
 * prebuild with U3's `governmentAlignment` and read back by the view.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { governmentAlignment } from '../../shared/analytics/alignment.js';
import { periodOfVote } from '../../shared/analytics/periods.js';
import type { BallotPartyRecord, GovernmentRole } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellText } from '../shared.js';
import { numbers, periodsOf, rowsIn, type SummaryTable } from './common.js';

/** One party's alignment with the government in one session or term. */
export interface AlignmentSummaryRow {
  readonly kind: 'session' | 'term';
  readonly period: string;
  /** The period holds the newest vote in the export. */
  readonly latest: boolean;
  readonly party: string;
  readonly withGovernment: number;
  readonly counted: number;
  readonly ballotsCounted: number;
}

/**
 * Every party's votes with the government per session and per term, so the
 * view can show a period and the one before it. `latest` marks the session and
 * term of the newest vote, the periods the view offers.
 */
export function alignmentSummary(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[]): SummaryTable {
  const newest = rows.reduce<BallotPartyRecord | null>((a, b) => (a === null || b.voteDate > a.voteDate ? b : a), null);
  const out: (string | number)[][] = [];
  for (const kind of ['session', 'term'] as const) {
    const latest = newest ? periodOfVote(newest, kind) : '';
    for (const period of periodsOf(rows, kind)) {
      const result = governmentAlignment(rowsIn(rows, kind, period), roles, kind);
      for (const share of result.shares) {
        out.push([kind, period, period === latest ? 1 : 0, share.party, share.withGovernment, share.counted, result.ballotsCounted]);
      }
    }
  }
  return { columns: ['period_kind', 'period', 'latest', 'party', 'with_government', 'counted', 'ballots_counted'], rows: out };
}

/** Rows of `government-alignment.csv`; unreadable rows are skipped, never counted as 0. */
export function parseAlignmentSummary(rows: readonly CSVRow[]): AlignmentSummaryRow[] {
  return rows.flatMap((row) => {
    const kind = cellText(row, 'period_kind');
    const counts = numbers(row, ['latest', 'with_government', 'counted', 'ballots_counted']);
    const period = cellText(row, 'period');
    const party = cellText(row, 'party');
    if ((kind !== 'session' && kind !== 'term') || !counts || !period || !party) return [];
    const [latest, withGovernment, counted, ballotsCounted] = counts as [number, number, number, number];
    return [{ kind, period, latest: latest === 1, party, withGovernment, counted, ballotsCounted }];
  });
}
