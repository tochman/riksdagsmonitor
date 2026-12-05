/**
 * @module DashboardViews/GovernmentAlignment
 * @description "Votes with the government" (Dashboards, U5, US5.1): each
 * party's share of votes cast with the government, for the current session
 * and for the whole term (AC5.1.1). The shares come from U3's
 * `governmentAlignment` over the ballot export, with the government parties
 * taken from the minister roles; their correctness is tested against U3's
 * fixture (AC5.1.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { governmentAlignment } from '../shared/analytics/alignment.js';
import { periodOfVote, termFor, type PeriodKind } from '../shared/analytics/periods.js';
import { parseBallotPartyRows, parseGovernmentRoles, type BallotPartyRecord, type GovernmentRole } from '../shared/analytics/records.js';
import { periodLabel, previousPeriodId, sessionOf, sessionOptions, termOf, termOptions } from '../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { SOURCES, rankDescending, show, toPercent, viewKey } from './shared.js';

const ID = 'government-alignment';

interface AlignmentData {
  readonly rows: readonly BallotPartyRecord[];
  readonly roles: readonly GovernmentRole[];
}

function kindAndValue(periodId: string): { kind: PeriodKind; value: string } | null {
  const session = sessionOf(periodId);
  if (session !== null) return { kind: 'session', value: session };
  const term = termOf(periodId);
  return term === null ? null : { kind: 'term', value: term };
}

function sharesFor(data: AlignmentData, periodId: string | null) {
  const period = periodId === null ? null : kindAndValue(periodId);
  if (!period) return null;
  const rows = data.rows.filter((row) => periodOfVote(row, period.kind) === period.value);
  return governmentAlignment(rows, data.roles, period.kind);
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
  sources: { ballots: SOURCES.ballots, roles: SOURCES.governmentRoles },
  prepare: (tables) => ({
    rows: parseBallotPartyRows(tables.ballots ?? []).records,
    roles: parseGovernmentRoles(tables.roles ?? []).records,
  }),
  periods: (data, { text }) => {
    if (data.rows.length === 0) return [];
    const newest = data.rows.reduce((a, b) => (b.voteDate > a.voteDate ? b : a));
    const term = termFor(newest.voteDate);
    return [
      ...sessionOptions([periodOfVote(newest, 'session')], text),
      ...termOptions(term ? [term.id] : [], text),
    ];
  },
  defaultPeriod: (options) => options.find((o) => sessionOf(o.id) !== null)?.id,
  build,
};
