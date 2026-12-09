/**
 * @module DashboardFramework/Types
 * @description The contract between a dashboard view and the shared dashboard
 * framework (DashboardFramework, U5). A view names the CSV files it loads,
 * the periods its data supports, and builds, for one period, the finding, the
 * key figures, the main chart, the "What this shows" text and the table. The
 * framework does the rest: layout, period control, charts, tables, the CSV
 * download, and the missing-data and load-failure states (US4.1–US4.4).
 *
 * US-0106 U1 adds optional parts: the "In short" summary, a comparison
 * series, a drill-down, figures with no value ("n/a" with a reason) and the
 * page slug for the citation. A view that sets none renders as before.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CSVRow } from '../shared/types.js';

/** Translate a key with optional values, like i18next's `t`. */
export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

/** One CSV file a view loads. */
export interface CsvSource {
  /** Site path, also the download link (for example `/cia-data/party/x.csv`). */
  readonly path: string;
  /** Path in the CIA repository, for the GitHub fallback when the local file fails. */
  readonly repoPath?: string;
}

/** The rows of every CSV a view loaded, by the source's key. */
export type LoadedTables = Readonly<Record<string, CSVRow[]>>;

/** What the loader returns: the tables, or why they could not be loaded. It never throws. */
export type LoadResult =
  | { readonly ok: true; readonly tables: LoadedTables }
  | { readonly ok: false; readonly reason: string; readonly file: string };

/** A period a view offers in the period control. */
export interface PeriodOption {
  /** Stable id, used in `?period=` (for example `2024`, `session:2024/25`). */
  readonly id: string;
  /** What the control shows. */
  readonly label: string;
}

/** How a value is written. Percentages are 0–100. */
export type ValueUnit = 'count' | 'percent' | 'score';

/** A key figure. Its change is worked out against the previous period's figure with the same key. */
export interface Figure {
  readonly key: string;
  readonly label: string;
  /**
   * The value; `null` when it cannot be worked out (a zero or empty
   * denominator), shown as "n/a" with {@link Figure.reason}, never as 0 (FR2.4).
   */
  readonly value: number | null;
  readonly unit: ValueUnit;
  /** The value to compare with. `undefined`: take it from the previous period; `null`: there is none. */
  readonly previous?: number | null;
  /** Text key of why the figure has no value; a general reason when not given (US-0106). */
  readonly reason?: string;
}

/**
 * A comparison series for the main chart (US-0106, FR1.7): one value per
 * chart label, drawn as a thin bar under each main bar and stated in words.
 * `null` is a gap, never a zero.
 */
export interface ComparisonSeries {
  /** What the series is (for example "2021" or "Last term"). */
  readonly label: string;
  readonly data: readonly (number | null)[];
}

/** One item behind a bar: a member, a vote, a document or a cause. */
export interface DrillItem {
  readonly name: string;
  readonly detail: string;
  /** Only when the destination page exists; otherwise the item is plain text (FR6.5). */
  readonly href?: string;
}

/** The items behind one bar, from a file prepared at build time (NFR4). */
export interface DrillItems {
  readonly items: readonly DrillItem[];
  /** The count or explanation line above the items. */
  readonly more?: string;
  /** Why nothing is behind the value, when there are no items. */
  readonly why?: string;
}

/** The bar a reader picked. */
export interface DrillBar {
  /** Position in the chart's labels. */
  readonly index: number;
  readonly label: string;
}

/** A drill-down from the main chart (US-0106, FR1.5): every bar opens a panel of the items behind it. */
export interface DrillSpec {
  /** What the panel lists, after the bar's name: "<bar>: <title>". */
  readonly title: string;
  /** What is listed, for the hint and the loading line ("the members"). */
  readonly what: string;
  /** Loads the items behind a bar. A rejection shows the panel's failed state, never the chart's. */
  readonly load: (bar: DrillBar) => Promise<DrillItems>;
  /** The link to the full list under the items. */
  readonly link?: { readonly text: string; readonly href: string };
}

/** One series of the main chart. `null` is a gap, never a zero. */
export interface ChartSeries {
  readonly label: string;
  readonly data: readonly (number | null)[];
}

/** The main chart, independent of the chart library. */
export interface ChartSpec {
  readonly type: 'bar' | 'line';
  readonly labels: readonly string[];
  readonly series: readonly ChartSeries[];
  readonly unit: ValueUnit;
  /** Bars drawn sideways, for long category names. */
  readonly horizontal?: boolean;
  /**
   * Draw a bar chart as value bars, with the exact value beside every bar,
   * even without a comparison or drill-down: for a free bar chart (US-0106
   * U4, FR1.7). A chart that does not set it draws as before.
   */
  readonly valuesBesideBars?: boolean;
  /**
   * A short text beside each value bar's value, one per label ("yes 141,
   * no 140" on Close votes; US-0106 U5, FR1.7). Part of the row's text, so it
   * is read out with the value; a missing or empty one is left out. Only
   * value bars draw it.
   */
  readonly details?: readonly string[];
  /** Heading of the label column in the table (for example "Party"). */
  readonly labelHeading: string;
}

/** A table cell: text, a number, or a link. */
export type TableCell = string | number | { readonly text: string; readonly href: string };

/** A table: column headings and rows of cells. */
export interface TableSpec {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly TableCell[])[];
  /** Unit of the numeric cells, for formatting. */
  readonly unit?: ValueUnit;
  /** A unit per column, where columns differ; overrides `unit`. */
  readonly columnUnits?: readonly (ValueUnit | null)[];
}

/** What a view builds for one period. */
export interface ViewResult {
  readonly empty?: false;
  /** A sentence built from the numbers, shown as the page heading. */
  readonly finding: string;
  /**
   * The "In short" box (US-0106, FR1.2): two or three sentences on what the
   * dashboard shows now. Subscriber views set it; with it the key figures get
   * Copy, the data-date line and the citation line (FR1.3).
   */
  readonly summary?: string;
  readonly figures: readonly Figure[];
  readonly chart: ChartSpec;
  /** A comparison series for the main chart, drawn as a thin bar under each bar (US-0106). */
  readonly comparison?: ComparisonSeries;
  /** A drill-down from the main chart's bars (US-0106, FR1.5). */
  readonly drill?: DrillSpec;
  /** "What this shows": what the figures mean and how many votes or matters they rest on. */
  readonly explainer: string;
  /** The table under the chart; defaults to every value of the chart. */
  readonly table?: TableSpec;
  /** Extra controls under the table (the attendance member lookup). */
  readonly extra?: (host: HTMLElement) => void;
}

/** A period with no data. */
export interface EmptyResult {
  readonly empty: true;
}

/** What a view needs to write its texts: the translator and the interface language. */
export interface ViewContext {
  readonly text: Translate;
  /** BCP-47 language for number formatting (for example `en`, `sv`). */
  readonly lang: string;
}

/** One dashboard's definition (the DashboardView entity: viewId, finding, csvPath, period). */
export interface DashboardView<D = LoadedTables> {
  /** The view id (kebab-case); its texts live under `dashboardViews.<camelCase id>`. */
  readonly id: string;
  /** The dashboard page's slug, for the citation and copy URL; defaults to the id (US-0106). */
  readonly slug?: string;
  /** The CSV files, by key. The first one is the download. */
  readonly sources: Readonly<Record<string, CsvSource>>;
  /**
   * The full export a summary source was built from (Step 17a). "What this
   * shows" links it, so the reader can still download every row.
   */
  readonly fullSource?: CsvSource;
  /** Turn the loaded tables into the data `periods` and `build` read. Defaults to the tables. */
  readonly prepare?: (tables: LoadedTables) => D;
  /** The periods the data supports, oldest first. */
  readonly periods: (data: D, context: ViewContext) => readonly PeriodOption[];
  /** The period shown first; defaults to the newest. */
  readonly defaultPeriod?: (options: readonly PeriodOption[]) => string | undefined;
  /**
   * Text key of the period control's visible name, for a view whose choices
   * are not periods ("Measure" on Pre-election, US-0106 U14); "Period" when not set.
   */
  readonly periodLabel?: string;
  /** Everything the page shows for one period. */
  readonly build: (data: D, periodId: string, context: ViewContext) => ViewResult | EmptyResult;
}
