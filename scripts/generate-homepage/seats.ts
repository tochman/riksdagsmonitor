/**
 * @module Infrastructure/GenerateHomepage/Seats
 * @description Seats per party for the homepage hemicycle and seat list
 * (HomePage, U4, US2.2). Pure: rows in, a seat split out.
 *
 * The seat counts come from `cia-data/view_riksdagen_party_summary_sample.csv`,
 * column `total_active_parliament` (members holding an active Riksdag seat).
 * The plan named `currently_active_members`, but that column counts every
 * active assignment holder and adds up to more than 349 (375 in the
 * 2026-12 export); `total_active_parliament` adds up to exactly 349.
 *
 * The split always adds up to the 349 seats of the Riksdag: seats the data
 * does not fill are vacant (AC2.2.3). Seat data that adds up to more than
 * 349 is drawn as given, with no vacant seats, and its excess is reported so
 * the build can warn. It used to fail the build; the maintainer turned that
 * off on 2026-12-18, when the CIA export counted two members on leave as
 * active (Hack23/cia#9140), so new data could still be published.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../src/browser/shared/analytics/records.js';
import { CHAMBER_ORDER, INDEPENDENT_PARTY } from '../render-lib/article-votes.js';

/** The number of seats in the Riksdag. */
export const RIKSDAG_SEATS = 349;

/** The party-summary column holding each party's seats. */
export const SEAT_COLUMN = 'total_active_parliament';

/** The party code the CIA export uses for members without a party. */
export const INDEPENDENT_CODE = INDEPENDENT_PARTY;

/** The code of the vacant share. */
export const VACANT_CODE = 'vacant';

/** Parties as they sit in the chamber, from left to right. */
export const PARTY_ORDER: readonly string[] = CHAMBER_ORDER;

/** English party names; the browser translates them with the `home.parties.<code>` keys. */
export const PARTY_NAMES: Readonly<Record<string, string>> = {
  V: 'Left Party',
  S: 'Social Democrats',
  MP: 'Green Party',
  C: 'Centre Party',
  L: 'Liberals',
  KD: 'Christian Democrats',
  M: 'Moderates',
  SD: 'Sweden Democrats',
};

export type SeatKind = 'party' | 'independent' | 'vacant';

/** One party's (or the independents', or the vacant) seats. */
export interface SeatShare {
  readonly code: string;
  readonly kind: SeatKind;
  readonly seats: number;
}

/** Every share of the chamber, in seating order, adding up to {@link RIKSDAG_SEATS}, or to more when the data has more. */
export interface SeatSplit {
  readonly shares: readonly SeatShare[];
  readonly total: number;
  readonly filled: number;
  readonly vacant: number;
  /** Seats the data has beyond the chamber's; 0 when it fits. */
  readonly excess: number;
}

/** Seat data that cannot be drawn. */
export class SeatDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeatDataError';
  }
}

function seatCount(row: CsvRow, party: string): number {
  const raw = row[SEAT_COLUMN];
  const value = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isInteger(value) || value < 0) {
    throw new SeatDataError(`Party "${party}" has no valid seat count in ${SEAT_COLUMN}: "${String(raw)}"`);
  }
  return value;
}

/**
 * Seats per party code from party-summary rows. Rows without seats are left
 * out; a row with an empty party code counts as independent.
 */
export function seatsFromPartyRows(rows: readonly CsvRow[]): Map<string, number> {
  const seats = new Map<string, number>();
  for (const row of rows) {
    const party = String(row.party ?? '').trim() || INDEPENDENT_CODE;
    const count = seatCount(row, party);
    if (count > 0) seats.set(party, (seats.get(party) ?? 0) + count);
  }
  return seats;
}

function seatingRank(code: string): number {
  const index = PARTY_ORDER.indexOf(code);
  return index >= 0 ? index : PARTY_ORDER.length;
}

/**
 * Order the seats as the chamber sits: the known parties left to right, any
 * other party after them (alphabetically), then independents, then vacant.
 */
export function seatSplit(seats: ReadonlyMap<string, number>, total: number = RIKSDAG_SEATS): SeatSplit {
  const parties = [...seats.entries()]
    .filter(([code, count]) => code !== INDEPENDENT_CODE && count > 0)
    .sort(([a], [b]) => seatingRank(a) - seatingRank(b) || a.localeCompare(b))
    .map(([code, count]): SeatShare => ({ code, kind: 'party', seats: count }));
  const independents = seats.get(INDEPENDENT_CODE) ?? 0;
  const shares: SeatShare[] = independents > 0
    ? [...parties, { code: INDEPENDENT_CODE, kind: 'independent', seats: independents }]
    : parties;
  const filled = shares.reduce((sum, share) => sum + share.seats, 0);
  if (filled > total) return { shares, total: filled, filled, vacant: 0, excess: filled - total };
  const vacant = total - filled;
  if (vacant > 0) shares.push({ code: VACANT_CODE, kind: 'vacant', seats: vacant });
  return { shares, total, filled, vacant, excess: 0 };
}
