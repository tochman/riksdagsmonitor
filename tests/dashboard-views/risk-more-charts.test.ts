/**
 * @file tests/dashboard-views/risk-more-charts.test.ts
 * @description The two "More charts" on the Risk page (US-0106 U17, US16.1,
 * AC16.1.5), each a framework view in its own section with the board's
 * question as its title: the warnings recorded for serving members by the
 * five kinds the export names, most first, with a note on the warnings of a
 * kind it does not name; and the members at low, medium and high risk per
 * party, serving members and substitutes. Each is empty without data.
 * Fixture rows use the prepared file's columns; names and counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { riskKindsView } from '../../src/browser/dashboard-views/existing/risk-kinds.js';
import { riskLevelsView } from '../../src/browser/dashboard-views/existing/risk-levels.js';
import { RISK_SOURCES } from '../../src/browser/dashboard-views/summaries/risk.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const HEADER = 'person_id,name,party,serving,score,level,absence,effectiveness,discipline,productivity,collaboration,total,profile';

/**
 * Serving members' named kinds add up to 19 of 22 warnings (3 of a kind the
 * export does not name); the substitute's warnings are not counted by kind.
 */
const TABLES: LoadedTables = {
  members: rows(HEADER, [
    '0100000000001,Anna Ett,V,yes,40.00,MEDIUM,5,1,1,1,0,9,yes',
    '0100000000002,Bo Två,S,yes,47.00,HIGH,8,2,0,0,1,13,yes',
    '0100000000003,Cecilia Tre,S,no,12.00,LOW,3,1,0,0,0,4,no',
    '0100000000004,Dan Fyra,S,yes,20.00,LOW,0,0,0,0,0,0,yes',
    '0100000000005,Eva Fem,-,yes,30.00,MEDIUM,0,0,0,0,0,0,yes',
  ]),
};

function built<D>(view: DashboardView<D>, tables: LoadedTables = TABLES): ViewResult {
  const data = view.prepare!(tables);
  const period = view.periods(data, CONTEXT)[0];
  if (!period) throw new Error(`${view.id}: no period`);
  const result = view.build(data, period.id, CONTEXT);
  if (result.empty) throw new Error(`${view.id}: no data`);
  return result;
}

function isEmpty<D>(view: DashboardView<D>): boolean {
  const data = view.prepare!({ members: [] });
  return view.periods(data, CONTEXT).length === 0 && view.build(data, 'all', CONTEXT).empty === true;
}

describe('"Which warning signs are most common?" (risk-kinds)', () => {
  it('counts the warnings of each named kind for serving members, most first', () => {
    const { chart } = built(riskKindsView);
    expect(chart.labels).toEqual(['Absence', 'Effectiveness', 'Discipline', 'Productivity', 'Collaboration']);
    expect(chart.series).toEqual([{ label: 'Warnings', data: [13, 3, 1, 1, 1] }]);
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', labelHeading: 'Kind of warning sign' });
  });

  it('says how many more warnings are of a kind the export does not name, and names the export and columns', () => {
    const { explainer, table } = built(riskKindsView);
    expect(explainer).toMatch(/^Warnings recorded for serving members, by kind; one member can have several\. 3 more warnings are of a kind the export does not name\. /);
    for (const named of ['view_politician_risk_summary_sample', 'absenteeism_violations', 'total_violations']) expect(explainer).toContain(named);
    const one = { members: TABLES.members!.map((row) => (row.person_id === '0100000000002' ? { ...row, total: '11' } : row)) };
    expect(built(riskKindsView, one).explainer).toContain(' 1 more warning is of a kind the export does not name.');
    const none = { members: TABLES.members!.map((row) => (row.person_id === '0100000000002' ? { ...row, total: '10' } : row)) };
    expect(built(riskKindsView, none).explainer).not.toContain('does not name');
    expect(table?.columns).toEqual(['Kind of warning sign', 'Warnings']);
    expect(table?.rows[0]).toEqual(['Absence', 13]);
  });

  it('has the board’s title as its heading, reads the prepared file and is empty without data', () => {
    expect(CONTEXT.text('dashboardViews.riskKinds.title')).toBe('Which warning signs are most common?');
    expect(CONTEXT.text('dashboardViews.riskKinds.lead')).toBe('Warnings by kind: absence, effectiveness, discipline, productivity, collaboration.');
    expect(built(riskKindsView).finding).toBe('Which warning signs are most common?');
    expect(Object.values(riskKindsView.sources).map((s) => s.path)).toEqual([RISK_SOURCES.members.path]);
    expect(riskKindsView.slug).toBe('risk');
    expect(isEmpty(riskKindsView)).toBe(true);
  });
});

describe('"How are members spread across risk levels?" (risk-levels)', () => {
  it('counts the members at low, medium and high per party, serving and substitutes, parties highest average first', () => {
    const { chart } = built(riskLevelsView);
    expect(chart.labels).toEqual(['Left Party (V)', 'No party (1 member)', 'Social Democrats (S)']);
    expect(chart.series).toEqual([
      { label: 'Low', data: [0, 0, 2] },
      { label: 'Medium', data: [1, 1, 0] },
      { label: 'High', data: [0, 0, 1] },
    ]);
    expect(chart).toMatchObject({ type: 'bar', horizontal: true, unit: 'count', labelHeading: 'Party' });
  });

  it('gives each party’s members at each level and in all in its table, and names the export and column', () => {
    const { table, explainer } = built(riskLevelsView);
    expect(table?.columns).toEqual(['Party', 'Low', 'Medium', 'High', 'Members']);
    expect(table?.rows).toEqual([
      ['Left Party (V)', 0, 1, 0, 1],
      ['No party (1 member)', 0, 1, 0, 1],
      ['Social Democrats (S)', 2, 0, 1, 3],
    ]);
    expect(explainer).toMatch(/^Members, serving and substitutes, at each risk level the export gives, per party: 5 members\. /);
    for (const named of ['view_politician_risk_summary_sample', 'risk_level']) expect(explainer).toContain(named);
  });

  it('adds the minimal level, lowest first, when a member has it', () => {
    const minimal = { members: TABLES.members!.map((row) => (row.person_id === '0100000000004' ? { ...row, score: '5.00', level: 'MINIMAL' } : row)) };
    const { chart, table } = built(riskLevelsView, minimal);
    expect(chart.series.map((s) => s.label)).toEqual(['Minimal', 'Low', 'Medium', 'High']);
    expect(chart.series[0]!.data).toEqual([0, 0, 1]);
    expect(table?.columns).toEqual(['Party', 'Minimal', 'Low', 'Medium', 'High', 'Members']);
    expect(table?.rows).toContainEqual(['Social Democrats (S)', 1, 1, 0, 1, 3]);
  });

  it('has the board’s title as its heading, reads the prepared file and is empty without data', () => {
    expect(CONTEXT.text('dashboardViews.riskLevels.title')).toBe('How are members spread across risk levels?');
    expect(CONTEXT.text('dashboardViews.riskLevels.lead')).toBe('From minimal to high, per party.');
    expect(built(riskLevelsView).finding).toBe('How are members spread across risk levels?');
    expect(Object.values(riskLevelsView.sources).map((s) => s.path)).toEqual([RISK_SOURCES.members.path]);
    expect(riskLevelsView.slug).toBe('risk');
    expect(isEmpty(riskLevelsView)).toBe(true);
  });
});
