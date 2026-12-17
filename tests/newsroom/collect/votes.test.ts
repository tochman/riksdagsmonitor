/**
 * @module tests/newsroom/collect/votes.test
 * @description The votes in words for the specialist on votes (US-0207): what
 * each vote was on, its counts by party, what was decided without a vote, and
 * a full day that does not fit.
 */

import { describe, expect, it } from 'vitest';

import { DIGEST_MAX_CHARS } from '../../../scripts/newsroom/bundle/types.js';
import { votesDigest, type VoteFact, type VotePoint } from '../../../scripts/newsroom/collect/votes.js';

function point(overrides: Partial<VotePoint> = {}): VotePoint {
  return {
    punkt: '1', subject: 'Bostadspolitiskt mål', date: '2026-12-16', yes: 282, no: 27, abstained: 1, absent: 39,
    parties: [{ party: 'S', yes: 87, no: 0, abstained: 1 }, { party: 'SD', yes: 195, no: 0, abstained: 0 }, { party: 'V', yes: 0, no: 27, abstained: 0 }],
    ...overrides,
  };
}

function report(overrides: Partial<VoteFact> = {}): VoteFact {
  return { rm: '2026/27', beteckning: 'CU1', title: 'Utgiftsområde 18', hadReservations: true, points: [point()], withoutVote: [], ...overrides };
}

describe('votesDigest', () => {
  it('says what the vote was on, how each party voted and what had no recorded vote', () => {
    expect(votesDigest([report({ withoutVote: ['Statens budget inom utgiftsområde 18', 'Sjöfylleri'] })]).split('\n').at(-1)).toBe(
      '2026-12-16 2026/27:CU1 Utgiftsområde 18, point 1, "Bostadspolitiskt mål": 282 yes, 27 no, 1 abstained, 39 absent. Yes: SD 195, S 87. No: V 27. Abstained: S 1. Decided in the same report without a recorded vote: "Statens budget inom utgiftsområde 18", "Sjöfylleri".',
    );
  });

  it('puts the closest vote first, and says when the subject is not known', () => {
    const lines = votesDigest([report(), report({ beteckning: 'SfU4', points: [point({ subject: '', yes: 176, no: 134 })] })]).split('\n');
    expect(lines[1]).toContain('2026/27:SfU4');
    expect(lines[1]).toContain('point 1 (subject not known)');
    expect(lines[2]).toContain('2026/27:CU1');
  });

  it('keeps whole lines within the cap on a full day, and says how many votes are left out', () => {
    const points = Array.from({ length: 56 }, (_, index) => point({ punkt: String(index + 1), no: 27 + index }));
    const digest = votesDigest([report({ points, withoutVote: Array.from({ length: 9 }, (_, index) => `Punkt ${index}`) })]);
    const lines = digest.split('\n');
    expect(digest.length).toBeLessThanOrEqual(DIGEST_MAX_CHARS);
    expect(lines.at(-1)).toBe(`${56 - (lines.length - 2)} more recorded votes, with wider margins, are not listed here.`);
    expect(lines.at(-2)).toMatch(/\.$/);
  });

  it('says so when nothing was voted on', () => {
    expect(votesDigest([])).toBe('No committee report had a recorded vote in the window.');
  });
});
