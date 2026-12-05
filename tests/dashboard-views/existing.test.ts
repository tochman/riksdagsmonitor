/**
 * @file tests/dashboard-views/existing.test.ts
 * @description The view definitions of the hub, the nine dashboards and the
 * politician dashboard (U5, US4.1–US4.4). Each one turns its dashboard's main
 * CSV (a small fixture here) into the finding, the key figures, the main
 * chart and table, names the CSV it loads (the download), and is empty
 * without data.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, LoadedTables, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { anomalyDetectionView } from '../../src/browser/dashboard-views/existing/anomaly-detection.js';
import { coalitionsView } from '../../src/browser/dashboard-views/existing/coalitions.js';
import { committeesView } from '../../src/browser/dashboard-views/existing/committees.js';
import { electionCycleView } from '../../src/browser/dashboard-views/existing/election-cycle.js';
import { hubView } from '../../src/browser/dashboard-views/existing/hub.js';
import { ministersView } from '../../src/browser/dashboard-views/existing/ministers.js';
import { partiesView } from '../../src/browser/dashboard-views/existing/parties.js';
import { politicianView } from '../../src/browser/dashboard-views/existing/politician.js';
import { preElectionView } from '../../src/browser/dashboard-views/existing/pre-election.js';
import { riskView } from '../../src/browser/dashboard-views/existing/risk.js';
import { seasonalPatternsView } from '../../src/browser/dashboard-views/existing/seasonal-patterns.js';
import { echoText, emptyTables, fixtureTables } from '../dashboard-framework/helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };

function setUp<D>(view: DashboardView<D>, fixture: string) {
  const tables: LoadedTables = fixtureTables({ rows: ['dashboard-views', fixture] });
  const data = view.prepare ? view.prepare(tables) : (tables as unknown as D);
  const build = (period: string): ViewResult => {
    const result = view.build(data, period, CONTEXT);
    if (result.empty) throw new Error(`no data for ${period}`);
    return result;
  };
  const periods = () => view.periods(data, CONTEXT).map((p) => p.id);
  const empty = () => {
    const none = view.prepare ? view.prepare(emptyTables(['rows'])) : (emptyTables(['rows']) as unknown as D);
    return { periods: view.periods(none, CONTEXT), result: view.build(none, periods()[0] ?? 'all', CONTEXT) };
  };
  return { build, periods, empty };
}

const figures = (result: ViewResult) => result.figures.map((f) => [f.key, f.value]);

describe('hubView — seats in the Riksdag', () => {
  const { build, periods, empty } = setUp(hubView, 'party-summary.csv');

  it('loads the party summary', () => {
    expect(Object.values(hubView.sources)[0]?.path).toBe('/cia-data/view_riksdagen_party_summary_sample.csv');
  });

  it('has one period, the current Riksdag', () => {
    expect(periods()).toEqual(['all']);
  });

  it('finds the largest party and its seats', () => {
    expect(build('all').finding).toBe('dashboardViews.hub.finding party=S seats=106 total=270');
  });

  it('gives total seats, the largest party\'s seats and the parties with seats as figures', () => {
    expect(figures(build('all'))).toEqual([['seats', 270], ['largest', 106], ['parties', 4]]);
  });

  it('charts seats per party, largest first, with members outside a party last', () => {
    const { chart } = build('all');
    expect(chart.labels).toEqual(['S', 'SD', 'M', 'KD', 'dashboardFramework.labels.noParty']);
    expect(chart.series[0]?.data).toEqual([106, 70, 66, 19, 9]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('partiesView — votes cast per party', () => {
  const { build, periods, empty } = setUp(partiesView, 'annual-party-votes.csv');

  it('loads the yearly party votes', () => {
    expect(Object.values(partiesView.sources)[0]?.path).toBe('/cia-data/voting/distribution_annual_party_votes.csv');
  });

  it('offers the years in the data', () => {
    expect(periods()).toEqual(['2024', '2025']);
  });

  it('finds the party that cast the most votes in the year', () => {
    expect(build('2025').finding).toBe('dashboardViews.parties.finding party=S count=13,000 period=2025');
  });

  it('gives all votes cast and the leading party\'s votes as figures', () => {
    expect(figures(build('2025'))).toEqual([['total', 32600], ['highest', 13000]]);
  });

  it('charts each party, most votes first', () => {
    const { chart } = build('2025');
    expect(chart.labels).toEqual(['S', 'SD', 'M', 'dashboardFramework.labels.noParty']);
    expect(chart.series[0]?.data).toEqual([13000, 9800, 9500, 300]);
  });

  it('is empty without data and for a year not in it', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
    expect(partiesView.build(partiesView.prepare!(fixtureTables({ rows: ['dashboard-views', 'annual-party-votes.csv'] })), '2019', CONTEXT))
      .toEqual({ empty: true });
  });
});

describe('committeesView — documents per committee', () => {
  const { build, periods, empty } = setUp(committeesView, 'annual-committee-docs.csv');

  it('loads the yearly committee documents', () => {
    expect(Object.values(committeesView.sources)[0]?.path).toBe('/cia-data/distribution_annual_committee_documents.csv');
  });

  it('offers the years in the data', () => {
    expect(periods()).toEqual(['2024', '2025']);
  });

  it('finds the committee with the most documents', () => {
    expect(build('2025').finding).toBe('dashboardViews.committees.finding committee=TU count=310 period=2025');
  });

  it('gives all documents and the committees as figures, and charts each committee', () => {
    const result = build('2025');
    expect(figures(result)).toEqual([['total', 740], ['committees', 3]]);
    expect(result.chart.labels).toEqual(['TU', 'FiU', 'SoU']);
    expect(result.chart.series[0]?.data).toEqual([310, 280, 150]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('coalitionsView — how often two parties vote alike', () => {
  const { build, periods, empty } = setUp(coalitionsView, 'coalition-alignment.csv');

  it('loads the coalition alignment', () => {
    expect(Object.values(coalitionsView.sources)[0]?.path).toBe('/cia-data/party/distribution_coalition_alignment.csv');
  });

  it('has one period', () => {
    expect(periods()).toEqual(['all']);
  });

  it('finds the pair that votes alike most often, leaving out members outside a party', () => {
    expect(build('all').finding).toBe('dashboardViews.coalitions.finding pair=KD–M share=84%');
  });

  it('gives the highest and lowest pair and the pairs compared as figures', () => {
    expect(figures(build('all'))).toEqual([['highest', 84], ['lowest', 44], ['pairs', 3]]);
  });

  it('tables each pair with its share and the votes both took part in', () => {
    expect(build('all').table?.rows).toEqual([['KD–M', 84, 10790], ['MP–S', 70, 10790], ['S–SD', 44, 7522]]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('electionCycleView — votes per year in each term', () => {
  const { build, periods, empty } = setUp(electionCycleView, 'election-cycle.csv');

  it('loads the election-cycle comparison', () => {
    expect(Object.values(electionCycleView.sources)[0]?.path)
      .toBe('/cia-data/election-cycle/view_election_cycle_comparative_analysis_sample.csv');
  });

  it('offers the terms in the data', () => {
    expect(periods()).toEqual(['term:2018–2022', 'term:2022–2026']);
  });

  it('finds the year of the term with the most votes', () => {
    expect(build('term:2018–2022').finding).toBe(
      'dashboardViews.electionCycle.finding year=2022 count=684 period=dashboardFramework.period.term term=2018–2022');
  });

  it('gives the term\'s votes and votes per year as figures, and charts each year', () => {
    const result = build('term:2018–2022');
    expect(figures(result)).toEqual([['votes', 2067], ['perYear', 517]]);
    expect(result.chart.labels).toEqual(['2019', '2020', '2021', '2022']);
    expect(result.chart.series[0]?.data).toEqual([400, 426, 557, 684]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('seasonalPatternsView — votes per quarter', () => {
  const { build, periods, empty } = setUp(seasonalPatternsView, 'seasonal-activity.csv');

  it('loads the seasonal activity', () => {
    expect(Object.values(seasonalPatternsView.sources)[0]?.path)
      .toBe('/cia-data/seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv');
  });

  it('offers the years in the data', () => {
    expect(periods()).toEqual(['2024', '2025']);
  });

  it('finds the busiest quarter of the year, adding up rows for the same quarter', () => {
    expect(build('2025').finding).toBe(
      'dashboardViews.seasonalPatterns.finding quarter=dashboardFramework.labels.quarter quarter=2 count=264 period=2025');
  });

  it('gives the year\'s votes and the busiest quarter as figures, and charts the quarters with data', () => {
    const result = build('2025');
    expect(figures(result)).toEqual([['votes', 413], ['busiest', 264]]);
    expect(result.chart.series[0]?.data).toEqual([147, 264, 2]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('preElectionView — the fourth quarter before an election', () => {
  const { build, periods, empty } = setUp(preElectionView, 'pre-election.csv');

  it('loads the pre-election quarters', () => {
    expect(Object.values(preElectionView.sources)[0]?.path)
      .toBe('/cia-data/pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv');
  });

  it('has one period', () => {
    expect(periods()).toEqual(['all']);
  });

  it('states the latest year\'s votes', () => {
    expect(build('all').finding).toBe('dashboardViews.preElection.finding year=2025 count=17,099');
  });

  it('compares votes, documents and attendance with the year before', () => {
    expect(build('all').figures.map((f) => [f.key, f.value, f.previous])).toEqual([
      ['votes', 17099, 20940],
      ['documents', 3451, 2344],
      ['attendance', 85.7, 84.4],
    ]);
  });

  it('charts the votes of every year', () => {
    const { chart } = build('all');
    expect(chart.labels).toEqual(['2023', '2024', '2025']);
    expect(chart.series[0]?.data).toEqual([11517, 20940, 17099]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('anomalyDetectionView — unusual quarters', () => {
  const { build, periods, empty } = setUp(anomalyDetectionView, 'seasonal-anomalies.csv');

  it('loads the seasonal anomalies', () => {
    expect(Object.values(anomalyDetectionView.sources)[0]?.path)
      .toBe('/cia-data/seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv');
  });

  it('has one period', () => {
    expect(periods()).toEqual(['all']);
  });

  it('finds the most common kind of unusual quarter, leaving out normal ones', () => {
    expect(build('all').finding).toBe(
      'dashboardViews.anomalyDetection.finding type=dashboardViews.anomalyDetection.types.document count=2 total=4');
  });

  it('gives the unusual and critical quarters as figures, and charts each kind', () => {
    const result = build('all');
    expect(figures(result)).toEqual([['unusual', 4], ['critical', 3]]);
    expect(result.chart.series[0]?.data).toEqual([2, 1, 1]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('ministersView — ministry output', () => {
  const { build, periods, empty } = setUp(ministersView, 'ministry-effectiveness.csv');

  it('loads the ministry output', () => {
    expect(Object.values(ministersView.sources)[0]?.path).toBe('/cia-data/distribution_ministry_effectiveness.csv');
  });

  it('offers the years in the data', () => {
    expect(periods()).toEqual(['2024', '2025']);
  });

  it('does not call the only ministry in the data the one with the most documents', () => {
    expect(build('2025').finding).toBe('dashboardViews.ministers.findingOne ministry=Kulturdepartementet count=233 period=2025');
  });

  it('names the ministry with the most documents when there are several', () => {
    const rows = [
      { ministry_name: 'Kulturdepartementet', year: '2025', quarter: '1', documents_produced: '17', government_bills: '1' },
      { ministry_name: 'Finansdepartementet', year: '2025', quarter: '1', documents_produced: '40', government_bills: '9' },
    ];
    const result = ministersView.build(ministersView.prepare!({ rows }), '2025', CONTEXT);
    expect(result.empty ? '' : result.finding).toBe('dashboardViews.ministers.finding ministry=Finansdepartementet count=40 period=2025');
  });

  it('gives documents and government bills as figures, and charts them per quarter', () => {
    const result = build('2025');
    expect(figures(result)).toEqual([['documents', 233], ['bills', 31]]);
    expect(result.chart.series.map((s) => s.data)).toEqual([[17, 216], [15, 16]]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('riskView — average risk score per party', () => {
  const { build, periods, empty } = setUp(riskView, 'risk-by-party.csv');

  it('loads the risk by party', () => {
    expect(Object.values(riskView.sources)[0]?.path).toBe('/cia-data/distribution_risk_by_party.csv');
  });

  it('has one period', () => {
    expect(periods()).toEqual(['all']);
  });

  it('finds the party whose members have the highest average score, weighting by members', () => {
    expect(build('all').finding).toBe('dashboardViews.risk.finding party=V score=30.7');
  });

  it('gives the highest, lowest and members counted as figures', () => {
    expect(figures(build('all'))).toEqual([['highest', 30.7], ['lowest', 21.5], ['members', 157]]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});

describe('politicianView — members per risk level', () => {
  const { build, periods, empty } = setUp(politicianView, 'politician-risk.csv');

  it('loads the politician risk summary', () => {
    expect(Object.values(politicianView.sources)[0]?.path).toBe('/cia-data/politician/view_politician_risk_summary_sample.csv');
  });

  it('has one period', () => {
    expect(periods()).toEqual(['all']);
  });

  it('finds the most common risk level', () => {
    expect(build('all').finding).toBe('dashboardViews.politician.finding level=dashboardViews.politician.levels.low count=3 total=5');
  });

  it('gives the members and the high-risk members as figures, and charts low, medium and high', () => {
    const result = build('all');
    expect(figures(result)).toEqual([['members', 5], ['high', 1]]);
    expect(result.chart.series[0]?.data).toEqual([3, 1, 1]);
  });

  it('is empty without data', () => {
    expect(empty()).toEqual({ periods: [], result: { empty: true } });
  });
});
