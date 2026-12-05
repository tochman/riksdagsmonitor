/**
 * @module DashboardViews/Existing/Politician
 * @description The politician dashboard's framework section (U5, US4.1): how
 * many members are at each risk level, from the politician risk summary. The
 * finding names the most common level. The page keeps its demo-data notice.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, singlePeriod, type RowsData } from './common.js';

const ID = 'politician';
const LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const;

function counts(data: RowsData): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of data.rows) {
    const level = cellText(row, 'risk_level').toUpperCase();
    if ((LEVELS as readonly string[]).includes(level)) out.set(level, (out.get(level) ?? 0) + 1);
  }
  return out;
}

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const byLevel = counts(data);
  if (byLevel.size === 0) return { empty: true };
  const levelLabel = (level: string): string => text(viewKey(ID, `levels.${level.toLowerCase()}`));
  const total = [...byLevel.values()].reduce((a, b) => a + b, 0);
  const common = rankDescending([...byLevel], ([, n]) => n, ([level]) => level)[0]!;
  return {
    finding: text(viewKey(ID, 'finding'), {
      level: levelLabel(common[0]),
      count: show(context, common[1], 'count'),
      total: show(context, total, 'count'),
    }),
    figures: [
      { key: 'members', label: text('dashboardFramework.figure.members'), value: total, unit: 'count' },
      { key: 'high', label: levelLabel('HIGH'), value: byLevel.get('HIGH') ?? 0, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      labels: LEVELS.map(levelLabel),
      series: [{ label: text('dashboardFramework.figure.members'), data: LEVELS.map((level) => byLevel.get(level) ?? 0) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.riskLevel'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, total, 'count') }),
  };
}

/** The politician dashboard's "members per risk level" view. */
export const politicianView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('politician/view_politician_risk_summary_sample.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(counts(data).size > 0, text),
  build,
};
