/**
 * @module DashboardViews/CloseVotes
 * @description The free Close votes dashboard's main view (US-0106 U5,
 * US4.1, AC4.1.1–AC4.1.4), as its refined board draws it: one bar per vote
 * for the closest votes of session 2013/14, the newest session with full
 * vote-by-vote records, smallest margin first and equal margins newest first
 * (a stated, stable order, AC4.1.3). Each bar is labelled
 * "{title} ({report}), {date}", with the margin beside it and "yes N, no N"
 * as its detail (the chart's `details`). The finding is computed: it counts
 * the votes decided by a single vote, "In 2013/14, two votes were decided by
 * a single vote", or names the closest margin when there is none.
 *
 * It reads the prepared `close-votes.csv`, which holds only the chosen
 * session's closest votes; the session is chosen by rule at build time, and
 * a vote where fewer than half the seats voted yes or no is left out there
 * (settled at plan approval: FiU18, 21–18, which the chart note names). The
 * file holds one session, so there is no period to pick. A free board: no key
 * figures, summary, comparison or drill-down (FR3.1). The vote titles are the
 * source's own, in Swedish in every language. Every table row links to the
 * article that reports the vote, when there is one, otherwise to the vote on
 * data.riksdagen.se. The session-by-session chart is its own "More charts"
 * view (`close-votes-sessions.ts`). Earlier (U5) this view showed 15 votes of
 * any session, with a session picker and three key figures.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { RIKSDAGEN_URLS } from '../shared/analytics/search.js';
import { sessionOf, sessionOptions } from '../dashboard-framework/periods.js';
import type {
  DashboardView,
  EmptyResult,
  LoadedTables,
  PeriodOption,
  Translate,
  ViewContext,
  ViewResult,
} from '../dashboard-framework/types.js';
import { SOURCES, show, viewKey } from './shared.js';
import {
  SUMMARY_SOURCES,
  parseCloseVotesSessions,
  parseCloseVotesSummary,
  type CloseVoteSummaryRow,
  type SessionVotes,
} from './summaries.js';

const ID = 'close-votes';
const key = (name: string): string => viewKey(ID, name);

/** Counts written as words in the finding ("two votes"); higher counts are written in digits. */
const COUNT_WORDS = 10;

/** What the view reads: the chosen session's closest votes, in rank order. */
export interface CloseVotesData {
  /** The session the file holds; `null` without data. */
  readonly session: string | null;
  readonly votes: readonly CloseVoteSummaryRow[];
  /** The chosen session's counts from the sessions file, for the left-out note; `null` when missing. */
  readonly counts: SessionVotes | null;
}

/** Settings for {@link createCloseVotesView}. */
export interface CloseVotesOptions {
  /** Article address per vote id (`ballotId:concern`), for votes an article reports. */
  readonly articleUrls?: ReadonlyMap<string, string>;
}

function prepare(tables: LoadedTables): CloseVotesData {
  const votes = parseCloseVotesSummary(tables.votes ?? []).sort((a, b) => a.rank - b.rank);
  const session = votes[0]?.session ?? null;
  const counts = parseCloseVotesSessions(tables.sessions ?? []).find((s) => s.session === session) ?? null;
  return { session, votes: votes.filter((v) => v.session === session), counts };
}

/** The left-out sentence for the chart note, from the session's counts; empty when none is left out. */
function leftOutNote(counts: SessionVotes | null, context: ViewContext): string {
  const closest = counts?.leftOutClosest;
  if (!counts || counts.leftOut === 0 || !closest) return '';
  return context.text(key('leftOut'), {
    count: show(context, counts.leftOut, 'count'),
    report: closest.report,
    yes: show(context, closest.yes, 'count'),
    no: show(context, closest.no, 'count'),
    abstain: show(context, closest.abstain, 'count'),
  });
}

function periods(data: CloseVotesData, { text }: ViewContext): PeriodOption[] {
  return data.session === null ? [] : sessionOptions([data.session], text);
}

/** A vote as the table names it: "{title} ({report})", or the report alone without a title. */
function matter(vote: CloseVoteSummaryRow, text: Translate): string {
  const title = vote.title.trim();
  return title === '' ? vote.committeeReport : text(key('matter'), { title, report: vote.committeeReport });
}

/** A vote date as the chart labels write it, in the reader's language ("Apr 10, 2014"). */
function shortDate(isoDate: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** The finding: how many votes a single vote decided, or the closest margin when none. */
function findingOf(votes: readonly CloseVoteSummaryRow[], session: string, context: ViewContext): string {
  const { text } = context;
  const single = votes.filter((v) => v.margin === 1).length;
  if (single === 1) return text(key('finding.one'), { session });
  if (single > 1) {
    const count = single <= COUNT_WORDS ? text(key(`countWords.${single}`)) : show(context, single, 'count');
    return text(key('finding.many'), { session, count });
  }
  const closest = Math.min(...votes.map((v) => v.margin));
  return text(key('finding.closest'), { session, margin: show(context, closest, 'count') });
}

function buildWith(articleUrls: ReadonlyMap<string, string>) {
  return (data: CloseVotesData, periodId: string, context: ViewContext): ViewResult | EmptyResult => {
    const session = sessionOf(periodId);
    if (data.session === null || session !== data.session || data.votes.length === 0) return { empty: true };
    const { text, lang } = context;
    const votes = data.votes;
    const names = votes.map((v) => matter(v, text));
    const link = (vote: CloseVoteSummaryRow): string => articleUrls.get(vote.voteId) ?? RIKSDAGEN_URLS.vote(vote.ballotId);
    const counts = (vote: CloseVoteSummaryRow): Record<string, string> =>
      ({ yes: show(context, vote.yes, 'count'), no: show(context, vote.no, 'count') });
    return {
      finding: findingOf(votes, session, context),
      figures: [],
      chart: {
        type: 'bar',
        labels: votes.map((v, i) => text(key('label'), { matter: names[i]!, date: shortDate(v.voteDate, lang) })),
        series: [{ label: text('dashboardFramework.labels.margin'), data: votes.map((v) => v.margin) }],
        details: votes.map((v) => text(key('detail'), counts(v))),
        unit: 'count',
        horizontal: true,
        valuesBesideBars: true,
        labelHeading: text('dashboardFramework.labels.matter'),
      },
      explainer: [text(key('note'), { session }), leftOutNote(data.counts, context), text(key('dataNote'), { session })]
        .filter(Boolean).join(' '),
      table: {
        caption: text(key('table.caption'), { session }),
        columns: ['matter', 'date', 'yes', 'no', 'margin'].map((name) => text(`dashboardFramework.labels.${name}`)),
        rows: votes.map((v, i) => [{ text: names[i]!, href: link(v) }, v.voteDate, v.yes, v.no, v.margin]),
        unit: 'count',
      },
    };
  };
}

/** A Close votes main view, with optional article links. */
export function createCloseVotesView(options: CloseVotesOptions = {}): DashboardView<CloseVotesData> {
  return {
    id: ID,
    sources: { votes: SUMMARY_SOURCES.closeVotes, sessions: SUMMARY_SOURCES.closeVotesSessions },
    fullSource: SOURCES.ballots,
    prepare,
    periods,
    build: buildWith(options.articleUrls ?? new Map()),
  };
}

/** The Close votes main view. No article lists the votes it reports yet, so every vote links to data.riksdagen.se. */
export const closeVotesView = createCloseVotesView();
