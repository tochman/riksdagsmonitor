/**
 * @module DashboardViews/CloseVotes
 * @description "Closest votes" (Dashboards, U5, US5.2): the session's votes
 * with the smallest margin between yes and no in the chamber, smallest first,
 * each with yes, no and the margin (AC5.2.1). The margins come from U3's
 * `closestVotes`, which the prebuild runs over the ballot export into
 * `cia-data/summaries/close-votes.csv` (Step 17a): each session's closest
 * votes with its vote and narrow-vote counts. Each vote links to the article
 * that reports it when one exists, otherwise to the vote's details on
 * data.riksdagen.se (AC5.2.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { RIKSDAGEN_URLS } from '../shared/analytics/search.js';
import { periodLabel, sessionOf, sessionOptions } from '../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { SOURCES, show, viewKey } from './shared.js';
import {
  CLOSE_VOTES_LIMIT,
  NARROW_MARGIN,
  SUMMARY_SOURCES,
  parseCloseVotesSummary,
  type CloseVoteSummaryRow,
} from './summaries.js';

const ID = 'close-votes';

interface CloseVotesData {
  readonly rows: readonly CloseVoteSummaryRow[];
}

/** Settings for {@link createCloseVotesView}. */
export interface CloseVotesOptions {
  /** Article address per vote id (`ballotId:concern`), for votes an article reports. */
  readonly articleUrls?: ReadonlyMap<string, string>;
  /** How many votes the chart and the table list; at most the {@link CLOSE_VOTES_LIMIT} the summary keeps. */
  readonly limit?: number;
}

function votesIn(data: CloseVotesData, periodId: string): CloseVoteSummaryRow[] {
  const session = sessionOf(periodId);
  return data.rows.filter((row) => row.session === session).sort((a, b) => a.rank - b.rank);
}

function buildWith(options: Required<CloseVotesOptions>) {
  return (data: CloseVotesData, periodId: string, context: ViewContext): ViewResult | EmptyResult => {
    const votes = votesIn(data, periodId);
    if (votes.length === 0) return { empty: true };
    const { text } = context;
    const shown = votes.slice(0, options.limit);
    const closest = shown[0]!;
    const { sessionVotes, sessionNarrow } = closest;
    const matter = (vote: CloseVoteSummaryRow): string => vote.title || vote.committeeReport;
    const link = (vote: CloseVoteSummaryRow): string => options.articleUrls.get(vote.voteId) ?? RIKSDAGEN_URLS.vote(vote.ballotId);
    return {
      finding: text(viewKey(ID, 'finding'), {
        period: periodLabel(periodId, text),
        matter: matter(closest),
        margin: show(context, closest.margin, 'count'),
      }),
      figures: [
        { key: 'closest', label: text('dashboardFramework.figure.smallestMargin'), value: closest.margin, unit: 'count' },
        { key: 'votes', label: text('dashboardFramework.figure.votes'), value: sessionVotes, unit: 'count' },
        { key: 'narrow', label: text(viewKey(ID, 'narrow'), { margin: NARROW_MARGIN }), value: sessionNarrow, unit: 'count' },
      ],
      chart: {
        type: 'bar',
        horizontal: true,
        labels: shown.map((v) => v.committeeReport || v.ballotId),
        series: [{ label: text('dashboardFramework.labels.margin'), data: shown.map((v) => v.margin) }],
        unit: 'count',
        labelHeading: text('dashboardFramework.labels.matter'),
      },
      table: {
        caption: text(viewKey(ID, 'title')),
        columns: ['matter', 'date', 'yes', 'no', 'margin'].map((name) => text(`dashboardFramework.labels.${name}`)),
        rows: shown.map((v) => [{ text: matter(v), href: link(v) }, v.voteDate, v.yes, v.no, v.margin]),
        unit: 'count',
      },
      explainer: text(viewKey(ID, 'explainer'), { votes: sessionVotes }),
    };
  };
}

/** A "Closest votes" view, with optional article links. */
export function createCloseVotesView(options: CloseVotesOptions = {}): DashboardView<CloseVotesData> {
  const settings: Required<CloseVotesOptions> = {
    articleUrls: options.articleUrls ?? new Map(),
    limit: Math.min(options.limit ?? CLOSE_VOTES_LIMIT, CLOSE_VOTES_LIMIT),
  };
  return {
    id: ID,
    sources: { summary: SUMMARY_SOURCES.closeVotes },
    fullSource: SOURCES.ballots,
    prepare: (tables) => ({ rows: parseCloseVotesSummary(tables.summary ?? []) }),
    periods: (data, { text }) => sessionOptions(data.rows.map((row) => row.session), text),
    build: buildWith(settings),
  };
}

/** The "Closest votes" view. No article lists the votes it reports yet, so every vote links to data.riksdagen.se. */
export const closeVotesView = createCloseVotesView();
