/**
 * @module DashboardViews/Existing/PoliticianDocuments
 * @description "How many documents do most members write?" (US-0106 U12,
 * US11.1, AC11.1.5): a "More charts" view on the Politician page, in its own
 * framework section (ADR-002). The serving members counted in fixed bands of
 * documents written in the last year: 0, 1–9, 10–24, 25–49, 50–99 and 100 or
 * more. The framework has no histogram, so the bands are bars over their
 * labels, in band order. From `politician-members.csv` (the member export's
 * `documents_last_year`); a member with no count is left out.
 *
 * {@link countInBands} also serves the experience chart.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, Translate, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import { POLITICIAN_SOURCES, parsePoliticianMembers, type PoliticianMember } from '../summaries/politician.js';
import { singlePeriod } from './common.js';

const ID = 'politician-documents';
const key = (name: string): string => viewKey(ID, name);

/** A band of whole values: from `from` up to and including `to`; no `to` for the open top band. */
export interface Band {
  readonly from: number;
  readonly to?: number;
}

/** The document bands, as drawn. */
export const DOCUMENT_BANDS: readonly Band[] = [
  { from: 0, to: 0 }, { from: 1, to: 9 }, { from: 10, to: 24 }, { from: 25, to: 49 }, { from: 50, to: 99 }, { from: 100 },
];

/** How many of `values` fall in each band, in band order. */
export function countInBands(values: readonly number[], bands: readonly Band[]): number[] {
  return bands.map((band) => values.filter((v) => v >= band.from && (band.to === undefined || v <= band.to)).length);
}

/** A band's label from the view's `band`, `bandOne` and `bandUp` texts. */
export function bandLabel(band: Band, text: Translate, viewId: string): string {
  if (band.to === undefined) return text(viewKey(viewId, 'bandUp'), { from: band.from });
  if (band.to === band.from) return text(viewKey(viewId, 'bandOne'), { from: band.from });
  return text(viewKey(viewId, 'band'), { from: band.from, to: band.to });
}

/** The serving members' documents last year. */
export interface DocumentsData {
  readonly counts: readonly number[];
}

function prepare(tables: LoadedTables): DocumentsData {
  const members: PoliticianMember[] = parsePoliticianMembers(tables.members ?? []);
  return { counts: members.flatMap((m) => (m.documentsLastYear === null ? [] : [m.documentsLastYear])) };
}

function build(data: DocumentsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.counts.length === 0) return { empty: true };
  const { text } = context;
  const labels = DOCUMENT_BANDS.map((band) => bandLabel(band, text, ID));
  const counts = countInBands(data.counts, DOCUMENT_BANDS);
  const members = text(key('members'));
  return {
    finding: text(key('title')),
    figures: [],
    chart: { type: 'bar', labels, series: [{ label: members, data: counts }], unit: 'count', labelHeading: text(key('documents')) },
    explainer: [text(key('explainer'), { count: show(context, data.counts.length, 'count') }), text(key('source'))].join(' '),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('documents')), members],
      rows: labels.map((label, i) => [label, counts[i]!]),
      columnUnits: [null, 'count'],
    },
  };
}

/** The "documents per member" view of the Politician page. */
export const politicianDocumentsView: DashboardView<DocumentsData> = {
  id: ID,
  slug: 'politician',
  sources: { members: POLITICIAN_SOURCES.members },
  prepare,
  periods: (data, context) => singlePeriod(data.counts.length > 0, context.text),
  build,
};
