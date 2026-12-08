/**
 * @module DashboardViews/Existing/Common
 * @description Helpers for the view definitions of the existing dashboards
 * (U5): the single period of a view whose data has no periods, party labels
 * (members outside a party are shown as such, not as "-"), and summing CSV
 * rows by a key.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { ALL_PERIODS } from '../../dashboard-framework/periods.js';
import type { PeriodOption, Translate } from '../../dashboard-framework/types.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';

/** The CSV rows a single-source view works on. */
export interface RowsData {
  readonly rows: readonly CSVRow[];
}

/** Read the `rows` table. */
export function prepareRows(tables: Readonly<Record<string, CSVRow[]>>): RowsData {
  return { rows: tables.rows ?? [] };
}

/** The one period of a view whose data is a single snapshot; none without data. */
export function singlePeriod(hasData: boolean, text: Translate): PeriodOption[] {
  return hasData ? [{ id: ALL_PERIODS, label: text('dashboardFramework.period.current') }] : [];
}

/** `-` (members outside a party) is not a party name. */
export const NO_PARTY = '-';

/** A party code as shown, with members outside a party named as such. */
export function partyLabel(party: string, text: Translate): string {
  return party === NO_PARTY ? text('dashboardFramework.labels.noParty') : party;
}

/** Sum `valueKey` per `groupKey` over the rows, skipping blank groups and values. */
export function sumBy(rows: readonly CSVRow[], groupKey: string, valueKey: string): Map<string, number> {
  const sums = new Map<string, number>();
  for (const row of rows) {
    const group = cellText(row, groupKey);
    const value = cellNumber(row, valueKey);
    if (group === '' || value === null) continue;
    sums.set(group, (sums.get(group) ?? 0) + value);
  }
  return sums;
}

/** The rows of one year. */
export function rowsOfYear(rows: readonly CSVRow[], year: string, key = 'year'): CSVRow[] {
  return rows.filter((row) => cellText(row, key) === year);
}

/** A value rounded to one decimal. */
export function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
