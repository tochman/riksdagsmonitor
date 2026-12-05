/**
 * @module DashboardViews/Shared
 * @description Helpers the dashboard views share (U5): the CSV sources of the
 * CIA exports, the text keys of a view, ranking, and reading numbers from CSV
 * rows. Each source is the local copy under `/cia-data/`, with the CIA
 * repository's sample data on GitHub as the fallback.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource, PeriodOption, Translate, ViewContext } from '../dashboard-framework/types.js';
import { formatValue, viewTextKey } from '../dashboard-framework/model.js';
import { sessionOptions } from '../dashboard-framework/periods.js';
import { periodOfVote } from '../shared/analytics/periods.js';
import type { BallotPartyRecord } from '../shared/analytics/records.js';
import type { CSVRow } from '../shared/types.js';

const CIA_SAMPLE_DATA = 'service.data.impl/sample-data/';

/** A CIA export: `/cia-data/<path>`, falling back to the same file (or `repoFile`) in the CIA repository. */
export function ciaSource(path: string, repoFile?: string): CsvSource {
  const file = repoFile ?? path.slice(path.lastIndexOf('/') + 1);
  return { path: `/cia-data/${path}`, repoPath: `${CIA_SAMPLE_DATA}${file}` };
}

/** The CIA exports the views load. */
export const SOURCES = {
  ballots: ciaSource('view_riksdagen_committee_ballot_decision_party_summary.csv',
    'view_riksdagen_committee_ballot_decision_party_summary_sample.csv'),
  governmentRoles: ciaSource('view_riksdagen_goverment_role_member_sample.csv'),
  memberBehaviour: ciaSource('politician/view_politician_behavioral_trends_sample.csv'),
  members: ciaSource('view_riksdagen_politician_sample.csv'),
  committeeDocuments: ciaSource('distribution_annual_committee_documents.csv'),
  committeeDecisions: ciaSource('view_riksdagen_committee_decisions.csv', 'view_riksdagen_committee_decisions_sample.csv'),
} as const;

/** The text key `dashboardViews.<camelCase id>.<name>`. */
export const viewKey = viewTextKey;

/** A share from 0 to 1 as a percentage with one decimal (0–100). */
export function toPercent(share: number): number {
  return Math.round(share * 1000) / 10;
}

/** Highest value first; equal values by name, so the order is stable. */
export function rankDescending<T>(items: readonly T[], value: (item: T) => number, name: (item: T) => string): T[] {
  return [...items].sort((a, b) => value(b) - value(a) || name(a).localeCompare(name(b), 'sv'));
}

/** A CSV cell as a number, or `null` when it is empty or not a number. */
export function cellNumber(row: CSVRow, key: string): number | null {
  const raw = row[key];
  if (raw === undefined || String(raw).trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** A CSV cell as trimmed text. */
export function cellText(row: CSVRow, key: string): string {
  return String(row[key] ?? '').trim();
}

/** Every session the ballot rows fall in, as period options. */
export function ballotSessionOptions(rows: readonly BallotPartyRecord[], text: Translate): PeriodOption[] {
  return sessionOptions(rows.map((row) => periodOfVote(row, 'session')), text);
}

/** A value formatted for the reader in the view's language. */
export function show(context: ViewContext, value: number, unit: 'count' | 'percent' | 'score'): string {
  return formatValue(value, unit, context.lang);
}
