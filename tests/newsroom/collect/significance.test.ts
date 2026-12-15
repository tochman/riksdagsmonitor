/**
 * @module tests/newsroom/collect/significance.test
 * @description The collector's explained significance score (US-0207, U2:
 * BR2.5, NFR3.4). One test per scoring part for each type, with the parts
 * stored, and the fact readers the collector feeds the score from.
 */

import { describe, expect, it } from 'vitest';

import {
  billRefsIn,
  isCommitteeMotion,
  isToPrimeMinister,
  partiesIn,
  scoreDocument,
} from '../../../scripts/newsroom/collect/significance.js';

describe('scoreDocument: propositions', () => {
  it('gives every government bill +3', () => {
    expect(scoreDocument({ documentType: 'propositions', hasFullText: false }))
      .toEqual({ significance: 3, parts: ['government bill +3'] });
  });
});

describe('scoreDocument: motions', () => {
  it('gives a committee motion +2', () => {
    expect(scoreDocument({ documentType: 'motions', isCommitteeMotion: true, hasFullText: false }))
      .toEqual({ significance: 2, parts: ['committee motion +2'] });
  });

  it('gives +1 for each extra party among the signers', () => {
    expect(scoreDocument({ documentType: 'motions', signerParties: ['S', 'V', 'MP'], hasFullText: false }))
      .toEqual({ significance: 2, parts: ['2 extra parties +2'] });
    expect(scoreDocument({ documentType: 'motions', signerParties: ['S'], hasFullText: false }).significance).toBe(0);
  });

  it('gives +1 when it answers a government bill in the same window', () => {
    expect(scoreDocument({ documentType: 'motions', answersBillInWindow: true, hasFullText: false }))
      .toEqual({ significance: 1, parts: ['answers a bill in the window +1'] });
  });
});

describe('scoreDocument: committee reports', () => {
  it('gives +2 for a vote in the window and +1 when that vote had reservations', () => {
    expect(scoreDocument({ documentType: 'committeeReports', vote: { hadReservations: true }, hasFullText: false }))
      .toEqual({ significance: 3, parts: ['voted in the window +2', 'vote with reservations +1'] });
  });

  it('gives +1 when it treats a government bill', () => {
    expect(scoreDocument({ documentType: 'committeeReports', treatsBill: true, hasFullText: false }))
      .toEqual({ significance: 1, parts: ['treats a government bill +1'] });
  });

  it('leaves out the vote points when no vote facts are known (NFR3.4)', () => {
    const score = scoreDocument({ documentType: 'committeeReports', treatsBill: true, hasFullText: true });
    expect(score).toEqual({ significance: 2, parts: ['treats a government bill +1', 'full text +1'] });
  });
});

describe('scoreDocument: interpellations', () => {
  it('gives +1 when answered in the window and +1 when addressed to the prime minister', () => {
    expect(scoreDocument({ documentType: 'interpellations', answeredInWindow: true, toPrimeMinister: true, hasFullText: false }))
      .toEqual({ significance: 2, parts: ['answered in the window +1', 'to the prime minister +1'] });
  });
});

describe('scoreDocument: all types', () => {
  it('gives +1 when full text was found', () => {
    for (const documentType of ['propositions', 'motions', 'committeeReports', 'interpellations'] as const) {
      const without = scoreDocument({ documentType, hasFullText: false });
      const withText = scoreDocument({ documentType, hasFullText: true });
      expect(withText.significance).toBe(without.significance + 1);
      expect(withText.parts.at(-1)).toBe('full text +1');
    }
  });

  it('ignores facts that belong to another type', () => {
    expect(scoreDocument({ documentType: 'interpellations', isCommitteeMotion: true, vote: { hadReservations: true }, hasFullText: false }))
      .toEqual({ significance: 0, parts: [] });
  });
});

describe('fact readers', () => {
  it('reads the distinct parties from a signer line', () => {
    expect(partiesIn('av Anna Andersson (S), Bo Berg (V) och Cia Carlsson (S)')).toEqual(['S', 'V']);
    expect(partiesIn('av Finansutskottet')).toEqual([]);
  });

  it('reads government bill references', () => {
    expect(billRefsIn('med anledning av prop. 2026/27:1 Budgetpropositionen och prop. 2026/27:12')).toEqual(['2026/27:1', '2026/27:12']);
    expect(billRefsIn('Utgiftsområde 2')).toEqual([]);
  });

  it('recognises a committee motion and an interpellation to the prime minister', () => {
    expect(isCommitteeMotion('Kommittémotion')).toBe(true);
    expect(isCommitteeMotion('Enskild motion')).toBe(false);
    expect(isToPrimeMinister('av Mikael Damberg (S) till Statsminister Ulf Kristersson (M)')).toBe(true);
    expect(isToPrimeMinister('av Mikael Damberg (S) till Finansminister Elisabeth Svantesson (M)')).toBe(false);
  });
});
