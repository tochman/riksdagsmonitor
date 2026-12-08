/**
 * @file tests/dashboard-views/attendance.test.ts
 * @description The "Attendance" view (U5, US5.3). Party attendance comes from
 * U3's `partyAttendance` over U3's ballot fixture: in session 2024/25 SD were
 * present for 211 of 219 member votes (96.3%), KD 54 of 57 (94.7%), S 290 of
 * 307 (94.5%) and M 191 of 204 (93.6%) (AC5.3.1). The member lookup uses
 * `memberAttendance`: Anna Andersson missed 5% of 90 ballots in the session
 * (95%), and Bo Ågren has no recorded ballots, which the view says instead of
 * showing 0% (AC5.3.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it } from 'vitest';

import { attendanceView, lookUpMember } from '../../src/browser/dashboard-views/attendance.js';
import type { ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { attendanceMembersSummary, attendanceSummary } from '../../src/browser/dashboard-views/summaries.js';
import { parsePoliticians } from '../../src/browser/shared/analytics/records.js';
import { ballotFixture, echoText, emptyTables, fixtureRows, fixtureTables, summaryRows } from '../dashboard-framework/helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };
// The party figures (Step 17a) and the member list (Step 17b) come from the
// summaries the prebuild writes, here built from U3's fixtures, so the
// expected values below are unchanged.
const tables = {
  summary: summaryRows(attendanceSummary(ballotFixture().rows)),
  members: summaryRows(attendanceMembersSummary(parsePoliticians(fixtureRows('analytics', 'politicians.csv')).records)),
  ...fixtureTables({
    behaviour: ['dashboard-views', 'attendance-behaviour.csv'],
  }),
};
const data = attendanceView.prepare!(tables);

function build(period: string): ViewResult {
  const result = attendanceView.build(data, period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('attendanceView', () => {
  it('shows attendance as a percentage by party for the session, highest first (AC5.3.1)', () => {
    const result = build('session:2024/25');
    expect(result.chart.labels).toEqual(['SD', 'KD', 'S', 'M']);
    expect(result.chart.series[0]?.data).toEqual([96.3, 94.7, 94.5, 93.6]);
    expect(result.chart.unit).toBe('percent');
  });

  it('states the best-attending party and the highest, lowest and votes counted as figures', () => {
    const result = build('session:2024/25');
    expect(result.finding).toBe(
      'dashboardViews.attendance.finding party=SD share=96.3% period=dashboardFramework.period.session session=2024/25');
    expect(result.figures.map((f) => [f.key, f.value])).toEqual([['highest', 96.3], ['lowest', 93.6], ['votes', 3]]);
    expect(result.explainer).toBe('dashboardViews.attendance.explainer votes=3');
  });

  it('looks up a member and gives their attendance in the period', () => {
    expect(lookUpMember(data, 'session:2024/25', 'Anna Andersson (S)', CONTEXT))
      .toBe('dashboardViews.attendance.member name=Anna Andersson share=95%');
    expect(lookUpMember(data, 'session:2024/25', '  anna andersson ', CONTEXT))
      .toBe('dashboardViews.attendance.member name=Anna Andersson share=95%');
  });

  it('says a member has no recorded votes in the period instead of showing 0% (AC5.3.2)', () => {
    expect(lookUpMember(data, 'session:2024/25', 'Bo Ågren (M)', CONTEXT))
      .toBe('dashboardViews.attendance.memberNone name=Bo Ågren');
    expect(lookUpMember(data, 'session:2022/23', 'Anna Andersson (S)', CONTEXT))
      .toBe('dashboardViews.attendance.memberNone name=Anna Andersson');
  });

  it('says so when no member matches the name', () => {
    expect(lookUpMember(data, 'session:2024/25', 'Nobody Here', CONTEXT)).toBe('dashboardViews.attendance.memberUnknown');
    expect(lookUpMember(data, 'session:2024/25', '', CONTEXT)).toBe('dashboardViews.attendance.memberUnknown');
  });

  it('adds a labelled member lookup listing the serving members, which answers in a live region', () => {
    const host = document.createElement('div');
    document.body.append(host);
    build('session:2024/25').extra?.(host);
    const input = host.querySelector<HTMLInputElement>('[data-testid="attendance-member-input"]');
    const label = host.querySelector(`label[for="${input?.id}"]`);
    expect(label?.textContent).toBe('dashboardViews.attendance.lookupLabel');
    const options = [...host.querySelectorAll(`datalist#${input?.getAttribute('list')} option`)].map((o) => o.getAttribute('value'));
    expect(options).toEqual(['Anna Andersson (S)', 'Bo Ågren (M)']);
    input!.value = 'Bo Ågren (M)';
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    const output = host.querySelector('[data-testid="attendance-member-result"]');
    expect(output?.getAttribute('aria-live')).toBe('polite');
    expect(output?.textContent).toBe('dashboardViews.attendance.memberNone name=Bo Ågren');
  });

  it('is empty for a session with no votes, and offers no periods without data', () => {
    expect(attendanceView.build(data, 'session:2016/17', CONTEXT)).toEqual({ empty: true });
    const none = attendanceView.prepare!(emptyTables(['summary', 'behaviour', 'members']));
    expect(attendanceView.periods(none, CONTEXT)).toEqual([]);
  });

  it('loads its small summary first, so the download is the CSV the party figures use, and names the full export (AC4.3.1)', () => {
    expect(Object.values(attendanceView.sources)[0]?.path).toBe('/cia-data/summaries/attendance.csv');
    expect(Object.values(attendanceView.sources).map((s) => s.path))
      .not.toContain('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
    expect(attendanceView.fullSource?.path).toBe('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
  });

  it('reads the member list from its small summary, not the 60-column member export (Step 17b)', () => {
    const paths = Object.values(attendanceView.sources).map((s) => s.path);
    expect(paths).toContain('/cia-data/summaries/attendance-members.csv');
    expect(paths).not.toContain('/cia-data/view_riksdagen_politician_sample.csv');
  });
});
