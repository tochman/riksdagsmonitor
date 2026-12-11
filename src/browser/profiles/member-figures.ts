/**
 * @module Profiles/MemberFigures
 * @description The figures of a member's profile (US-0106 U12, US11.2,
 * AC11.2.2, AC11.2.3), built in the browser from the Politician dashboard's
 * prepared file and the Attendance party file, so one set of files serves
 * every member profile in all 14 languages (as the minister figures do, U11):
 * the member's row from `politician-members.csv` (read as text, so the person
 * id keeps its leading zeros), the newest year's party votes from
 * `attendance.csv`, and their dates from `data-dates.json`.
 *
 * It gives ProfileView the shape of a person figure file: "In short" (the
 * party and whole years in the Riksdag; attendance in the last year compared
 * with the party and the chamber in the newest year; votes against the party
 * line; documents last year against the typical member's), four key figures
 * (votes present for, votes against the party line, votes in the chamber, all
 * in the last year, and documents last year), and the attendance bars: the
 * member, their party and the whole chamber. Attendance is 100 minus the
 * member risk summary's absence rate. A member who is not in the member risk
 * summary has "n/a" with the reason for the three vote figures, and no bars;
 * a member who sits for no party is compared with the chamber only and has
 * "n/a" (not applicable) for the votes against the party line. Every sentence
 * and label comes from a text key. It replaces the per-member figure files
 * that were planned before (open point 10).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { BillingFetch } from '../billing/api.js';
import { dataDateFor, type DataDates } from '../dashboard-framework/data-dates.js';
import type { Figure, Translate, ViewContext } from '../dashboard-framework/types.js';
import { median } from '../dashboard-views/existing/politician.js';
import { yearsOf } from '../dashboard-views/existing/politician-experience.js';
import { partyFullName, show } from '../dashboard-views/shared.js';
import { parseAttendanceSummary, type PartyVoteYear } from '../dashboard-views/summaries/attendance.js';
import { SUMMARY_SOURCES } from '../dashboard-views/summaries/common.js';
import { POLITICIAN_SOURCES, parsePoliticianMembers, type PoliticianMember } from '../dashboard-views/summaries/politician.js';
import { INDEPENDENT_PARTY } from '../dashboard-views/summaries/profiles.js';
import type { CSVRow } from '../shared/types.js';
import { readCsv, readDates } from './minister-figures.js';
import type { PersonFile } from './profile-view.js';

const KEY = 'profiles.member';
const key = (name: string): string => `${KEY}.${name}`;

/** Present for this share of votes, 0–100, from absent and all votes; `null` without votes. */
function presentShare(votes: number, absent: number): number | null {
  return votes > 0 ? ((votes - absent) / votes) * 100 : null;
}

/** The party's and the chamber's share of votes present for in the newest year of the party votes. */
export interface ChamberAttendance {
  readonly year: number;
  readonly party: number | null;
  readonly chamber: number | null;
}

/** The newest year's attendance of `party` and of the whole chamber; `null` without party votes. */
export function chamberAttendance(rows: readonly PartyVoteYear[], party: string): ChamberAttendance | null {
  const counted = rows.filter((r) => r.votes !== null && r.absent !== null);
  if (counted.length === 0) return null;
  const year = Math.max(...counted.map((r) => r.year));
  const inYear = counted.filter((r) => r.year === year);
  const own = inYear.find((r) => r.party === party);
  const votes = inYear.reduce((sum, r) => sum + r.votes!, 0);
  const absent = inYear.reduce((sum, r) => sum + r.absent!, 0);
  return { year, party: own ? presentShare(own.votes!, own.absent!) : null, chamber: presentShare(votes, absent) };
}

type Direction = 'more' | 'less' | 'same';

/** How the member's whole-percent attendance compares with another. */
function direction(member: number, other: number): Direction {
  const a = Math.round(member);
  const b = Math.round(other);
  return a > b ? 'more' : a < b ? 'less' : 'same';
}

/** "more than the party and the chamber", or the chamber alone for a member with no party or no party votes. */
function comparisonText(present: number, attendance: ChamberAttendance, independent: boolean, text: Translate): string | null {
  if (attendance.chamber === null) return null;
  const chamber = direction(present, attendance.chamber);
  if (independent || attendance.party === null) return text(key(`compare.chamber.${chamber}`));
  return text(key(`compare.${direction(present, attendance.party)}-${chamber}`));
}

/** The party as a sentence names it: "the Social Democrats", or "no party". */
function partyPhrase(party: string, text: Translate): string {
  return party === INDEPENDENT_PARTY ? text(key('noParty')) : text(key('forParty'), { party: partyFullName(party, text) });
}

function leadOf(member: PoliticianMember, context: ViewContext): string {
  const { text } = context;
  const party = partyPhrase(member.party, text);
  if (member.days === null) return text(key('summary.leadNoDays'), { name: member.name, party });
  const years = yearsOf(member.days);
  return text(key(years === 1 ? 'summary.leadOne' : 'summary.lead'), { name: member.name, party, years: show(context, years, 'count') });
}

function summaryOf(member: PoliticianMember, present: number | null, attendance: ChamberAttendance | null, typical: number | null,
  context: ViewContext): string {
  const { text } = context;
  const independent = member.party === INDEPENDENT_PARTY;
  const sentences = [leadOf(member, context)];
  if (present === null) {
    sentences.push(text(key('summary.notInRisk')));
  } else {
    const comparison = attendance ? comparisonText(present, attendance, independent, text) : null;
    sentences.push(comparison
      ? text(key('summary.present'), { present: show(context, Math.round(present), 'percent'), comparison })
      : text(key('summary.presentAlone'), { present: show(context, Math.round(present), 'percent') }));
    if (!independent && member.rebelRate !== null) {
      sentences.push(member.rebelRate === 0
        ? text(key('summary.rebelNone'))
        : text(key('summary.rebel'), { rate: show(context, member.rebelRate, 'percent') }));
    }
  }
  if (member.documentsLastYear !== null && typical !== null) {
    sentences.push(text(key('summary.documents'), {
      documents: show(context, member.documentsLastYear, 'count'), median: show(context, typical, 'count'),
    }));
  }
  return sentences.join(' ');
}

function figuresOf(member: PoliticianMember, present: number | null, typical: number | null, context: ViewContext): Figure[] {
  const { text } = context;
  const figure = (name: string, label: string, value: number | null, unit: Figure['unit'], reason: string): Figure =>
    ({ key: name, label, value, unit, previous: null, ...(value === null ? { reason } : {}) });
  const notInRisk = key('na.notInRisk');
  const rebelReason = member.party === INDEPENDENT_PARTY ? key('na.noParty') : notInRisk;
  return [
    figure('present', text(key('figure.present')), present === null ? null : Math.round(present), 'percent', notInRisk),
    figure('rebel', text(key('figure.rebel')), member.party === INDEPENDENT_PARTY ? null : member.rebelRate, 'percent', rebelReason),
    figure('votes', text(key('figure.votes')), member.votesLastYear, 'count', notInRisk),
    figure('documents', typical === null ? text(key('figure.documentsAlone')) : text(key('figure.documents'), { median: show(context, typical, 'count') }),
      member.documentsLastYear, 'count', key('na.documents')),
  ];
}

function barsOf(member: PoliticianMember, present: number, attendance: ChamberAttendance, asOf: string | null,
  text: Translate): NonNullable<PersonFile['comparison']> {
  const withParty = member.party !== INDEPENDENT_PARTY && attendance.party !== null;
  const bars = [
    { label: member.name, value: Math.round(present) },
    ...(withParty ? [{ label: partyFullName(member.party, text), value: Math.round(attendance.party!) }] : []),
    { label: text(key('bars.chamber')), value: attendance.chamber === null ? null : Math.round(attendance.chamber) },
  ];
  return {
    title: text(key(withParty ? 'bars.title' : 'bars.titleChamber'), { name: member.name }),
    note: withParty
      ? text(key('bars.note'), { name: member.name, party: partyPhrase(member.party, text), year: attendance.year })
      : text(key('bars.noteChamber'), { name: member.name, year: attendance.year }),
    asOf,
    unit: 'percent',
    bars,
  };
}

/** Build a member's profile figures from the prepared rows; `null` when the member is not in the Politician file. */
export function memberFile(personId: string, memberRows: readonly CSVRow[], attendanceRows: readonly CSVRow[], dates: DataDates | null,
  context: ViewContext): PersonFile | null {
  const members = parsePoliticianMembers(memberRows);
  const member = members.find((m) => m.personId === personId);
  if (!member) return null;
  const typical = median(members.flatMap((m) => (m.documentsLastYear === null ? [] : [m.documentsLastYear])));
  const present = member.absenceRate === null ? null : 100 - member.absenceRate;
  const attendance = chamberAttendance(parseAttendanceSummary(attendanceRows), member.party);
  const date = (path: string): string | null => (dates ? dataDateFor(dates, path) : null);
  return {
    asOf: date(POLITICIAN_SOURCES.members.path),
    summary: summaryOf(member, present, attendance, typical, context),
    figures: figuresOf(member, present, typical, context),
    comparison: present !== null && attendance && attendance.chamber !== null
      ? barsOf(member, present, attendance, date(SUMMARY_SOURCES.attendance.path), context.text)
      : null,
  };
}

/** What reading a member's figures gave: the figures, nothing for this member, or a failed load. */
export type MemberRead = { readonly ok: true; readonly file: PersonFile | null } | { readonly ok: false };

/** Read the Politician and Attendance files and build a member's figures; a file that does not load gives the failed result. */
export async function readMemberFigures(fetchFn: BillingFetch, personId: string, context: ViewContext): Promise<MemberRead> {
  try {
    const [members, attendance, dates] = await Promise.all([
      readCsv(fetchFn, POLITICIAN_SOURCES.members.path), readCsv(fetchFn, SUMMARY_SOURCES.attendance.path), readDates(fetchFn),
    ]);
    return { ok: true, file: memberFile(personId, members, attendance, dates, context) };
  } catch (error) {
    console.warn(`Member figures for ${personId} could not be read:`, error);
    return { ok: false };
  }
}
