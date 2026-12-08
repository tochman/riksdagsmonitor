/**
 * @module Scripts/BuildMembersContent/Forecasts
 * @description The committee forecasts file (unit U8, MembersContentBuilder,
 * AC8.11.1, AC8.11.2, AC8.11.4), built with U3's {@link forecastReportWeek}
 * (whose own tests cover AC8.11.3), not a copy of it.
 *
 * {@link toCommitteeMatters} maps `view_riksdagen_committee_decisions.csv`
 * to matters [assumption, see `code-summary.md`]:
 * - the committee is `org`, kept only when it is one of U3's committee codes;
 * - `receivedOn` is `public_date`, the day the matter was put before the
 *   committee;
 * - a row with a decision (`decision_type` `acklamation` or `röstning`) is
 *   reported on `created_date`; any other row is still open.
 *
 * {@link buildForecasts} lists, per committee, the open matters received in
 * the current term with the expected week and its basis (the committee's
 * median handling days this term and how many matters it rests on), or
 * "too little data" below five reported matters.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { forecastReportWeek, type CommitteeMatter } from '../../src/browser/shared/analytics/forecast.js';
import { termFor, toIsoDate } from '../../src/browser/shared/analytics/periods.js';
import { COMMITTEE_CODES, normaliseCommittee, type CsvRow } from '../../src/browser/shared/analytics/records.js';

export interface Matter extends CommitteeMatter {
  /** The committee report, for example `FiU6`. */
  id: string;
  title: string;
}

export type MatterForecast =
  | { kind: 'forecast'; expectedWeek: string; expectedOn: string; medianDays: number; mattersCounted: number }
  | { kind: 'too-little-data'; mattersCounted: number; minimumMatters: number };

export interface ForecastEntry {
  id: string;
  title: string;
  receivedOn: string;
  forecast: MatterForecast;
}

export interface ForecastsFile {
  version: 1;
  generatedAt: string;
  /** The current term's id, or `null` before the first known term. */
  term: string | null;
  committees: Array<{ committee: string; matters: ForecastEntry[] }>;
}

const DECIDED = new Set(['acklamation', 'röstning']);

function text(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

export function toCommitteeMatters(rows: readonly CsvRow[]): Matter[] {
  const matters: Matter[] = [];
  for (const row of rows) {
    const id = text(row, 'committee_report');
    const committee = normaliseCommittee(text(row, 'org'));
    const receivedOn = toIsoDate(text(row, 'public_date'));
    if (!id || !receivedOn || !COMMITTEE_CODES.has(committee)) continue;
    const reportedOn = DECIDED.has(text(row, 'decision_type')) ? toIsoDate(text(row, 'created_date')) : null;
    matters.push({ id, title: text(row, 'title'), committee, receivedOn, reportedOn });
  }
  return matters;
}

function toEntry(open: Matter, matters: readonly Matter[]): ForecastEntry {
  const result = forecastReportWeek(open, matters);
  const forecast: MatterForecast = result.kind === 'forecast' && result.basis.medianDays !== null
    ? {
        kind: 'forecast',
        expectedWeek: result.expectedWeek.label,
        expectedOn: result.expectedOn,
        medianDays: result.basis.medianDays,
        mattersCounted: result.basis.mattersCounted,
      }
    : { kind: 'too-little-data', mattersCounted: result.basis.mattersCounted, minimumMatters: result.basis.minimumMatters };
  return { id: open.id, title: open.title, receivedOn: open.receivedOn, forecast };
}

export function buildForecasts(matters: readonly Matter[], context: { today: string; generatedAt: string }): ForecastsFile {
  const term = termFor(context.today);
  const byCommittee = new Map<string, ForecastEntry[]>();
  for (const matter of matters) {
    if (matter.reportedOn !== null || !term || termFor(matter.receivedOn)?.id !== term.id) continue;
    const entries = byCommittee.get(matter.committee) ?? [];
    entries.push(toEntry(matter, matters));
    byCommittee.set(matter.committee, entries);
  }
  const committees = [...byCommittee.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'sv'))
    .map(([committee, entries]) => ({
      committee,
      matters: entries.sort((a, b) => (a.receivedOn === b.receivedOn ? a.id.localeCompare(b.id) : a.receivedOn < b.receivedOn ? -1 : 1)),
    }));
  return { version: 1, generatedAt: context.generatedAt, term: term?.id ?? null, committees };
}
