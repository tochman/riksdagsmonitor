/**
 * @module DashboardViews/Summaries/AttendanceMembers
 * @description The Attendance member lookup's file (US-0106 U4, US3.1,
 * AC3.1.3): `attendance-members.csv` holds every member of the member risk
 * summary (`risk/view_politician_risk_summary_sample.csv`, 410 members) with
 * the votes in the last year and the present share, 100 − the annual absence
 * rate, to two decimals: the figure the member's profile shows (U2). A member
 * with no votes in the last year has no share, never 100 % or 0 % (FR2.4).
 * The file is dated by the newest `latest_violation_date`, as the profile
 * figure is. Earlier (U5) this file held the serving members from the
 * 60-column member export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { personIdOf } from './profiles.js';

/** One member of the risk summary, with the columns the lookup needs. */
export interface RiskMember {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  /** Votes in the last year; `null` when the export has none. */
  readonly votes: number | null;
  /** Share of votes missed in the last year, 0–100; `null` when the export has none. */
  readonly absenceRate: number | null;
  /** The newest violation date (`YYYY-MM-DD`), the profile figure's date; `null` when there is none. */
  readonly latestDate: string | null;
}

/** One member as the lookup reads them. */
export interface AttendanceMember {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  readonly votes: number | null;
  /** Share of votes present in the last year, 0–100; `null` with no votes. */
  readonly presentShare: number | null;
}

function field(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function numberField(row: CsvRow, key: string): number | null {
  const text = field(row, key);
  const value = Number(text);
  return text === '' || !Number.isFinite(value) ? null : value;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/** Rows of the member risk summary; a row without a person id is skipped. */
export function parseRiskMemberRows(rows: readonly CsvRow[]): ParseResult<RiskMember> {
  const records = rows.flatMap((row): RiskMember[] => {
    const personId = personIdOf(row);
    if (personId === '') return [];
    const date = field(row, 'latest_violation_date');
    return [{
      personId,
      firstName: field(row, 'first_name'),
      lastName: field(row, 'last_name'),
      party: field(row, 'party'),
      votes: numberField(row, 'annual_vote_count'),
      absenceRate: numberField(row, 'annual_absence_rate'),
      latestDate: ISO_DAY.test(date) ? date.slice(0, 10) : null,
    }];
  });
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-id': skipped } : {} };
}

/** 100 − the absence rate, to two decimals as on the profile; `null` with no votes or no rate. */
export function memberPresentShare(member: Pick<RiskMember, 'votes' | 'absenceRate'>): number | null {
  if (member.votes === null || member.votes <= 0 || member.absenceRate === null) return null;
  return Math.round((100 - member.absenceRate) * 100) / 100;
}

const cell = (value: number | null): number | string => value ?? '';

/** Every member of the risk summary, by person id, with the votes in the last year and the present share. */
export function attendanceMembersSummary(members: readonly RiskMember[]): SummaryTable {
  const rows = [...members]
    .sort((a, b) => a.personId.localeCompare(b.personId))
    .map((m) => [m.personId, m.firstName, m.lastName, m.party, cell(m.votes), cell(memberPresentShare(m))]);
  return { columns: ['person_id', 'first_name', 'last_name', 'party', 'votes', 'present_share'], rows };
}

/** Rows of `attendance-members.csv`; a row without a person id or name is skipped, an empty value stays `null`. */
export function parseAttendanceMembersSummary(rows: readonly CSVRow[]): AttendanceMember[] {
  return rows.flatMap((row) => {
    const personId = cellText(row, 'person_id');
    const firstName = cellText(row, 'first_name');
    const lastName = cellText(row, 'last_name');
    if (personId === '' || (firstName === '' && lastName === '')) return [];
    return [{
      personId, firstName, lastName, party: cellText(row, 'party'),
      votes: cellNumber(row, 'votes'), presentShare: cellNumber(row, 'present_share'),
    }];
  });
}
