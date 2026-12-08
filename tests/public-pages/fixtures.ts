/**
 * @module Tests/PublicPages/Fixtures
 * @description Paths and readers for the U4 fixtures in
 * `tests/fixtures/public-pages/`. CSV fixtures go through the production
 * `parseCSV`, so they are typed the same way the real CIA files are.
 */
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import type { CSVRow } from '../../src/browser/cia/types.js';

export const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'public-pages');
export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A fixture file's path. */
export function fixturePath(...parts: string[]): string {
  return join(FIXTURE_DIR, ...parts);
}

/** Read and parse a fixture CSV with the production parser. */
export function loadCsvFixture(name: string): CSVRow[] {
  return parseCSV(readFileSync(fixturePath(name), 'utf8'));
}

/** A real in-memory Storage; `tests/setup.ts` replaces `sessionStorage` with a no-op mock. */
export function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

/**
 * A fresh temporary directory for a generator to write into, under the
 * git-ignored `builds/tmp/` so test output stays inside the project.
 */
export function tempDir(prefix: string): string {
  const base = join(REPO_ROOT, 'builds', 'tmp');
  mkdirSync(base, { recursive: true });
  return mkdtempSync(join(base, `u4-${prefix}-`));
}
