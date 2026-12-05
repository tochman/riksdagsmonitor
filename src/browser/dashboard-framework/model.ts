/**
 * @module DashboardFramework/Model
 * @description The dashboard model (U5, AC4.1.1, AC4.4.1): writes values for
 * the reader, works out each key figure's change against the previous period,
 * and resolves what a view shows for a period. The heading is the view's
 * finding, or its descriptive title when the period has no data or the view
 * has no finding to give.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { previousPeriodId } from './periods.js';
import type { DashboardView, EmptyResult, Figure, Translate, ValueUnit, ViewContext, ViewResult } from './types.js';

/** A figure whose earlier value is known (`null`: there is none). */
export interface ResolvedFigure extends Figure {
  readonly previous: number | null;
}

/** What the page shows for a period. */
export type ResolvedPeriod =
  | { readonly empty: true }
  | { readonly empty: false; readonly result: ViewResult; readonly figures: readonly ResolvedFigure[] };

const MINUS = '−';

/** The text key `dashboardViews.<camelCase view id>.<name>` of a view's texts. */
export function viewTextKey(viewId: string, name: string): string {
  const camel = viewId.replace(/-([a-z0-9])/g, (_m, letter: string) => letter.toUpperCase());
  return `dashboardViews.${camel}.${name}`;
}

function numberFormat(lang: string, unit: ValueUnit): Intl.NumberFormat {
  if (unit === 'percent') return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 });
  return new Intl.NumberFormat(lang, { maximumFractionDigits: unit === 'score' ? 1 : 0 });
}

/** A value as the reader sees it: `12,345`, `91.2%`, `33.3`. Percentages are 0–100. */
export function formatValue(value: number, unit: ValueUnit, lang: string): string {
  return numberFormat(lang, unit).format(unit === 'percent' ? value / 100 : value);
}

function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/** The change against the earlier value: `+3 points`, `−12`, no change, or no earlier period. */
export function formatChange(
  current: number,
  previous: number | null | undefined,
  unit: ValueUnit,
  text: Translate,
  lang: string,
): string {
  if (previous === null || previous === undefined) return text('dashboardFramework.change.none');
  const diff = roundTenth(current - previous);
  if (diff === 0) return text('dashboardFramework.change.same');
  const digits = unit === 'count' ? 0 : 1;
  const magnitude = new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(Math.abs(diff));
  const change = `${diff > 0 ? '+' : MINUS}${magnitude}`;
  return text(unit === 'percent' ? 'dashboardFramework.change.points' : 'dashboardFramework.change.value', { change });
}

function isEmpty(result: ViewResult | EmptyResult): result is EmptyResult {
  return result.empty === true;
}

function earlierFigures<D>(view: DashboardView<D>, data: D, periodId: string, context: ViewContext): readonly Figure[] | null {
  const previousId = previousPeriodId(periodId);
  if (previousId === null) return null;
  const previous = view.build(data, previousId, context);
  return isEmpty(previous) ? null : previous.figures;
}

/** Build a period, and fill each figure's earlier value from the previous period by key. */
export function resolvePeriod<D>(view: DashboardView<D>, data: D, periodId: string, context: ViewContext): ResolvedPeriod {
  const result = view.build(data, periodId, context);
  if (isEmpty(result)) return { empty: true };
  let earlier: readonly Figure[] | null | undefined;
  const figures = result.figures.map((figure): ResolvedFigure => {
    if (figure.previous !== undefined) return { ...figure, previous: figure.previous };
    earlier ??= earlierFigures(view, data, periodId, context);
    const match = earlier?.find((f) => f.key === figure.key);
    return { ...figure, previous: match ? match.value : null };
  });
  return { empty: false, result, figures };
}

/** The page heading: the finding, or the descriptive title when there is none. */
export function headingFor(resolved: ResolvedPeriod, title: string): string {
  if (resolved.empty) return title;
  const finding = resolved.result.finding.trim();
  return finding === '' ? title : finding;
}
