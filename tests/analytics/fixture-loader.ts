/**
 * @module Tests/Analytics/FixtureLoader
 * @description Reads a hand-built CSV fixture from `tests/fixtures/analytics/`
 * through the production `parseCSV`, so the fixtures are typed the same way
 * the real CIA files are.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import type { CSVRow } from '../../src/browser/cia/types.js';

export const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'analytics');

/** Read a fixture file as raw text. */
export function readFixture(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), 'utf8');
}

/** Read and parse a fixture CSV with the production parser. */
export function loadFixture(name: string): CSVRow[] {
  return parseCSV(readFixture(name));
}
