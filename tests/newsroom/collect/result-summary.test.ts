/**
 * @module tests/newsroom/collect/result-summary.test
 * @description Parsing a val.se-like result file into party rows (US-0207,
 * U2: BR4.1). One example has the layout and figures of val.se's final result
 * of 2026, cut to two parties; the others are handmade. A file of the wrong
 * shape is reported as unparsable, which makes the source fail without
 * crashing collect.
 */

import { describe, expect, it } from 'vitest';

import { isResultSummary } from '../../../scripts/newsroom/bundle/guards.js';
import { parseResultSummary } from '../../../scripts/newsroom/collect/result-summary.js';

const encoder = new TextEncoder();
const SOURCE = 'election-cycle/valse/result-1.json';

function bytesOf(value: unknown): Uint8Array {
  return encoder.encode(JSON.stringify(value));
}

/** The layout of https://resultat.val.se/data/resultat/val2026/RD_S.json, read on 2026-12-16. */
const FINAL = {
  valdatum: '2026-09-13',
  rakningstillfalle: 'slutlig',
  test: false,
  valdeltagande: '84,89\u00a0%',
  forandringValdeltagande: 0.67,
  rosterPaverkaMandat: {
    partiroster: [
      { partikod: '0002', partiforkortning: 'S', andelRoster: 28.02, forandringAndelRoster: -2.31 },
      { partikod: '0005', partiforkortning: 'L', andelRoster: 5.34, forandringAndelRoster: 0.73 },
      { partikod: '1234', partiforkortning: 'ÖP', andelRoster: 0.59, forandringAndelRoster: 0.59 },
    ],
  },
  partiMandat: [
    { partikod: '0002', partiforkortning: 'S', antalMandat: 99, forandringAntalMandat: -8 },
    { partikod: '0005', partiforkortning: 'L', antalMandat: 19, forandringAntalMandat: 3 },
  ],
};

describe('parseResultSummary', () => {
  it('reads the final result of val.se: votes, seats, their changes and the turnout', () => {
    const result = parseResultSummary(bytesOf(FINAL), SOURCE);
    expect(result).toEqual({
      ok: true,
      summary: {
        bundleVersion: 1,
        electionDay: '2026-09-13',
        parties: [
          { party: 'S', voteShare: 28.02, voteShareChange: -2.31, seats: 99, seatChange: -8 },
          { party: 'L', voteShare: 5.34, voteShareChange: 0.73, seats: 19, seatChange: 3 },
        ],
        turnout: 84.89,
        turnoutChange: 0.67,
        sourceFile: SOURCE,
      },
    });
    expect(result.ok && isResultSummary(result.summary)).toBe(true);
  });

  it.each([
    ['a preliminary count', { ...FINAL, rakningstillfalle: 'preliminar' }],
    ['a test file', { ...FINAL, test: true }],
    ['a party with seats and no votes', { ...FINAL, partiMandat: [...FINAL.partiMandat, { partikod: '9', partiforkortning: 'X', antalMandat: 4, forandringAntalMandat: 4 }] }],
    ['no seats', { ...FINAL, partiMandat: [] }],
  ])('refuses %s', (_name, file) => {
    expect(parseResultSummary(bytesOf(file), SOURCE)).toEqual({ ok: false, reason: 'unparsable' });
  });

  it('parses Swedish field names with decimal commas into party rows', () => {
    const file = bytesOf({
      valdag: '2026-09-13',
      partier: [
        { partiforkortning: 'S', andelRoster: '30,5', mandat: '107', mandatForandring: '0' },
        { partiforkortning: 'M', andelRoster: '19,1', mandat: 68, mandatForandring: -1 },
      ],
    });
    const result = parseResultSummary(file, SOURCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.summary.parties).toEqual([
      { party: 'S', voteShare: 30.5, seats: 107, seatChange: 0 },
      { party: 'M', voteShare: 19.1, seats: 68, seatChange: -1 },
    ]);
    expect(result.summary.sourceFile).toBe(SOURCE);
    expect(result.summary.electionDay).toBe('2026-09-13');
    expect(isResultSummary(result.summary)).toBe(true);
  });

  it('parses English field names and a top-level list', () => {
    const result = parseResultSummary(bytesOf([{ party: 'V', voteShare: 7.2, seats: 24, seatChange: 3 }]), SOURCE);
    expect(result.ok && result.summary.parties[0]).toEqual({ party: 'V', voteShare: 7.2, seats: 24, seatChange: 3 });
  });

  it('reports a file of the wrong shape as unparsable', () => {
    expect(parseResultSummary(bytesOf({ foo: 1 }), SOURCE)).toEqual({ ok: false, reason: 'unparsable' });
    expect(parseResultSummary(bytesOf({ partier: [] }), SOURCE)).toEqual({ ok: false, reason: 'unparsable' });
    expect(parseResultSummary(bytesOf({ partier: [{ parti: 'S', andelRoster: '30,5' }] }), SOURCE)).toEqual({ ok: false, reason: 'unparsable' });
  });

  it('reports bytes that are not JSON as unparsable', () => {
    expect(parseResultSummary(encoder.encode('<html>not yet</html>'), SOURCE)).toEqual({ ok: false, reason: 'unparsable' });
  });
});
