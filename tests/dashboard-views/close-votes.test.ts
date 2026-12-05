/**
 * @file tests/dashboard-views/close-votes.test.ts
 * @description The "Closest votes" view (U5, US5.2) over U3's ballot fixture.
 * Session 2024/25 (2024-09-01 to 2025-08-31) holds B-0004 (155–95, margin 60),
 * B-0005 (135–119, margin 16) and B-0006 (113–129, margin 16): smallest margin
 * first, ties newest first (AC5.2.1). Each vote links to the article that
 * reports it when there is one, otherwise to the vote on data.riksdagen.se
 * (AC5.2.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { closeVotesView, createCloseVotesView } from '../../src/browser/dashboard-views/close-votes.js';
import type { ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { RIKSDAGEN_URLS } from '../../src/browser/shared/analytics/search.js';
import { closeVotesSummary } from '../../src/browser/dashboard-views/summaries.js';
import { ballotFixture, echoText, emptyTables, summaryRows } from '../dashboard-framework/helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };
// The view reads the summary the prebuild writes (Step 17a), here built from
// U3's fixture, so the expected values below are unchanged.
const tables = { summary: summaryRows(closeVotesSummary(ballotFixture().rows)) };
const data = closeVotesView.prepare!(tables);

function build(period: string, view = closeVotesView): ViewResult {
  const result = view.build(view.prepare!(tables), period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

describe('closeVotesView', () => {
  it('offers every session in the data, newest last', () => {
    expect(closeVotesView.periods(data, CONTEXT).map((o) => o.id))
      .toEqual(['session:2009/10', 'session:2019/20', 'session:2022/23', 'session:2024/25']);
  });

  it('lists the session\'s votes smallest margin first with yes, no and margin (AC5.2.1)', () => {
    const result = build('session:2024/25');
    expect(result.table?.columns).toEqual([
      'dashboardFramework.labels.matter',
      'dashboardFramework.labels.date',
      'dashboardFramework.labels.yes',
      'dashboardFramework.labels.no',
      'dashboardFramework.labels.margin',
    ]);
    expect(result.table?.rows.map((row) => row.slice(1))).toEqual([
      ['2025-06-18', 113, 129, 16],
      ['2025-03-12', 135, 119, 16],
      ['2024-11-20', 155, 95, 60],
    ]);
    expect(result.chart.labels).toEqual(['TU9', 'FiU23', 'FiU2']);
    expect(result.chart.series[0]?.data).toEqual([16, 16, 60]);
  });

  it('links each vote to its details on data.riksdagen.se when no article reports it (AC5.2.2)', () => {
    const [first] = build('session:2024/25').table?.rows ?? [];
    expect(first?.[0]).toEqual({ text: 'Trafiksäkerhet', href: RIKSDAGEN_URLS.vote('B-0006') });
  });

  it('links a vote to the article that reports it when there is one (AC5.2.2)', () => {
    const view = createCloseVotesView({ articleUrls: new Map([['B-0005:SAKFRÅGAN', '/news/2025-03-13-riksbanken-en.html']]) });
    const rows = build('session:2024/25', view).table?.rows ?? [];
    expect(rows[1]?.[0]).toEqual({ text: 'Riksbankens förvaltning', href: '/news/2025-03-13-riksbanken-en.html' });
    expect(rows[0]?.[0]).toEqual({ text: 'Trafiksäkerhet', href: RIKSDAGEN_URLS.vote('B-0006') });
  });

  it('states the closest vote as the finding, with the margin, the votes and the narrow votes as figures', () => {
    const result = build('session:2024/25');
    expect(result.finding).toBe(
      'dashboardViews.closeVotes.finding period=dashboardFramework.period.session session=2024/25 matter=Trafiksäkerhet margin=16');
    expect(result.figures.map((f) => [f.key, f.value])).toEqual([['closest', 16], ['votes', 3], ['narrow', 2]]);
    expect(result.explainer).toBe('dashboardViews.closeVotes.explainer votes=3');
  });

  it('loads only its small summary, so the download is the CSV the view uses, and names the full export (AC4.3.1)', () => {
    expect(Object.values(closeVotesView.sources).map((s) => s.path)).toEqual(['/cia-data/summaries/close-votes.csv']);
    expect(closeVotesView.fullSource?.path).toBe('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
  });

  it('is empty for a session with no votes, and for a file with no rows', () => {
    expect(closeVotesView.build(data, 'session:2016/17', CONTEXT)).toEqual({ empty: true });
    const none = closeVotesView.prepare!(emptyTables(['summary']));
    expect(closeVotesView.periods(none, CONTEXT)).toEqual([]);
    expect(closeVotesView.build(none, 'not-a-session', CONTEXT)).toEqual({ empty: true });
  });
});
