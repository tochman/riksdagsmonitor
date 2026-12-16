/**
 * @module scripts/newsroom/collect/election-sources
 * @description The val.se result files and the formation searches of an
 * election run (US-0208, U2: BR4.1, BR4.2). At most 3 addresses are
 * configured, all on the allow-list (checked by `hosts.contract.test.ts`).
 */

/** The final result of the Riksdag election of 2026: the data behind {@link VALSE_PAGE_URL}. */
export const VALSE_RESULT_URL = 'https://resultat.val.se/data/resultat/val2026/RD_S.json';
/** The page with the same result, for readers. */
export const VALSE_PAGE_URL = 'https://resultat.val.se/val2026/RD?r=S';

/** The val.se files fetched on an election run, at most 3. */
export const VALSE_URLS: readonly string[] = [VALSE_RESULT_URL];

/** At most this many val.se files are fetched. */
export const VALSE_URLS_MAX = 3;

/**
 * Free-text searches in the chamber records (`prot`) since election day for
 * the government formation: the speaker's proposals and the votes on them,
 * and the government's statement. The quotation marks keep the words
 * together; without them almost every record is found. Checked against the
 * records of September to December 2026.
 */
export const FORMATION_QUERIES: readonly string[] = [
  '"förslag till statsminister"',
  'regeringsförklaring',
];

/** The search for the chamber's decision on the state budget; only a few records hold this word. */
export const BUDGET_DECISION_QUERY = '"Rambeslutet"';

/** The doktyp searched for the formation documents. */
export const FORMATION_DOKTYP = 'prot';

/** Rows kept per formation search; the newest come first, and the first vote must not be lost. */
export const FORMATION_ROWS_PER_QUERY = 30;
