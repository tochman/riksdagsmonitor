/**
 * @module Scripts/BuildDashboardSummaries/Discover
 * @description Finds the dashboard data builder's modules by file pattern
 * (US-0106 U1, ADR-005): every kebab-case `.ts` or `.js` file in `modules/`
 * that exports a `summaryModule`. Adding a dashboard's module adds its files
 * to the build without editing the builder. `SUMMARY_MODULES` holds the
 * modules of this repository's own `modules/` folder, found once when this
 * file is first imported.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { DashboardSummaryBuildError, type SummaryModule } from './module-api.js';

/** A module file: kebab-case name, `.ts` or `.js` (no `.d.ts`, no tests). */
const MODULE_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:ts|js)$/;

/** This repository's module folder. */
export const MODULES_DIR = join(dirname(fileURLToPath(import.meta.url)), 'modules');

function isSummaryModule(value: unknown): value is SummaryModule {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { id?: unknown; build?: unknown };
  return typeof candidate.id === 'string' && typeof candidate.build === 'function';
}

/** The modules in `dir`, in file-name order; a module file without a valid `summaryModule` fails the build. */
export async function loadSummaryModules(dir: string): Promise<SummaryModule[]> {
  const files = readdirSync(dir).filter((name) => MODULE_FILE.test(name)).sort();
  const modules: SummaryModule[] = [];
  for (const name of files) {
    const loaded = (await import(pathToFileURL(join(dir, name)).href)) as { summaryModule?: unknown };
    if (!isSummaryModule(loaded.summaryModule)) {
      throw new DashboardSummaryBuildError(`${name}: a builder module must export summaryModule with an id and build()`);
    }
    modules.push(loaded.summaryModule);
  }
  return modules;
}

/** The modules of this repository's `modules/` folder. */
export const SUMMARY_MODULES: readonly SummaryModule[] = await loadSummaryModules(MODULES_DIR);
