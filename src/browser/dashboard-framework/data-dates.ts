/**
 * @module DashboardFramework/DataDates
 * @description The data date of each prepared file (US-0106 U1, FR1.4,
 * ADR-003). The dashboard data builder writes `data-dates.json` beside the
 * summaries, with the newest record date of every file it prepares. The
 * framework loads it once per page and reads a file's date by its site path.
 * An unknown file, a file listed without a date, or a dates file that fails or
 * is not in the builder's format gives no date: the "Data as of" line is then
 * left out, and never filled with today's date.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { logger } from '../shared/logger.js';
import { loadJsonFile } from './load.js';

/** Where the builder writes the dates file, as a site path. */
export const DATA_DATES_PATH = '/cia-data/summaries/data-dates.json';

/** The folder of the prepared files the dates file lists. */
const PREPARED_PREFIX = '/cia-data/summaries/';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The dates file, reduced to what the page needs: each prepared file's date, by file name. */
export type DataDates = ReadonlyMap<string, string>;

/** Fetches the dates file's JSON; rejects when it cannot be loaded. */
export type FetchDataDates = () => Promise<unknown>;

let pending: Promise<DataDates | null> | null = null;

/** The dates by file name, or `null` when `raw` is not the builder's format. Entries without a valid date are left out. */
export function parseDataDates(raw: unknown): DataDates | null {
  const files = (raw as { files?: unknown } | null)?.files;
  if (!files || typeof files !== 'object' || Array.isArray(files)) return null;
  const dates = new Map<string, string>();
  for (const [file, entry] of Object.entries(files as Record<string, unknown>)) {
    const asOf = (entry as { asOf?: unknown } | null)?.asOf;
    if (typeof asOf === 'string' && ISO_DATE.test(asOf)) dates.set(file, asOf);
  }
  return dates;
}

/** The dates file, loaded once per page; `null` when it fails. Never rejects. */
export function loadDataDates(fetchDates: FetchDataDates = () => loadJsonFile(DATA_DATES_PATH)): Promise<DataDates | null> {
  pending ??= fetchDates().then(parseDataDates, (error: unknown) => {
    logger.warn(`Dashboard data dates: ${DATA_DATES_PATH} could not be loaded`, error);
    return null;
  });
  return pending;
}

/** The date of a prepared file in loaded dates, by its site path; `null` when unknown. */
export function dataDateFor(dates: DataDates | null, path: string): string | null {
  if (!dates || !path.startsWith(PREPARED_PREFIX)) return null;
  return dates.get(path.slice(PREPARED_PREFIX.length)) ?? null;
}

/** The newest record date of the prepared file at `path` (`YYYY-MM-DD`), or `null` when there is none to show. */
export async function readDataDate(path: string, fetchDates?: FetchDataDates): Promise<string | null> {
  return dataDateFor(await loadDataDates(fetchDates), path);
}

/** Forget the loaded dates file (tests, and a page that reloads its data). */
export function resetDataDates(): void {
  pending = null;
}

/** A data date in the page language ("June 18, 2025", "18 juni 2025"). */
export function formatDataDate(isoDate: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
}
