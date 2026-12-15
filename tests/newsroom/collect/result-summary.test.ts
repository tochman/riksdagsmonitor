/**
 * @module tests/newsroom/collect/result-summary.test
 * @description Parsing a val.se-like result file into party rows (US-0207,
 * U2: BR4.1). The real 2026 files do not exist yet, so the files are small
 * handmade examples; a file of the wrong shape is reported as unparsable,
 * which makes the source fail without crashing collect.
 */

import { describe, expect, it } from 'vitest';

import { isResultSummary } from '../../../scripts/newsroom/bundle/guards.js';
import { parseResultSummary } from '../../../scripts/newsroom/collect/result-summary.js';

const encoder = new TextEncoder();
const SOURCE = 'election-cycle/valse/result-1.json';

function bytesOf(value: unknown): Uint8Array {
  return encoder.encode(JSON.stringify(value));
}

describe('parseResultSummary', () => {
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
