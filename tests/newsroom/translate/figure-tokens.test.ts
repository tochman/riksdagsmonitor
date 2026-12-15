/**
 * @module tests/newsroom/translate/figure-tokens.test
 * @description The figure tokens of BR2.4, one test for each row of the two
 * token tables in rules.md, and the cases the functional spec names (US-0508,
 * U3). A figure is written here as digits and a decimal exponent: 132e2 is
 * 13 200. A token with two readings lists both.
 */

import { describe, expect, it } from 'vitest';

import { readFigures } from '../../../scripts/newsroom/translate/figures.js';

const en = (text: string): string[][][] => readFigures(text, 'en').map((token) => token.readings);
const sv = (text: string): string[][][] => readFigures(text, 'sv').map((token) => token.readings);
/** Tokens with one reading of one figure each. */
const plain = (...figures: string[]): string[][][] => figures.map((figure) => [[figure]]);

const NO_BREAK = String.fromCodePoint(0xa0);
const NARROW = String.fromCodePoint(0x202f);
const THIN = String.fromCodePoint(0x2009);

describe('token table', () => {
  it('ISO date', () => {
    expect(en('on 2026-06-13.')).toEqual(plain('date 2026-06-13'));
    expect(sv('den 2026-06-13.')).toEqual(plain('date 2026-06-13'));
    expect(en('2026-19-13')).toEqual(plain('2026e0', '19e0', '13e0'));
  });

  it('clock time, in minutes after midnight', () => {
    expect(en('14:30, 2:30 pm, 2 pm, 2 p.m. and 12 am, 12 pm')).toEqual(
      plain('time 870', 'time 870', 'time 840', 'time 840', 'time 0', 'time 720'),
    );
    expect(sv('14:30, kl. 14.30, kl. 14, klockan 14, kl 9')).toEqual(
      plain('time 870', 'time 870', 'time 840', 'time 840', 'time 540'),
    );
  });

  it('clock time or decimal: 14.30 in Swedish without "kl."', () => {
    expect(sv('14.30')).toEqual([[['time 870'], ['143e-1']]]);
    expect(sv('14.75 och 25.10')).toEqual(plain('1475e-2', '251e-1'));
    expect(sv('4.50 miljarder')).toEqual(plain('45e8'));
    expect(en('14.30')).toEqual(plain('143e-1'));
  });

  it('tally or ratio: two numbers', () => {
    for (const read of [en, sv]) expect(read('176:173')).toEqual(plain('176e0', '173e0'));
    expect(sv('176–173')).toEqual(plain('176e0', '173e0'));
    expect(sv('176 mot 173')).toEqual(plain('176e0', '173e0'));
  });

  it('century', () => {
    expect(en('the 20th century')).toEqual(plain('19e2'));
    expect(sv('1900-talet')).toEqual(plain('19e2'));
    expect(sv('20:e århundradet')).toEqual(plain('19e2'));
  });

  it('decade', () => {
    expect(en('the 1990s')).toEqual(plain('199e1'));
    expect(sv('1990-talet')).toEqual(plain('199e1'));
  });

  it('ordinal', () => {
    expect(en('the 13th')).toEqual(plain('13e0'));
    expect(sv('13:e och 13:a')).toEqual(plain('13e0', '13e0'));
  });

  it('grouped number', () => {
    expect(en('13,200')).toEqual(plain('132e2'));
    for (const space of [NO_BREAK, NARROW, THIN]) expect(sv(`13${space}200`)).toEqual(plain('132e2'));
    expect(sv('13&nbsp;200')).toEqual(plain('132e2'));
  });

  it('grouped number or several: an ordinary space in Swedish', () => {
    expect(sv('13 200')).toEqual([[['132e2'], ['13e0', '2e2']]]);
    expect(sv('1 234 567')).toEqual([[['1234567e0'], ['1e0', '234e0', '567e0']]]);
    expect(sv('13 2000')).toEqual(plain('13e0', '2e3'));
    expect(sv('2026 349')).toEqual(plain('2026e0', '349e0'));
    expect(en('13 200')).toEqual(plain('13e0', '2e2'));
  });

  it('range: two numbers, the dash is no minus', () => {
    for (const read of [en, sv]) expect(read('10–15 and 10-15')).toEqual(plain('1e1', '15e0', '1e1', '15e0'));
  });

  it('plain number, with per cent ignored and a minus only at the start of a word', () => {
    expect(en('4.5, 5%, 5 per cent')).toEqual(plain('45e-1', '5e0', '5e0'));
    expect(sv('4,5 4.5 5 % 5 procent')).toEqual(plain('45e-1', '45e-1', '5e0', '5e0'));
    for (const read of [en, sv]) expect(read('−5 -5 (–5) A-5 -$5')).toEqual(plain('-5e0', '-5e0', '-5e0', '5e0', '-5e0'));
    expect(en('0.50 007 0')).toEqual(plain('5e-1', '7e0', '0e0'));
  });
});

describe('scale word table', () => {
  it('thousand', () => {
    expect(en('5 thousand, 5k')).toEqual(plain('5e3', '5e3'));
    expect(sv('5 tusen, 5 tkr')).toEqual(plain('5e3', '5e3'));
  });

  it('million, with m only after a currency', () => {
    expect(en('5 million, 5 mn, 5 mln, $5m, SEK 5m, SEK 5–10m, 5m')).toEqual(
      plain('5e6', '5e6', '5e6', '5e6', '5e6', '5e0', '1e7', '5e0'),
    );
    expect(sv('1 miljon, 5 miljoner, 5 milj., 5 mn, 5 mkr, 5 mnkr, de 5 miljonerna')).toEqual(
      plain('1e6', '5e6', '5e6', '5e6', '5e6', '5e6', '5e6'),
    );
  });

  it('billion', () => {
    expect(en('1.5 billion, 5bn')).toEqual(plain('15e8', '5e9'));
    expect(sv('1 miljard, 1,5 miljarder, 5 md, 5 mdr, 5 mdkr')).toEqual(plain('1e9', '15e8', '5e9', '5e9', '5e9'));
  });

  it('trillion', () => {
    expect(en('5 trillion, 5 tn')).toEqual(plain('5e12', '5e12'));
    expect(sv('1 biljon, 5 biljoner, 5 tusen miljarder')).toEqual(plain('1e12', '5e12', '5e12'));
  });
});

describe('named cases', () => {
  it('reads 1,234.5 and 1 234,5 as the same number with every kind of space', () => {
    expect(en('1,234.5')).toEqual(plain('12345e-1'));
    for (const space of [NO_BREAK, NARROW, THIN]) expect(sv(`1${space}234,5`)).toEqual(plain('12345e-1'));
    expect(sv('1 234,5')).toEqual([[['12345e-1'], ['1e0', '2345e-1']]]);
  });

  it('takes digits after a letter as no figure, except after a currency code', () => {
    expect(en('JuU44, Q3 and H901FiU1')).toEqual([]);
    expect(en('SEK500m')).toEqual(plain('5e8'));
  });

  it('reads through emphasis, backslashes and a line break before the scale word', () => {
    expect(en('**1.5** billion, 2026\\-06\\-13, 1.5\nbillion')).toEqual(plain('15e8', 'date 2026-06-13', '15e8'));
    expect(en('5\n\nmillion')).toEqual(plain('5e0'));
  });

  it('keeps the figure as written, with its sign and scale word', () => {
    expect(readFigures('minus -1 500 miljoner kronor', 'sv').map((token) => token.asWritten)).toEqual(['-1 500 miljoner']);
  });

  it('is exact for numbers no floating point holds', () => {
    expect(en('0.1 and 12345678901234567890.123456789')).toEqual(plain('1e-1', '12345678901234567890123456789e-9'));
  });
});
