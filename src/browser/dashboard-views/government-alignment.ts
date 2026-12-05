/**
 * @module DashboardViews/GovernmentAlignment
 * @description "Votes with the government" (Dashboards, U5, US5.1): each
 * party's share of votes cast with the government, for the current session
 * and for the whole term (AC5.1.1). The shares come from U3's
 * `governmentAlignment` over the ballot export, with the government parties
 * taken from the minister roles. The prebuild computes them into
 * `cia-data/summaries/government-alignment.csv` (Step 17a), which this view
 * loads instead of the 14 MB export; their correctness is tested against
 * U3's fixture (AC5.1.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { periodLabel, previousPeriodId, sessionOf, sessionOptions, termOf, termOptions } from '../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { SOURCES, rankDescending, show, toPercent, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseAlignmentSummary, type AlignmentSummaryRow } from './summaries.js';

const ID = 'government-alignment';

interface AlignmentData {
  readonly rows: readonly AlignmentSummaryRow[];
}

interface PeriodShares {
  readonly shares: readonly { party: string; withGovernment: number; counted: number; share: number }[];
  readonly ballotsCounted: number;
}

function kindAndValue(periodId: string): { kind: 'session' | 'term'; value: string } | null {
  const session = sessionOf(periodId);
  if (session !== null) return { kind: 'session', value: session };
  const term = termOf(periodId);
  return term === null ? null : { kind: 'term', value: term };
}

function sharesFor(data: AlignmentData, periodId: string | null): PeriodShares | null {
  const period = periodId === null ? null : kindAndValue(periodId);
  if (!period) return null;
  const rows = data.rows.filter((row) => row.kind === period.kind && row.period === period.value);
  return {
    shares: rows.map((row) => ({
      party: row.party,
      withGovernment: row.withGovernment,
      counted: row.counted,
      share: row.counted > 0 ? row.withGovernment / row.counted : 0,
    })),
    ballotsCounted: rows[0]?.ballotsCounted ?? 0,
  };
}

function build(data: AlignmentData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const result = sharesFor(data, periodId);
  if (!result || result.shares.length === 0) return { empty: true };
  const { text } = context;
  const ranked = rankDescending(result.shares, (s) => s.share, (s) => s.party);
  const earlier = new Map((sharesFor(data, previousPeriodId(periodId))?.shares ?? []).map((s) => [s.party, toPercent(s.share)]));
  const highest = ranked[0]!;
  const lowest = ranked.at(-1)!;
  const shareLabel = text('dashboardFramework.labels.shareWithGovernment');
  return {
    finding: text(viewKey(ID, 'finding'), {
      party: highest.party,
      share: show(context, toPercent(highest.share), 'percent'),
      period: periodLabel(periodId, text),
    }),
    figures: [
      { key: 'highest', label: text('dashboardFramework.figure.highest', { name: highest.party }),
        value: toPercent(highest.share), unit: 'percent', previous: earlier.get(highest.party) ?? null },
      { key: 'lowest', label: text('dashboardFramework.figure.lowest', { name: lowest.party }),
        value: toPercent(lowest.share), unit: 'percent', previous: earlier.get(lowest.party) ?? null },
      { key: 'votes', label: text('dashboardFramework.figure.votesCounted'), value: result.ballotsCounted, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      labels: ranked.map((s) => s.party),
      series: [{ label: shareLabel, data: ranked.map((s) => toPercent(s.share)) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    table: {
      caption: text(viewKey(ID, 'title')),
      columns: [
        text('dashboardFramework.labels.party'),
        shareLabel,
        text('dashboardFramework.labels.votesWithGovernment'),
        text('dashboardFramework.labels.votesCounted'),
      ],
      rows: ranked.map((s) => [s.party, toPercent(s.share), s.withGovernment, s.counted]),
      columnUnits: [null, 'percent', 'count', 'count'],
    },
    explainer: text(viewKey(ID, 'explainer'), { votes: result.ballotsCounted }),
  };
}

/** The "Votes with the government" view. */
export const governmentAlignmentView: DashboardView<AlignmentData> = {
  id: ID,
  sources: { summary: SUMMARY_SOURCES.governmentAlignment },
  fullSource: SOURCES.ballots,
  prepare: (tables) => ({ rows: parseAlignmentSummary(tables.summary ?? []) }),
  // The session and the term of the newest vote, as the summary marks them.
  periods: (data, { text }) => {
    const latest = data.rows.filter((row) => row.latest);
    return [
      ...sessionOptions(latest.filter((row) => row.kind === 'session').map((row) => row.period), text),
      ...termOptions(latest.filter((row) => row.kind === 'term').map((row) => row.period), text),
    ];
  },
  defaultPeriod: (options) => options.find((o) => sessionOf(o.id) !== null)?.id,
  build,
};
