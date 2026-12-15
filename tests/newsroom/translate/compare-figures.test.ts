/**
 * @module tests/newsroom/translate/compare-figures.test
 * @description Comparing the figures of an English and a Swedish text
 * (US-0508, U3: BR2.4, NFR2.1, NFR7.2, security-design §3).
 */

import { describe, expect, it } from 'vitest';

import { MAX_TRIED_CHOICES, compareFigures, readFigures, type FigureComparison } from '../../../scripts/newsroom/translate/figures.js';

const compare = (english: string, swedish: string): FigureComparison => compareFigures(readFigures(english, 'en'), readFigures(swedish, 'sv'));
const AGREE: FigureComparison = { missing: [], extra: [], tooManyAmbiguous: false };

describe('compareFigures', () => {
  it('matches 1.5 billion with 1 500 miljoner, and not with 1,5 biljoner', () => {
    expect(compare('SEK 1.5 billion', '1 500 miljoner kronor')).toEqual(AGREE);
    expect(compare('SEK 1.5 billion', '1,5 biljoner kronor')).toEqual({
      missing: ['1.5 billion'], extra: ['1,5 biljoner'], tooManyAmbiguous: false,
    });
  });

  it('reads 14.30 as the English article does', () => {
    expect(compare('at 14:30', '14.30')).toEqual(AGREE);
    expect(compare('14.3 per cent', '14.30')).toEqual(AGREE);
    expect(compare('14.5 per cent', '14.30').extra).toEqual(['14.30']);
  });

  it('reads "13 200" as one number or two, as the English article does', () => {
    expect(compare('13,200 people', '13 200 personer')).toEqual(AGREE);
    expect(compare('13 of 200', '13 200')).toEqual(AGREE);
  });

  it('counts how often a figure appears', () => {
    expect(compare('5 and 5 and 7', '5 och 7 och 7')).toEqual({ missing: ['5'], extra: ['7'], tooManyAmbiguous: false });
  });

  it('passes two ambiguous figures that compete for one English figure, in both orders', () => {
    // Both can be 1.2 million. "1 200 000" is tried first and could take it, but
    // then nothing fits "1 200 tusen"; as three numbers it leaves room for both.
    const english = '1.2 million, and 1 and 200 and 0';
    expect(compare(english, '1 200 000 och 1 200 tusen')).toEqual(AGREE);
    expect(compare(english, '1 200 tusen och 1 200 000')).toEqual(AGREE);
  });

  it('shares out equal spellings between their two readings', () => {
    expect(compare('14:30 and 14.3 and 14.3', '14.30, 14.30, 14.30')).toEqual(AGREE);
  });

  it('passes twenty equal ambiguous figures, some read one way and some the other', () => {
    const english = [...Array<string>(12).fill('13,200'), ...Array<string>(8).fill('13 of 200')].join('; ');
    expect(compare(english, Array<string>(20).fill('13 200').join('; '))).toEqual(AGREE);
  });

  it('names only the wrong figure when it stands next to an ambiguous one', () => {
    expect(compare('13,200 people and 45 per cent', '13 200 personer och 46 procent')).toEqual({
      missing: ['45'], extra: ['46'], tooManyAmbiguous: false,
    });
  });

  it('gives the same report for every order of the figures', () => {
    const english = '5; 13,200; 13; 200; 14:30; 1,000 million; 1 billion';
    const swedish = ['14.30', '13 200', '13 200 300', '6', '1 miljard'];
    const report = compare(english, swedish.join('; '));
    expect(report.extra.length).toBeGreaterThan(0);
    expect(compare(english, swedish.toReversed().join('; '))).toEqual(report);
    expect(compare(english.split('; ').toReversed().join('; '), swedish.join('; '))).toEqual(report);
  });

  it('gives up after 10,000 tried choices and says so', () => {
    expect(MAX_TRIED_CHOICES).toBe(10_000);
    // Thirty different pairs that each fit either way, so no choice is ever ruled out early.
    const pairs = Array.from({ length: 30 }, (_item, index) => [String(index + 1), String(index + 200)]);
    const swedish = pairs.map((pair) => pair.join(' ')).join('; ');
    const english = pairs.map(([a, b]) => `${a},${b}; ${a}; ${b}`).join('; ');
    const report = compare(english, swedish);
    expect(report.tooManyAmbiguous).toBe(true);
    expect(report.missing.length).toBeGreaterThan(0);
  });
});
