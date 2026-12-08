/**
 * @module DashboardFramework
 * @description Public surface of the shared dashboard framework (U5): every
 * dashboard page shows, in order, a finding heading, a period control, key
 * figures with their change, the main chart with "What this shows", a table of
 * every value and a free CSV download, with clear missing-data and
 * load-failure states (US4.1–US4.4, US1.7). US-0106 U1 adds the optional
 * parts a view can give: "In short", key figures with Copy and a citation,
 * the data date, a comparison series and a drill-down panel.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export { mountDashboard } from './mount.js';
export { renderDashboard, renderTable } from './render.js';
export type { DashboardHandle, RenderOptions } from './render.js';
export { applyPatterns, chartTable, seriesStyle, valueLabelsPlugin } from './chart.js';
export { loadTables } from './load.js';
export { formatDataDate, readDataDate } from './data-dates.js';
export { figureDisplay, percentOf } from './model.js';
export { citationText, dashboardUrl, figureCopyText } from './parts.js';

export type {
  ChartSeries,
  ChartSpec,
  ComparisonSeries,
  CsvSource,
  DashboardView,
  DrillBar,
  DrillItem,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadedTables,
  LoadResult,
  PeriodOption,
  TableCell,
  TableSpec,
  Translate,
  ValueUnit,
  ViewContext,
  ViewResult,
} from './types.js';
