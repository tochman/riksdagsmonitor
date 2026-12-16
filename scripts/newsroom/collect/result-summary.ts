/**
 * @module scripts/newsroom/collect/result-summary
 * @description Parses a val.se result file into one row per party (BR4.1).
 * The final result of 2026 has the votes and the seats in two lists, joined
 * here by party code. Simple lists with the field names of the 2022 files are
 * read too. Anything else, a preliminary count included, is unparsable, which
 * makes the `valse` source fail without crashing collect.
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

function partyCode(row: unknown): string | undefined {
  return isRecord(row) && typeof row.partikod === 'string' && row.partikod !== '' ? row.partikod : undefined;
}

/** The final result of 2026: every party with seats, with its votes. */
function parseFinalResult(value: Record<string, unknown>, seatRows: readonly unknown[], sourceFile: string): ParseResult {
  const votes = isRecord(value.rosterPaverkaMandat) ? value.rosterPaverkaMandat.partiroster : undefined;
  if (value.rakningstillfalle !== 'slutlig' || value.test === true || !Array.isArray(votes)) return { ok: false, reason: 'unparsable' };
  const parties = seatRows.map((seats): PartyResult | undefined => {
    const code = partyCode(seats);
    const vote: unknown = code === undefined ? undefined : votes.find((row: unknown) => partyCode(row) === code);
    if (!isRecord(seats) || !isRecord(vote)) return undefined;
    const party = toPartyResult({ parti: seats.partiforkortning, andelRoster: vote.andelRoster, mandat: seats.antalMandat, mandatForandring: seats.forandringAntalMandat });
    const voteShareChange = toNumber(vote.forandringAndelRoster);
    return party === undefined || voteShareChange === undefined ? party : { ...party, voteShareChange };
  });
  if (parties.length === 0 || parties.some((row) => row === undefined)) return { ok: false, reason: 'unparsable' };
  const turnout = toNumber(typeof value.valdeltagande === 'string' ? value.valdeltagande.replace('%', '') : undefined);
  const turnoutChange = toNumber(value.forandringValdeltagande);
  return {
    ok: true,
    summary: {
      bundleVersion: 1,
      electionDay: electionDayOf({ valdag: value.valdatum }),
      parties: parties as PartyResult[],
      ...(turnout === undefined ? {} : { turnout }),
      ...(turnoutChange === undefined ? {} : { turnoutChange }),
      sourceFile,
    },
  };
}

/** Parses a downloaded val.se file; `sourceFile` is its path in the run folder. */
export function parseResultSummary(bytes: Uint8Array, sourceFile: string): ParseResult {
  const value = parseJson(bytes);
  if (isRecord(value) && Array.isArray(value.partiMandat)) return parseFinalResult(value, value.partiMandat, sourceFile);
  const list = partyList(value);
  if (list === undefined || list.length === 0) return { ok: false, reason: 'unparsable' };
  const parties = list.map(toPartyResult);
  if (parties.some((row) => row === undefined)) return { ok: false, reason: 'unparsable' };
  return {
    ok: true,
    summary: { bundleVersion: 1, electionDay: electionDayOf(value), parties: parties as PartyResult[], sourceFile },
  };
}
