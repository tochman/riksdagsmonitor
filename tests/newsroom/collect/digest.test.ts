/**
 * @module tests/newsroom/collect/digest.test
 * @description Context digests (US-0207, U2: BR3.4, NFR5.4): at most 4,000
 * characters, plain text, no markup from the source.
 */

import { describe, expect, it } from 'vitest';

import { DIGEST_MAX_CHARS } from '../../../scripts/newsroom/bundle/types.js';
import { digestLines, stripMarkup, toDigest } from '../../../scripts/newsroom/collect/digest.js';

describe('toDigest', () => {
  it('is at most 4,000 characters', () => {
    const digest = toDigest('ord '.repeat(5_000));
    expect(digest.length).toBeLessThanOrEqual(DIGEST_MAX_CHARS);
    expect(digest.length).toBeLessThanOrEqual(4_000);
    expect(digest.endsWith('…')).toBe(true);
  });

  it('holds no markup from the source', () => {
    const digest = toDigest('<p class="x">Riksbanken <b>höjer</b> räntan</p><script>alert(1)</script><style>p{}</style> a < b > c');
    expect(digest).toBe('Riksbanken höjer räntan a b c');
    expect(digest).not.toMatch(/[<>]/);
  });

  it('decodes common entities and collapses whitespace', () => {
    expect(toDigest('Fi&amp;U\n\n  &quot;budget&quot;&nbsp;2027')).toBe('Fi&U "budget" 2027');
  });

  it('returns a short text unchanged', () => {
    expect(toDigest('Policy rate 1.75 %')).toBe('Policy rate 1.75 %');
  });
});

describe('digestLines', () => {
  it('joins clean lines and cuts the result to the cap', () => {
    expect(digestLines(['<b>one</b>', '', 'two'])).toBe('one\ntwo');
    expect(digestLines(Array.from({ length: 2_000 }, (_, index) => `line ${index}`)).length).toBeLessThanOrEqual(DIGEST_MAX_CHARS);
  });

  it('strips markup line by line', () => {
    expect(stripMarkup('<i>x</i>')).toBe('x');
  });
});
