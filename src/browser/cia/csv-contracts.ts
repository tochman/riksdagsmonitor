/**
 * Single source of truth for the canonical schema of every CSV file
 * consumed by a Riksdagsmonitor dashboard.
 *
 * Each entry maps an absolute `/cia-data/...` path to:
 *   - `requiredColumns`: column names that MUST appear in the header
 *     row. Dashboard code is allowed to read ONLY these columns; any
 *     legacy fallback column read is a contract violation.
 *   - `dashboard`: human-readable dashboard slug the CSV belongs to
 *     (used for grouping in test output).
 *   - `minRows`: minimum number of data rows expected (defaults to 1).
 *
 * This contract is enforced from three sides:
 *   1. Build-time vitest contract test
 *      (`tests/cia-csv-contracts.test.ts`) walks the real `cia-data/`
 *      tree and asserts every contract.
 *   2. Runtime validator (`src/browser/cia/csv-validator.ts`) checks
 *      fetched rows against this registry and throws a clear,
 *      visible Error so missing columns surface as an error banner
 *      instead of a silently-empty chart.
 *   3. Cypress contract spec
 *      (`cypress/e2e/dashboards-per-chart/csv-contracts.cy.js`)
 *      re-runs the same assertions against the served preview /
 *      production site, guarding the deploy pipeline.
 *
 * RULE: No legacy column fallbacks. If a CSV producer changes its
 * schema, update this file (and the dashboard code that reads it) in
 * the same commit. Do NOT add `column_a ?? column_b` fallbacks in
 * dashboard rendering code.
 */
export interface CsvContract {
  readonly path: string;
  readonly dashboard: string;
  readonly requiredColumns: readonly string[];
  readonly minRows?: number;
}

export const CSV_CONTRACTS: readonly CsvContract[] = [
  // --------------------------------------------------------------
  // /dashboards/parties.html (US-0106 U8): the two CIA exports the
  // Parties summary builder reads. The page itself reads only the
  // prepared files under /cia-data/summaries/.
  // --------------------------------------------------------------
  {
    path: '/cia-data/party/view_riksdagen_party_longitudinal_performance_sample.csv',
    dashboard: 'parties',
    requiredColumns: ['calendar_year', 'party', 'total_ballots', 'ballots_won', 'participation_rate', 'total_votes', 'active_members'],
  },
  {
    path: '/cia-data/voting/view_riksdagen_voting_anomaly_detection_sample.csv',
    dashboard: 'parties',
    requiredColumns: ['person_id', 'first_name', 'last_name', 'party', 'total_rebellions'],
  },
  // --------------------------------------------------------------
  // Party exports the old Parties module read (removed in US-0106 U8),
  // listed under the dashboards that still read them.
  // --------------------------------------------------------------
  {
    path: '/cia-data/party/distribution_party_performance.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'party',
      'party_name',
      'active_members',
      'inactive_members',
      'documents_last_year',
      'motions_last_year',
      'propositions_last_year',
      'docs_per_member',
      'performance_level',
    ],
  },
  {
    path: '/cia-data/party/distribution_party_effectiveness_trends.csv',
    dashboard: 'election-cycle',
    requiredColumns: [
      'party',
      'year',
      'quarter',
      'documents_produced',
      'motions_count',
      'active_members',
      'avg_win_rate',
      'effectiveness_assessment',
    ],
  },
  {
    // The CIA hub still reads it; the old Coalitions module (removed in
    // US-0106 U9) did too.
    path: '/cia-data/party/distribution_party_momentum.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'party',
      'year',
      'quarter',
      'period',
      'participation_rate',
      'momentum',
      'trend_direction',
      'stability_classification',
    ],
  },
  {
    // The CIA hub reads it in the browser; the Coalitions summary builder
    // (US-0106 U9) reads party1, party2, shared_votes and aligned_votes.
    path: '/cia-data/party/distribution_coalition_alignment.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'party1',
      'party2',
      'shared_votes',
      'aligned_votes',
      'opposed_votes',
      'alignment_rate',
      'coalition_likelihood',
      'bloc_relationship',
    ],
  },
  {
    path: '/cia-data/party/distribution_annual_party_members.csv',
    dashboard: 'cia-hub',
    requiredColumns: ['year', 'party', 'active_members'],
  },
  // --------------------------------------------------------------
  // /dashboards/coalitions.html (US-0106 U9): the CIA exports the
  // Coalitions summary builder reads besides the alignment export
  // above. The page itself reads only the prepared files under
  // /cia-data/summaries/.
  // --------------------------------------------------------------
  {
    path: '/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv',
    dashboard: 'coalitions',
    requiredColumns: [
      'ballot_id',
      'embedded_id_concern',
      'embedded_id_party',
      'rm',
      'vote_date',
      'title',
      'committee_report',
      'yes_votes',
      'no_votes',
      'party_yes_votes',
      'party_no_votes',
      'party_absent_votes',
      'party_total_votes',
    ],
  },
  {
    path: '/cia-data/view_riksdagen_goverment_role_member_sample.csv',
    dashboard: 'coalitions',
    requiredColumns: ['party', 'role_code', 'from_date', 'to_date'],
  },
  // --------------------------------------------------------------
  // /dashboards/committees.html
  // --------------------------------------------------------------
  {
    path: '/cia-data/distribution_committee_productivity_matrix.csv',
    dashboard: 'committees',
    requiredColumns: [
      'committee_code',
      'committee_name',
      'year',
      'quarter',
      'total_documents',
      'active_members',
      'productivity_level',
      'productivity_assessment',
    ],
  },
  {
    path: '/cia-data/distribution_annual_committee_documents.csv',
    dashboard: 'committees',
    requiredColumns: ['year', 'committee', 'doc_count'],
  },
  // --------------------------------------------------------------
  // /dashboards/election-cycle.html
  // --------------------------------------------------------------
  {
    path: '/cia-data/election-cycle/view_election_cycle_comparative_analysis_sample.csv',
    dashboard: 'election-cycle',
    requiredColumns: [
      'year',
      'is_election_year',
      'total_ballots',
      'attendance_rate',
      'avg_yes_rate',
      'documents_produced',
      'motions_filed',
      'proposals_filed',
      'nearest_election_year',
      'years_from_election',
      'election_proximity',
    ],
  },
  {
    path: '/cia-data/election-cycle/view_election_cycle_decision_intelligence_sample.csv',
    dashboard: 'election-cycle',
    requiredColumns: [
      'election_cycle_id',
      'cycle_year',
      'calendar_year',
      'semester',
      'party',
      'total_proposals',
      'approved_proposals',
      'rejected_proposals',
      'avg_approval_rate',
      'decision_effectiveness',
      'temporal_approval_rate',
      'ntile_effectiveness',
      'decision_trend',
      'legislative_momentum',
    ],
  },
  {
    path: '/cia-data/election-cycle/view_election_cycle_predictive_intelligence_sample.csv',
    dashboard: 'election-cycle',
    requiredColumns: [
      'election_cycle_id',
      'cycle_year',
      'calendar_year',
      'semester',
      'risk_forecast_category',
      'politicians_at_risk',
      'avg_risk_score_change',
      'ministries_at_risk',
      'forecast_confidence',
      'predictive_alert_level',
    ],
  },
  {
    path: '/cia-data/election-cycle/view_election_cycle_temporal_trends_sample.csv',
    dashboard: 'election-cycle',
    requiredColumns: [
      'election_cycle_id',
      'cycle_year',
      'calendar_year',
      'semester',
      'is_pre_election_semester',
      'avg_attendance_rate',
      'total_ballots',
      'avg_approval_rate',
      'attendance_trend',
      'overall_performance_score',
    ],
  },
  // --------------------------------------------------------------
  // /dashboards/seasonal-patterns.html
  // --------------------------------------------------------------
  {
    path: '/cia-data/seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv',
    dashboard: 'seasonal-patterns',
    requiredColumns: [
      'year',
      'quarter',
      'is_election_year',
      'election_cycle',
      'total_ballots',
      'active_politicians',
      'attendance_rate',
      'documents_produced',
      'ballot_z_score',
      'doc_z_score',
      'attendance_z_score',
      'base_activity_classification',
      'qoq_ballot_change_pct',
      'seasonal_pattern_classification',
    ],
  },
  // --------------------------------------------------------------
  // /dashboards/pre-election.html
  // --------------------------------------------------------------
  {
    path: '/cia-data/pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv',
    dashboard: 'pre-election',
    requiredColumns: [
      'year',
      'is_election_year',
      'total_ballots',
      'avg_attendance_rate',
      'avg_win_rate',
      'avg_rebel_rate',
      'total_documents',
      'total_proposals',
      'total_motions',
      'total_new_assignments',
      'avg_party_win_rate',
      'avg_party_absence_rate',
      'party_documents_total',
      'baseline_ballots',
      'baseline_documents',
      'baseline_assignments',
      'ballot_deviation_from_baseline',
      'document_deviation_from_baseline',
      'assignment_deviation_from_baseline',
      'ballot_percent_change_from_baseline',
      'document_percent_change_from_baseline',
      'ballot_z_score',
      'document_z_score',
      'q4_activity_classification',
      'yoy_ballot_change_pct',
    ],
  },
  {
    path: '/cia-data/pre-election/view_riksdagen_q4_election_year_comparison_sample.csv',
    dashboard: 'pre-election',
    requiredColumns: [
      'year',
      'is_election_year',
      'total_ballots',
      'attendance_rate',
      'documents_produced',
      'ballot_deviation_from_baseline',
      'doc_deviation_from_baseline',
      'attendance_deviation_from_baseline',
      'ballot_percent_change',
      'doc_percent_change',
      'q4_pattern',
      'activity_classification',
    ],
  },
  // --------------------------------------------------------------
  // /dashboards/anomaly-detection.html
  // --------------------------------------------------------------
  {
    path: '/cia-data/seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv',
    dashboard: 'anomaly-detection',
    requiredColumns: [
      'year',
      'quarter',
      'is_election_year',
      'total_ballots',
      'active_politicians',
      'attendance_rate',
      'documents_produced',
      'ballot_z_score',
      'doc_z_score',
      'attendance_z_score',
      'activity_classification',
      'anomaly_type',
      'anomaly_direction',
      'max_z_score',
      'anomaly_severity',
    ],
  },
  // --------------------------------------------------------------
  // /dashboards/ministers.html (US-0106 U11): the CIA exports the
  // Ministers summary builder reads besides the government role export
  // (listed under coalitions) and the annual documents export (listed
  // under committees). The page itself reads only the prepared files
  // under /cia-data/summaries/.
  // --------------------------------------------------------------
  {
    path: '/cia-data/ministry/distribution_ministry_productivity_matrix.csv',
    dashboard: 'ministers',
    requiredColumns: ['ministry_name', 'year', 'propositions'],
  },
  {
    path: '/cia-data/ministry/view_ministry_productivity_matrix_sample.csv',
    dashboard: 'ministers',
    requiredColumns: ['name', 'year', 'earliest_document', 'latest_document'],
  },
  // --------------------------------------------------------------
  // /politician-dashboard.html (US-0106 U12): the CIA member export the
  // Politician summary builder reads besides the risk summary (listed
  // under risk). The page itself reads only the prepared file
  // /cia-data/summaries/politician-members.csv.
  // --------------------------------------------------------------
  {
    path: '/cia-data/view_riksdagen_politician_sample.csv',
    dashboard: 'politician',
    requiredColumns: [
      'person_id',
      'first_name',
      'last_name',
      'party',
      'total_days_served_parliament',
      'active_parliament',
      'total_documents',
      'documents_last_year',
      'last_document_date',
    ],
  },
  {
    // The hub's top-10 loader reads it (`cia/sources.ts`); the old Politician
    // module (removed in US-0106 U12) and the old Ministry module (removed in
    // US-0106 U11) did too.
    path: '/cia-data/politician/view_riksdagen_politician_influence_metrics_sample.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'person_id',
      'first_name',
      'last_name',
      'party',
      'network_connections',
      'network_median',
      'influence_classification',
      'broker_classification',
      'influence_assessment',
    ],
  },
  // --------------------------------------------------------------
  // /dashboards/risk.html (US-0106 U17): the member risk export the
  // Risk summary builder reads, with the member export (listed under
  // politician). The page itself reads only the prepared file
  // /cia-data/summaries/risk-members.csv.
  // --------------------------------------------------------------
  {
    path: '/cia-data/risk/view_politician_risk_summary_sample.csv',
    dashboard: 'risk',
    requiredColumns: [
      'person_id',
      'first_name',
      'last_name',
      'party',
      'status',
      'latest_violation_date',
      'total_violations',
      'absenteeism_violations',
      'effectiveness_violations',
      'discipline_violations',
      'productivity_violations',
      'collaboration_violations',
      'risk_score',
      'risk_level',
    ],
  },
  {
    // The hub's top-10 loader reads this copy (`cia/sources.ts`); the old
    // Risk module (removed in US-0106 U17) did too.
    path: '/cia-data/politician/view_politician_risk_summary_sample.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'person_id',
      'first_name',
      'last_name',
      'party',
      'status',
      'total_violations',
      'risk_score',
      'risk_level',
      'risk_assessment',
    ],
  },
  // --------------------------------------------------------------
  // /dashboard/index.html — CIA hub
  // --------------------------------------------------------------
  {
    path: '/cia-data/election/election_forecast.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'id',
      'name',
      'currentSeats',
      'predictedSeats',
      'change',
      'voteShare',
      'confidenceMin',
      'confidenceMax',
    ],
  },
  {
    path: '/cia-data/election/coalition_scenarios.csv',
    dashboard: 'cia-hub',
    requiredColumns: [
      'name',
      'probability',
      'composition',
      'totalSeats',
      'majority',
      'riskLevel',
    ],
  },
];

/**
 * Look up the contract for a given absolute `/cia-data/...` path.
 * Returns `null` when no contract is registered (e.g. an export
 * that is not yet wired into a dashboard).
 */
export function getCsvContract(path: string): CsvContract | null {
  return CSV_CONTRACTS.find((c) => c.path === path) ?? null;
}

/**
 * All contracts grouped by dashboard slug, useful for iterating
 * per-dashboard in tests.
 */
export function contractsByDashboard(): Record<string, readonly CsvContract[]> {
  const out: Record<string, CsvContract[]> = {};
  for (const c of CSV_CONTRACTS) {
    if (!out[c.dashboard]) out[c.dashboard] = [];
    out[c.dashboard].push(c);
  }
  return out;
}
