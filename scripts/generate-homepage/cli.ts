/**
 * @module Infrastructure/GenerateHomepage/Cli
 * @description Command-line runner for the homepage generator: reads the
 * CIA party summary, the ballot export (for the term label) and `news/`,
 * and rewrites the generated part of `index.html`. Exits 1 with the reason
 * when the data or the markers are missing, so the prebuild stops instead
 * of shipping a half-written homepage.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { join } from 'node:path';

import { loadBallotVotes } from '../render-lib/article-votes.js';
import { referenceDateFor } from '../generate-learn/validate.js';
import { generateHomepage } from './render.js';
import { RIKSDAG_SEATS } from './seats.js';

const ROOT = join(import.meta.dirname, '..', '..');

/** The generator's input and output paths. */
export interface HomepagePaths {
  readonly index: string;
  readonly partySummary: string;
  readonly ballots: string;
  readonly news: string;
}

/** Default input and output paths, relative to the repository root. */
export const HOMEPAGE_PATHS: HomepagePaths = {
  index: join(ROOT, 'index.html'),
  partySummary: join(ROOT, 'cia-data', 'view_riksdagen_party_summary_sample.csv'),
  ballots: join(ROOT, 'cia-data', 'view_riksdagen_committee_ballot_decision_party_summary.csv'),
  news: join(ROOT, 'news'),
};

/** Run the generator and return the exit code. */
export function runGenerateHomepage(
  today: string = new Date().toISOString().slice(0, 10),
  paths: HomepagePaths = HOMEPAGE_PATHS,
): number {
  try {
    const seatsAsOf = referenceDateFor(loadBallotVotes(paths.ballots), today).date;
    const result = generateHomepage({
      indexPath: paths.index,
      partySummaryCsv: paths.partySummary,
      newsDir: paths.news,
      today,
      seatsAsOf,
    });
    if (result.seats.excess > 0) {
      console.warn(`generate-homepage: the seat data adds up to ${result.seats.filled} seats, ${result.seats.excess} more than the ${RIKSDAG_SEATS} seats of the Riksdag; drawn as given`);
    }
    const quiet = Object.entries(result.quietWeek).filter(([, isQuiet]) => isQuiet).map(([lang]) => lang);
    console.log(`generate-homepage: wrote index.html (${result.seats.filled} seats filled, ${result.seats.vacant} vacant${quiet.length > 0 ? `; quiet week for ${quiet.join(', ')}` : ''})`);
    return 0;
  } catch (error: unknown) {
    console.error(`generate-homepage: ${(error as Error).message}`);
    return 1;
  }
}
