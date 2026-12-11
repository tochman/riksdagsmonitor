/**
 * @module DashboardViews/Existing/PoliticianExperience
 * @description "How experienced is the chamber?" (US-0106 U12, US11.1,
 * AC11.1.5): a "More charts" view on the Politician page, in its own
 * framework section (ADR-002). The serving members counted by whole years in
 * the Riksdag, in bands of four years: 0–3, 4–7, 8–11, 12–15 and 16 or more.
 * A member's years are their days in the Riksdag in all
 * (`total_days_served_parliament`, member export) over 365.25, rounded down;
 * a member with no days is left out. From `politician-members.csv`. It
 * replaces the old module's Chart.js experience chart.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import { POLITICIAN_SOURCES, parsePoliticianMembers } from '../summaries/politician.js';
import { singlePeriod } from './common.js';
import { bandLabel, countInBands, type Band } from './politician-documents.js';

const ID = 'politician-experience';
const key = (name: string): string => viewKey(ID, name);

/** Days in a year, on average. */
const DAYS_PER_YEAR = 365.25;

/** The bands of whole years, as drawn. */
export const YEAR_BANDS: readonly Band[] = [{ from: 0, to: 3 }, { from: 4, to: 7 }, { from: 8, to: 11 }, { from: 12, to: 15 }, { from: 16 }];

/** Whole years in the Riksdag from days. */
export function yearsOf(days: number): number {
  return Math.floor(days / DAYS_PER_YEAR);
}

/** The serving members' whole years in the Riksdag. */
export interface ExperienceData {
  readonly years: readonly number[];
}

function prepare(tables: LoadedTables): ExperienceData {
  return { years: parsePoliticianMembers(tables.members ?? []).flatMap((m) => (m.days === null ? [] : [yearsOf(m.days)])) };
}

function build(data: ExperienceData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.years.length === 0) return { empty: true };
  const { text } = context;
  const labels = YEAR_BANDS.map((band) => bandLabel(band, text, ID));
  const counts = countInBands(data.years, YEAR_BANDS);
  const members = text(key('members'));
  return {
    finding: text(key('title')),
    figures: [],
    chart: { type: 'bar', labels, series: [{ label: members, data: counts }], unit: 'count', labelHeading: text(key('years')) },
    explainer: [text(key('explainer'), { count: show(context, data.years.length, 'count') }), text(key('source'))].join(' '),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('years')), members],
      rows: labels.map((label, i) => [label, counts[i]!]),
      columnUnits: [null, 'count'],
    },
  };
}

/** The "years in the Riksdag" view of the Politician page. */
export const politicianExperienceView: DashboardView<ExperienceData> = {
  id: ID,
  slug: 'politician',
  sources: { members: POLITICIAN_SOURCES.members },
  prepare,
  periods: (data, context) => singlePeriod(data.years.length > 0, context.text),
  build,
};
