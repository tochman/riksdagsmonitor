/**
 * @module DashboardFramework/Load
 * @description Loads a view's CSV files for the dashboard framework (U5,
 * US4.3, US4.4). Each file goes through the shared `loadCSV`
 * (`shared/data-loader.ts`): the local path first, then the CIA repository on
 * GitHub when the view names one. The result is the tables or the file that
 * failed; the loader never throws into the page, and a failure is logged with
 * the file's name. The download link uses the same path the view loaded.
 * US-0106 U1 adds {@link loadJsonFile}, used for the shared `data-dates.json`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createDataSource, loadCSV, loadJSON } from '../shared/data-loader.js';
import { logger } from '../shared/logger.js';
import type { CsvSource, LoadResult } from './types.js';

/** Loader settings, replaceable in tests. */
export interface LoadOptions {
  /** Attempts per URL before moving on; the page's Try again button covers the rest. */
  readonly retries?: number;
  /** Where a failure is reported; defaults to the shared logger. */
  readonly warn?: (message: string, error: unknown) => void;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Load every source of a view; `ok:false` names the first file that failed. */
export async function loadTables(
  sources: Readonly<Record<string, CsvSource>>,
  options: LoadOptions = {},
): Promise<LoadResult> {
  const retries = options.retries ?? 1;
  const warn = options.warn ?? ((message: string, error: unknown) => logger.warn(message, error));
  const entries = Object.entries(sources);
  const settled = await Promise.allSettled(
    entries.map(([, source]) =>
      loadCSV(createDataSource(source.path, source.repoPath), { retries, retryBackoff: 0 })),
  );

  const failed = settled.findIndex((outcome) => outcome.status === 'rejected');
  if (failed >= 0) {
    const file = entries[failed]![1].path;
    const cause = (settled[failed] as PromiseRejectedResult).reason;
    const reason = `Could not load ${file}: ${describeError(cause)}`;
    warn(`Dashboard data: ${reason}`, cause);
    return { ok: false, reason, file };
  }

  const tables = Object.fromEntries(entries.map(([key], i) => {
    const outcome = settled[i] as PromiseFulfilledResult<Awaited<ReturnType<typeof loadCSV>>>;
    return [key, outcome.value];
  }));
  return { ok: true, tables };
}

/**
 * Fetch a JSON file of this site, such as the dates file (US-0106 U1). It
 * rejects when the file cannot be loaded or read; the caller decides what a
 * failure means.
 */
export async function loadJsonFile(path: string, options: LoadOptions = {}): Promise<unknown> {
  return loadJSON<unknown>(createDataSource(path), { retries: options.retries ?? 1, retryBackoff: 0 });
}

/** The CSV the download link offers: the first file the view loads. */
export function downloadPath(sources: Readonly<Record<string, CsvSource>>): string {
  return Object.values(sources)[0]?.path ?? '';
}
