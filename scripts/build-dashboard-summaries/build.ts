/**
 * @module Scripts/BuildDashboardSummaries/Build
 * @description The dashboard data builder (DashboardDataBuilder; U5 Step
 * 17a/17b, US-0106 U1). It runs every builder module (one per prepared file,
 * found in `modules/` by file pattern), reading each CIA export once, then
 * writes the prepared files and `data-dates.json`, the newest record date of
 * every prepared file (FR1.4, ADR-003).
 *
 * All or nothing: every file is built and checked before anything is written.
 * A missing, unreadable or empty source, a summary with no rows, or a
 * prepared file over 1 MB (NFR4) fails the step with the file named and
 * leaves the previous files, dates file included, as they were. The files are
 * written to temporary names first and only then moved into place.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { SUMMARY_MODULES } from './discover.js';
import { DashboardSummaryBuildError, type DataDate, type PreparedFile, type SummaryModule } from './module-api.js';
import { createModuleContext } from './sources.js';

/** The dates file, written beside the prepared files. */
export const DATA_DATES_FILE = 'data-dates.json';

/** No prepared file a page fetches may be larger than this (NFR4). */
export const MAX_PREPARED_BYTES = 1_048_576;

/** The dates file's format: one entry per prepared file, by file name. */
export interface DataDatesFile {
  readonly files: Readonly<Record<string, DataDate>>;
}

/** Where the step reads from and writes to, and where it reports. */
export interface BuildDashboardSummariesOptions {
  readonly ciaDir: string;
  readonly outDir: string;
  readonly log?: { info: (message: string) => void; error: (message: string) => void };
  /** The modules to run; defaults to the ones in `modules/`. */
  readonly modules?: readonly SummaryModule[];
  /** The build time, only to tell whether a year has ended; defaults to now. */
  readonly now?: Date;
  /** When a CIA export was last refreshed (rule `export-refreshed`, US-0106 U8); defaults to its last commit date. */
  readonly refreshed?: (file: string) => string | null;
}

/** One written summary. */
export interface WrittenSummary {
  readonly file: string;
  readonly rows: number;
  readonly bytes: number;
}

interface CheckedFile extends PreparedFile {
  readonly bytes: number;
}

function checkPrepared(prepared: readonly PreparedFile[]): CheckedFile[] {
  const seen = new Set<string>();
  return prepared.map((file) => {
    if (seen.has(file.file) || file.file === DATA_DATES_FILE) {
      throw new DashboardSummaryBuildError(`${file.file}: written by more than one module`);
    }
    seen.add(file.file);
    const bytes = Buffer.byteLength(file.content, 'utf8');
    if (bytes > MAX_PREPARED_BYTES) {
      throw new DashboardSummaryBuildError(
        `${file.file}: ${bytes} bytes is over the ${MAX_PREPARED_BYTES} byte (1 MB) limit for a prepared file`);
    }
    return { ...file, bytes };
  });
}

/** The dates file's content, keys sorted so the same data always gives the same file. */
export function dataDatesJson(files: readonly PreparedFile[]): string {
  const entries = [...files].sort((a, b) => a.file.localeCompare(b.file)).map((f) => [f.file, f.date] as const);
  const content: DataDatesFile = { files: Object.fromEntries(entries) };
  return `${JSON.stringify(content, null, 2)}\n`;
}

/** Write every file to a temporary name, then move them all into place. */
function writeAllOrNothing(outDir: string, files: readonly (readonly [string, string])[]): void {
  mkdirSync(outDir, { recursive: true });
  const temporary: string[] = [];
  try {
    for (const [name, content] of files) {
      const tmp = join(outDir, `${name}.tmp`);
      writeFileSync(tmp, content, 'utf8');
      temporary.push(tmp);
    }
  } catch (error) {
    for (const tmp of temporary) rmSync(tmp, { force: true });
    throw error;
  }
  for (const [name] of files) renameSync(join(outDir, `${name}.tmp`), join(outDir, name));
}

/** Build every prepared file from `options.ciaDir` and write them to `options.outDir`. Throws `DashboardSummaryBuildError`. */
export function buildDashboardSummaries(options: BuildDashboardSummariesOptions): WrittenSummary[] {
  const modules = options.modules ?? SUMMARY_MODULES;
  const context = createModuleContext(options.ciaDir, options.now ?? new Date(), options.refreshed);
  const prepared = checkPrepared(modules.flatMap((module) => module.build(context)));
  writeAllOrNothing(options.outDir, [
    ...prepared.map((file) => [file.file, file.content] as const),
    [DATA_DATES_FILE, dataDatesJson(prepared)] as const,
  ]);
  return prepared.map((file) => ({ file: file.file, rows: file.rows, bytes: file.bytes }));
}
