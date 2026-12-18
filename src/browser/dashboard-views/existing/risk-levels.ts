/**
 * @module DashboardViews/Existing/RiskLevels
 * @description "How are members spread across risk levels?" (US-0106 U17,
 * US16.1, AC16.1.5): a "More charts" view on the Risk page, in its own
 * framework section (ADR-002). The members of each party, serving members and
 * substitutes, at each risk level the export gives (`risk_level`: low, medium
 * and high, used as they are), one bar per level for each party, parties in
 * the main chart's order (highest average score first) and members for no
 * party as their own group. From `risk-members.csv`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import { levelsShown, RISK_SOURCES } from '../summaries/risk.js';
import { singlePeriod } from './common.js';
import { groupLabel, partyGroups, prepareRisk, type RiskData } from './risk.js';

const ID = 'risk-levels';
const key = (name: string): string => viewKey(ID, name);

function build(data: RiskData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.members.length === 0) return { empty: true };
  const { text } = context;
  const groups = partyGroups(data.members);
  const labels = groups.map((g) => groupLabel(g, text));
  const levelName = (level: string): string => text(`dashboardViews.risk.levels.${level}`);
  const shown = levelsShown(data.members.map((m) => m.level));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      horizontal: true,
      labels,
      series: shown.map((level) => ({ label: levelName(level), data: groups.map((g) => g.levels[level]) })),
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: [text(key('explainer'), { count: show(context, data.members.length, 'count') }), text(key('source'))].join(' '),
    table: {
      caption: text(key('table.caption')),
      columns: [text('dashboardFramework.labels.party'), ...shown.map(levelName), text('dashboardViews.risk.members')],
      rows: groups.map((g, i) => [labels[i]!, ...shown.map((level) => g.levels[level]), g.members.length]),
      columnUnits: [null, ...shown.map(() => 'count' as const), 'count'],
    },
  };
}

/** The "members per risk level, per party" view of the Risk page. */
export const riskLevelsView: DashboardView<RiskData> = {
  id: ID,
  slug: 'risk',
  sources: { members: RISK_SOURCES.members },
  prepare: prepareRisk,
  periods: (data, context) => singlePeriod(data.members.length > 0, context.text),
  build,
};
