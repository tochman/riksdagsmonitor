/**
 * @module DashboardViews/Attendance
 * @description "Attendance" (Dashboards, U5, US5.3): each party's attendance
 * in the session as a percentage, from U3's `partyAttendance` over the ballot
 * export, and a lookup for any member, from U3's `memberAttendance` over the
 * members' monthly voting records (AC5.3.1). The party figures come from
 * `cia-data/summaries/attendance.csv`, which the prebuild computes from the
 * export (Step 17a); the lookup's member list from
 * `cia-data/summaries/attendance-members.csv`, the serving members with only
 * the columns it reads (Step 17b). A member with no recorded votes in the period is told
 * so, never shown as 0% (AC5.3.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { memberAttendance } from '../shared/analytics/attendance.js';
import {
  parseMemberBehaviour,
  parsePoliticians,
  type MemberBehaviour,
  type Politician,
} from '../shared/analytics/records.js';
import { periodLabel, sessionOf, sessionOptions, sessionRange } from '../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { SOURCES, rankDescending, show, toPercent, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseAttendanceSummary, type AttendanceSummaryRow } from './summaries.js';

const ID = 'attendance';

interface AttendanceData {
  readonly rows: readonly AttendanceSummaryRow[];
  readonly behaviour: readonly MemberBehaviour[];
  /** Serving members, by last name. */
  readonly members: readonly Politician[];
}

function fullName(member: Politician): string {
  return `${member.firstName} ${member.lastName}`.trim();
}

/** How a member is listed: `First Last (Party)`. */
export function memberLabel(member: Politician): string {
  return member.party ? `${fullName(member)} (${member.party})` : fullName(member);
}

function normalise(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sv');
}

/** What the lookup says for a member's name in a period. */
export function lookUpMember(data: AttendanceData, periodId: string, query: string, context: ViewContext): string {
  const { text } = context;
  const wanted = normalise(query);
  const member = wanted === '' ? undefined
    : data.members.find((m) => normalise(memberLabel(m)) === wanted || normalise(fullName(m)) === wanted);
  if (!member) return text(viewKey(ID, 'memberUnknown'));
  const session = sessionOf(periodId);
  const range = session === null ? null : sessionRange(session);
  const share = range ? memberAttendance(data.behaviour, member.personId, range) : null;
  if (share === null) return text(viewKey(ID, 'memberNone'), { name: fullName(member) });
  return text(viewKey(ID, 'member'), { name: fullName(member), share: show(context, share, 'percent') });
}

function memberLookup(data: AttendanceData, periodId: string, context: ViewContext) {
  return (host: HTMLElement): void => {
    const { text } = context;
    const form = document.createElement('form');
    form.className = 'rm-dashboard-lookup';
    form.setAttribute('data-testid', 'attendance-member-form');
    const label = document.createElement('label');
    label.htmlFor = 'rm-attendance-member';
    label.textContent = text(viewKey(ID, 'lookupLabel'));
    const input = document.createElement('input');
    Object.assign(input, { id: 'rm-attendance-member', type: 'text', autocomplete: 'off' });
    input.setAttribute('list', 'rm-attendance-members');
    input.setAttribute('data-testid', 'attendance-member-input');
    const button = document.createElement('button');
    button.type = 'submit';
    button.textContent = text(viewKey(ID, 'lookupButton'));
    button.setAttribute('data-testid', 'attendance-member-submit');
    const list = document.createElement('datalist');
    list.id = 'rm-attendance-members';
    for (const member of data.members) {
      const option = document.createElement('option');
      option.value = memberLabel(member);
      list.append(option);
    }
    const output = document.createElement('p');
    output.className = 'rm-dashboard-lookup-result';
    output.setAttribute('aria-live', 'polite');
    output.setAttribute('data-testid', 'attendance-member-result');
    const row = document.createElement('div');
    row.className = 'rm-dashboard-lookup-row';
    row.append(input, button);
    form.append(label, row, list, output);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      output.textContent = lookUpMember(data, periodId, input.value, context);
    });
    host.append(form);
  };
}

function build(data: AttendanceData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const session = sessionOf(periodId);
  const rows = data.rows.filter((row) => row.session === session);
  const parties = rankDescending(rows, (p) => p.presentShare, (p) => p.party);
  if (parties.length === 0) return { empty: true };
  const { text } = context;
  const votes = parties[0]!.sessionVotes;
  const highest = parties[0]!;
  const lowest = parties.at(-1)!;
  return {
    finding: text(viewKey(ID, 'finding'), {
      party: highest.party,
      share: show(context, toPercent(highest.presentShare), 'percent'),
      period: periodLabel(periodId, text),
    }),
    figures: [
      { key: 'highest', label: text('dashboardFramework.figure.highest', { name: highest.party }),
        value: toPercent(highest.presentShare), unit: 'percent' },
      { key: 'lowest', label: text('dashboardFramework.figure.lowest', { name: lowest.party }),
        value: toPercent(lowest.presentShare), unit: 'percent' },
      { key: 'votes', label: text('dashboardFramework.figure.votesCounted'), value: votes, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      labels: parties.map((p) => p.party),
      series: [{ label: text('dashboardFramework.labels.attendance'), data: parties.map((p) => toPercent(p.presentShare)) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: text(viewKey(ID, 'explainer'), { votes }),
    extra: memberLookup(data, periodId, context),
  };
}

/** The "Attendance" view. */
export const attendanceView: DashboardView<AttendanceData> = {
  id: ID,
  sources: { summary: SUMMARY_SOURCES.attendance, behaviour: SOURCES.memberBehaviour, members: SUMMARY_SOURCES.attendanceMembers },
  fullSource: SOURCES.ballots,
  prepare: (tables) => ({
    rows: parseAttendanceSummary(tables.summary ?? []),
    behaviour: parseMemberBehaviour(tables.behaviour ?? []).records,
    members: parsePoliticians(tables.members ?? []).records
      .filter((m) => m.active)
      .sort((a, b) => a.lastName.localeCompare(b.lastName, 'sv') || a.firstName.localeCompare(b.firstName, 'sv')),
  }),
  periods: (data, { text }) => sessionOptions(data.rows.map((row) => row.session), text),
  build,
};
