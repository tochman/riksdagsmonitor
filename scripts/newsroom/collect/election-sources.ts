/**
 * @module scripts/newsroom/collect/election-sources
 * @description The val.se result files and the formation searches of an
 * election run (US-0208, U2: BR4.1, BR4.2).
 *
 * TODO(US-0208): set the val.se addresses of the 2026 Riksdag result files.
 * val.se publishes them only after the count, so their paths are not known
 * while this is built. Until they are set, an election run records the
 * `valse` source as failed and goes on, which BR4.1 allows; the run is not
 * hidden as a success. At most 3 addresses are configured, all on the
 * allow-list (checked by `hosts.contract.test.ts`).
 */

/** The val.se files fetched on an election run, at most 3. */
export const VALSE_URLS: readonly string[] = [];

/** At most this many val.se files are fetched. */
export const VALSE_URLS_MAX = 3;

/**
 * Free-text searches in the chamber records (`prot`) since election day for
 * the government formation: the speaker's proposal, the prime minister vote
 * and the government statement.
 *
 * TODO(US-0208): check these terms against the first records of the new
 * Riksdag, once they are published.
 */
export const FORMATION_QUERIES: readonly string[] = [
  'talmannens förslag till statsminister',
  'statsministeromröstning',
  'regeringsförklaring',
];

/** The doktyp searched for the formation documents. */
export const FORMATION_DOKTYP = 'prot';

/** Rows kept per formation search. */
export const FORMATION_ROWS_PER_QUERY = 5;
