/**
 * @module DashboardViews/Existing/RiskKinds
 * @description "Which warning signs are most common?" (US-0106 U17, US16.1,
 * AC16.1.5): a "More charts" view on the Risk page, in its own framework
 * section (ADR-002). The warnings recorded for serving members by the five
 * kinds the member risk export names (absence, effectiveness, discipline,
 * productivity, collaboration), most first, equal counts in the export's
 * order. The kinds do not add up to all warnings (`total_violations`); the
 * note says how many more are of a kind the export does not name, computed
 * from the data (open point 4). From `risk-members.csv`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import { RISK_KINDS, RISK_SOURCES } from '../summaries/risk.js';
import { singlePeriod } from './common.js';
import { kindTotals, prepareRisk, serving, type RiskData } from './risk.js';

const ID = 'risk-kinds';
const key = (name: string): string => viewKey(ID, name);

/** The warnings of serving members that belong to no kind the export names. */
export function unnamedWarnings(data: RiskData): number {
  const members = serving(data.members);
  const totals = kindTotals(members);
  const named = RISK_KINDS.reduce((sum, kind) => sum + totals[kind], 0);
  const all = members.reduce((sum, m) => sum + (m.total ?? 0), 0);
  return Math.max(0, all - named);
}

function unnamedNote(unnamed: number, context: ViewContext): string {
  if (unnamed === 0) return '';
  return unnamed === 1 ? context.text(key('unnamedOne')) : context.text(key('unnamed'), { count: show(context, unnamed, 'count') });
}

function build(data: RiskData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const members = serving(data.members);
  if (members.length === 0) return { empty: true };
  const { text } = context;
  const totals = kindTotals(members);
  const kinds = [...RISK_KINDS].sort((a, b) => totals[b] - totals[a]);
  const labels = kinds.map((kind) => text(`dashboardViews.risk.kinds.${kind}`));
  const counts = kinds.map((kind) => totals[kind]);
  const warnings = text(key('warnings'));
  return {
    finding: text(key('title')),
    figures: [],
    chart: { type: 'bar', labels, series: [{ label: warnings, data: counts }], unit: 'count', labelHeading: text(key('kind')) },
    explainer: [text(key('explainer')), unnamedNote(unnamedWarnings(data), context), text(key('source'))].filter(Boolean).join(' '),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('kind')), warnings],
      rows: labels.map((label, i) => [label, counts[i]!]),
      columnUnits: [null, 'count'],
    },
  };
}

/** The "warnings by kind" view of the Risk page. */
export const riskKindsView: DashboardView<RiskData> = {
  id: ID,
  slug: 'risk',
  sources: { members: RISK_SOURCES.members },
  prepare: prepareRisk,
  periods: (data, context) => singlePeriod(data.members.some((m) => m.serving), context.text),
  build,
};
