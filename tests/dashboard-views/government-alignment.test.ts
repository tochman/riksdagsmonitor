/**
 * @file tests/dashboard-views/government-alignment.test.ts
 * @description The "Votes with the government" view (U5, US5.1). The shares
 * come from U3's `governmentAlignment` over U3's own fixture, so AC5.1.2's
 * expected values have one source (`tests/analytics/alignment.test.ts`):
 * session 2024/25 — KD 3 of 3, M 3 of 3, S 0 of 3, SD 3 of 3; term 2022–2026 —
 * KD, M and SD 4 of 4, S 0 of 4 (AC5.1.1: the current session and the term).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { governmentAlignmentView } from '../../src/browser/dashboard-views/government-alignment.js';
import type { ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { alignmentSummary } from '../../src/browser/dashboard-views/summaries.js';
import { ballotFixture, echoText, emptyTables, summaryRows } from '../dashboard-framework/helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };
// The view reads the summary the prebuild writes (Step 17a), here built from
// U3's fixture, so the expected values below are unchanged.
const fixture = ballotFixture();
const tables = { summary: summaryRows(alignmentSummary(fixture.rows, fixture.roles)) };
const data = governmentAlignmentView.prepare!(tables);

function build(period: string): ViewResult {
  const result = governmentAlignmentView.build(data, period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

describe('governmentAlignmentView', () => {
  it('offers the current session and the whole term, starting with the session', () => {
    const options = governmentAlignmentView.periods(data, CONTEXT);
    expect(options.map((o) => o.id)).toEqual(['session:2024/25', 'term:2022–2026']);
    expect(governmentAlignmentView.defaultPeriod?.(options)).toBe('session:2024/25');
  });

  it('gives each party\'s share for the session, matching U3\'s fixture (AC5.1.2)', () => {
    const result = build('session:2024/25');
    expect(result.chart.labels).toEqual(['KD', 'M', 'SD', 'S']);
    expect(result.chart.series[0]?.data).toEqual([100, 100, 100, 0]);
    expect(result.chart.unit).toBe('percent');
    expect(result.table?.rows).toEqual([['KD', 100, 3, 3], ['M', 100, 3, 3], ['SD', 100, 3, 3], ['S', 0, 0, 3]]);
  });

  it('gives each party\'s share for the whole term, matching U3\'s fixture (AC5.1.2)', () => {
    const result = build('term:2022–2026');
    expect(result.table?.rows).toEqual([['KD', 100, 4, 4], ['M', 100, 4, 4], ['SD', 100, 4, 4], ['S', 0, 0, 4]]);
  });

  it('states the finding and the highest and lowest party as figures, with the votes counted', () => {
    const result = build('session:2024/25');
    expect(result.finding).toBe(
      'dashboardViews.governmentAlignment.finding party=KD share=100% period=dashboardFramework.period.session session=2024/25');
    expect(result.figures.map((f) => [f.key, f.label, f.value])).toEqual([
      ['highest', 'dashboardFramework.figure.highest name=KD', 100],
      ['lowest', 'dashboardFramework.figure.lowest name=S', 0],
      ['votes', 'dashboardFramework.figure.votesCounted', 3],
    ]);
    expect(result.explainer).toBe('dashboardViews.governmentAlignment.explainer votes=3');
  });

  it('loads only its small summary, so the download is the CSV the view uses, and names the full export (AC4.3.1)', () => {
    expect(Object.values(governmentAlignmentView.sources).map((s) => s.path))
      .toEqual(['/cia-data/summaries/government-alignment.csv']);
    expect(governmentAlignmentView.fullSource?.path)
      .toBe('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
  });

  it('is empty for a period with no votes and offers no periods without data', () => {
    expect(governmentAlignmentView.build(data, 'session:2016/17', CONTEXT)).toEqual({ empty: true });
    const none = governmentAlignmentView.prepare!(emptyTables(['summary']));
    expect(governmentAlignmentView.periods(none, CONTEXT)).toEqual([]);
    expect(governmentAlignmentView.build(none, 'session:2024/25', CONTEXT)).toEqual({ empty: true });
  });
});
