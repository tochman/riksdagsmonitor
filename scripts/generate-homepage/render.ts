/**
 * @module Infrastructure/GenerateHomepage/Render
 * @description Writes the homepage (HomePage, U4). `index.html` stays a
 * hand-maintained page for its `<head>` and frame; the generator owns only
 * what sits between the {@link HOME_START} and {@link HOME_END} markers,
 * which it rebuilds from the seat data and the news articles on every
 * prebuild. The frame normaliser (`normalize-static-html-chrome`) rewrites
 * only the header and footer, so the two never overlap.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync, writeFileSync } from 'node:fs';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import { termFor } from '../../src/browser/shared/analytics/periods.js';
import { scanNewsArticles } from '../generate-news-indexes/helpers/path-utils.js';
import { renderHomeMain } from './sections.js';
import { seatsFromPartyRows, seatSplit, type SeatSplit } from './seats.js';
import { thisWeekByLanguage, type ThisWeekLanguage } from './this-week.js';

/** The marker before the generated homepage `<main>`. */
export const HOME_START = '<!-- rm-home:start (written by scripts/generate-homepage.ts; edits here are overwritten) -->';
/** The marker after it. */
export const HOME_END = '<!-- rm-home:end -->';

const START_RE = /<!-- rm-home:start\b[^>]*-->/;

/** The homepage cannot be written. */
export class HomepageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HomepageError';
  }
}

/**
 * Put `main` between the markers in `html`. Throws {@link HomepageError}
 * naming `file` when either marker is missing.
 */
export function replaceHomeMain(html: string, main: string, file: string): string {
  const start = START_RE.exec(html);
  const end = html.indexOf(HOME_END);
  if (!start || end < start.index) {
    throw new HomepageError(`${file} has no ${HOME_START.slice(0, 18)}… and ${HOME_END} markers around the homepage <main>`);
  }
  return `${html.slice(0, start.index)}${HOME_START}\n${main}\n${html.slice(end)}`;
}

/** Where the generator reads and writes. */
export interface GenerateHomepageOptions {
  readonly indexPath: string;
  readonly partySummaryCsv: string;
  readonly newsDir: string;
  /** ISO date that "this week" ends on. */
  readonly today: string;
  /**
   * A date in the term the seat data describes, for the seat list's term
   * label. The CIA party summary carries no snapshot date, so the CLI passes
   * the newest vote in the ballot export; defaults to `today`.
   */
  readonly seatsAsOf?: string;
}

/** What was written, for the CLI's log line. */
export interface GenerateHomepageResult {
  readonly seats: SeatSplit;
  readonly quietWeek: Readonly<Record<ThisWeekLanguage, boolean>>;
}

function readText(file: string, what: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error: unknown) {
    throw new HomepageError(`Cannot read the ${what} ${file}: ${(error as Error).message}`);
  }
}

/** The term label (`2022–2026`) for a date, or an empty string when none is known. */
function termLabel(date: string): string {
  const term = termFor(date);
  return term ? term.id : '';
}

/** Rebuild the homepage `<main>` in `indexPath` from the seat data and the news articles. */
export function generateHomepage(opts: GenerateHomepageOptions): GenerateHomepageResult {
  const seats = seatSplit(seatsFromPartyRows(parseCSV(readText(opts.partySummaryCsv, 'party summary'))));
  const thisWeek = thisWeekByLanguage(scanNewsArticles(opts.newsDir), opts.today);
  const main = renderHomeMain({ seats, term: termLabel(opts.seatsAsOf ?? opts.today), thisWeek });
  const html = replaceHomeMain(readText(opts.indexPath, 'homepage'), main, opts.indexPath);
  writeFileSync(opts.indexPath, html);
  return { seats, quietWeek: { en: thisWeek.en.quietWeek, sv: thisWeek.sv.quietWeek } };
}
