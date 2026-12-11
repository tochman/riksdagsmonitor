/**
 * @file tests/dashboard-framework/parts-fixture.ts
 * @description A fixture view with every new part of the view contract
 * (US-0106 U1): a summary, key figures, a comparison series and a drill-down,
 * over a small table of votes per party and year. Party names are
 * placeholders, as on the refined boards. Shared by the render, drill-down
 * and copy tests.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { vi } from 'vitest';

import { parseDataDates, type DataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { RenderOptions } from '../../src/browser/dashboard-framework/render.js';
import type {
  DashboardView,
  DrillBar,
  DrillItems,
  LoadResult,
  LoadedTables,
  ViewResult,
} from '../../src/browser/dashboard-framework/types.js';
import { echoText } from './helpers.js';

/** Votes per party and year; 2025 has no rows. */
export const PARTS_TABLES: LoadedTables = {
  votes: [
    { year: '2024', party: 'Party A', votes: '120', earlier: '90' },
    { year: '2024', party: 'Party B', votes: '90', earlier: '' },
  ],
};

/** The prepared file the fixture view loads; the dates file lists it. */
export const PREPARED_PATH = '/cia-data/summaries/attendance.csv';

/** The dates file the builder would write for the fixture. */
export function fixtureDates(): DataDates {
  return parseDataDates({
    files: { 'attendance.csv': { asOf: '2025-06-18', source: 'ballots.csv', rule: 'newest-record' } },
  })!;
}

/** A promise the test settles itself. */
export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** What a fixture view's build adds to, or takes from, the full result. */
export type ResultParts = Partial<Pick<ViewResult, 'summary' | 'comparison' | 'drill' | 'figures'>>;

/** The fixture view: every new part, unless `parts` replaces or removes some. */
export function partsView(
  parts: ResultParts = {},
  drillLoad: (bar: DrillBar) => Promise<DrillItems> = async () => ({ items: [] }),
): DashboardView<LoadedTables> {
  return {
    id: 'test-view',
    slug: 'parties',
    sources: { votes: { path: PREPARED_PATH } },
    periods: () => [{ id: '2024', label: '2024' }, { id: '2025', label: '2025' }],
    defaultPeriod: () => '2024',
    build: (data, period) => {
      const rows = (data.votes ?? []).filter((r) => r.year === period);
      if (rows.length === 0) return { empty: true };
      const full: ViewResult = {
        finding: `Party A cast the most votes in ${period}`,
        summary: 'Party A cast the most votes. Party B cast fewer than before.',
        figures: [{ key: 'total', label: 'Votes cast', value: 210, unit: 'count', previous: null }],
        chart: {
          type: 'bar',
          labels: rows.map((r) => r.party!),
          series: [{ label: period, data: rows.map((r) => Number(r.votes)) }],
          unit: 'count',
          horizontal: true,
          labelHeading: 'Party',
        },
        comparison: { label: '2021', data: rows.map((r) => (r.earlier ? Number(r.earlier) : null)) },
        drill: { title: 'the members behind this figure', what: 'the members', load: drillLoad },
        explainer: 'Based on two parties',
      };
      return { ...full, ...parts };
    },
  };
}

/** Render options over the fixture tables and dates, with the echo translator. */
export function partsOptions(overrides: Partial<RenderOptions> = {}): RenderOptions {
  return {
    text: echoText,
    lang: 'en',
    load: async (): Promise<LoadResult> => ({ ok: true, tables: PARTS_TABLES }),
    loadDates: async () => fixtureDates(),
    location: { href: 'https://riksdagsmonitor.com/dashboards/parties.html', search: '' },
    history: { replaceState: vi.fn() },
    ...overrides,
  };
}
