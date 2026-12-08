/**
 * @module Shared/RegisterPapaGlobal
 * @description Sets `globalThis.Papa` alone (U5, Step 17b). `parseCSV` in
 * `shared/data-loader.ts` reads CSVs with Papa Parse when it is there; a
 * framework view registers it before it loads its CSVs, while Chart.js is
 * still on its way (`register-chart-globals.ts`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import Papa from 'papaparse';

/** Set `globalThis.Papa`; safe to call more than once. */
export function registerPapaGlobal(): void {
  (globalThis as Record<string, unknown>).Papa = Papa;
}
