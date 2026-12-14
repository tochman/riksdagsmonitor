/**
 * @module scripts/newsroom/collect/result-summary
 * @description Parses a val.se result file into one row per party (BR4.1).
 * val.se publishes the 2026 result files only after the count, so their
 * exact layout is not known yet: the parser reads the field names of the
 * 2022 files in Swedish and English and reports anything else as
 * unparsable, which makes the `valse` source fail without crashing collect.
 * TODO(US-0208): pin the field names to the published 2026 files.
 */

import { isRecord } from '../bundle/guards.js';
import { ELECTION_DAY, type PartyResult, type ResultSummary } from '../bundle/types.js';

/** The result of parsing a val.se file. */
export type ParseResult = { ok: true; summary: ResultSummary } | { ok: false; reason: 'unparsable' };

const LIST_KEYS = ['parties', 'partier', 'partiRoster', 'resultat'];
const PARTY_KEYS = ['party', 'parti', 'partiforkortning', 'partikod', 'partibeteckning'];
const SHARE_KEYS = ['voteShare', 'andelRoster', 'andel', 'procent'];
const SEAT_KEYS = ['seats', 'mandat', 'antalMandat'];
const CHANGE_KEYS = ['seatChange', 'mandatForandring', 'forandringMandat'];

function firstValue(row: Record<string, unknown>, keys: readonly string[]): unknown {
  const key = keys.find((name) => row[name] !== undefined);
  return key === undefined ? undefined : row[key];
}

function toNumber(value: unknown): number | undefined {
  const text = typeof value === 'string' ? value.trim().replace(',', '.') : value;
  const number = typeof text === 'number' ? text : typeof text === 'string' && text !== '' ? Number(text) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
}

function toPartyResult(value: unknown): PartyResult | undefined {
  if (!isRecord(value)) return undefined;
  const party = firstValue(value, PARTY_KEYS);
  const voteShare = toNumber(firstValue(value, SHARE_KEYS));
  const seats = toNumber(firstValue(value, SEAT_KEYS));
  const seatChange = toNumber(firstValue(value, CHANGE_KEYS));
  if (typeof party !== 'string' || party === '' || voteShare === undefined || seats === undefined || seatChange === undefined) {
    return undefined;
  }
  if (voteShare < 0 || !Number.isInteger(seats) || seats < 0 || !Number.isInteger(seatChange)) return undefined;
  return { party, voteShare, seats, seatChange };
}

function partyList(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return undefined;
  const key = LIST_KEYS.find((name) => Array.isArray(value[name]));
  return key === undefined ? undefined : (value[key] as unknown[]);
}

function electionDayOf(value: unknown): string {
  const day = isRecord(value) ? value.valdag ?? value.electionDay : undefined;
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ELECTION_DAY;
}

function parseJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return undefined;
  }
}

/** Parses a downloaded val.se file; `sourceFile` is its path in the run folder. */
export function parseResultSummary(bytes: Uint8Array, sourceFile: string): ParseResult {
  const value = parseJson(bytes);
  const list = partyList(value);
  if (list === undefined || list.length === 0) return { ok: false, reason: 'unparsable' };
  const parties = list.map(toPartyResult);
  if (parties.some((row) => row === undefined)) return { ok: false, reason: 'unparsable' };
  return {
    ok: true,
    summary: { bundleVersion: 1, electionDay: electionDayOf(value), parties: parties as PartyResult[], sourceFile },
  };
}
