/**
 * @module supabase/functions/_shared/members/paths
 * @description The allow-list of members' files (unit U8, AC8.4.1). The
 * `members-file` function serves only these paths from the private bucket:
 *
 * - `forecasts.json`: the committee forecasts (US8.11);
 * - `voting-history/index.json`: the member picker (US8.6);
 * - `voting-history/<id>.json`: one member's history, where `<id>` is the
 *   numeric Riksdag person id.
 *
 * Anything else is refused before Storage is asked: `..` in any spelling,
 * absolute paths, backslashes, other prefixes, per-account files
 * (`accounts/...`) and the empty path. The query value is already decoded
 * once by `URLSearchParams`, so a second encoding (`%2e%2e`) stays literal
 * and fails the exact patterns.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export const MEMBERS_PATHS = {
  forecasts: 'forecasts.json',
  historyIndex: 'voting-history/index.json',
} as const;

/** A Riksdag person id: digits only, as in the CIA exports. */
const PERSON_ID = /^[0-9]{1,20}$/;
const HISTORY_PATH = /^voting-history\/([0-9]{1,20})\.json$/;

/** The history path of one member; throws for an id that is not a Riksdag person id. */
export function historyPath(personId: string): string {
  if (!PERSON_ID.test(personId)) throw new Error(`not a Riksdag person id: ${personId}`);
  return `voting-history/${personId}.json`;
}

/** The allowed path asked for, or `null` when it is not on the allow-list. */
export function parseMembersPath(raw: string | null): string | null {
  if (raw === null || raw === '') return null;
  if (raw === MEMBERS_PATHS.forecasts || raw === MEMBERS_PATHS.historyIndex) return raw;
  return HISTORY_PATH.test(raw) ? raw : null;
}
