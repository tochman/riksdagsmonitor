/**
 * @file tests/design-foundation/contrast.test.ts
 * @description Contrast of the Direction A tokens, worked out with the WCAG
 * 2.1 formula from the values in `styles/foundation/tokens.css`: text at
 * least 4.5:1 and interface borders and the focus outline at least 3:1, in
 * the light and the dark theme (AC1.3.3, AC1.6.3, AC1.2.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { contrastRatio, darkTokens, lightTokens, readFoundationCss } from './css-tokens.js';

const tokensCss = readFoundationCss('tokens.css');

type Pair = readonly [foreground: string, background: string];

/** Text pairs: 4.5:1. */
const TEXT_PAIRS: readonly Pair[] = [
  ['--rm-color-ink', '--rm-color-ground'],
  ['--rm-color-ink', '--rm-color-band'],
  ['--rm-color-secondary', '--rm-color-ground'],
  ['--rm-color-label', '--rm-color-ground'],
  ['--rm-color-label', '--rm-color-band'],
  ['--rm-color-link', '--rm-color-ground'],
  ['--rm-color-link', '--rm-color-band'],
  ['--rm-color-link-hover', '--rm-color-ground'],
  ['--rm-color-on-accent', '--rm-color-accent'],
  // The Subscribe button (U2, AC1.4.2).
  ['--rm-color-on-subscribe', '--rm-color-subscribe'],
  ['--rm-color-dark-band-text', '--rm-color-dark-band'],
];

/** Interface borders and focus: 3:1. */
const BORDER_PAIRS: readonly Pair[] = [
  ['--rm-color-input-border', '--rm-color-ground'],
  ['--rm-color-focus', '--rm-color-ground'],
  ['--rm-color-focus', '--rm-color-band'],
];

function hex(tokens: Map<string, string>, name: string): string {
  const value = tokens.get(name);
  if (!value) throw new Error(`token ${name} is missing`);
  return value;
}

function failures(tokens: Map<string, string>, pairs: readonly Pair[], floor: number): string[] {
  return pairs
    .map(([fg, bg]) => ({ fg, bg, ratio: contrastRatio(hex(tokens, fg), hex(tokens, bg)) }))
    .filter(({ ratio }) => ratio < floor)
    .map(({ fg, bg, ratio }) => `${fg} on ${bg}: ${ratio.toFixed(2)}`);
}

describe('Direction A contrast', () => {
  it('light theme: every text pair is at least 4.5:1', () => {
    expect(failures(lightTokens(tokensCss), TEXT_PAIRS, 4.5)).toEqual([]);
  });

  it('light theme: input borders and focus are at least 3:1', () => {
    expect(failures(lightTokens(tokensCss), BORDER_PAIRS, 3)).toEqual([]);
  });

  it('dark theme: every text pair is at least 4.5:1', () => {
    const dark = new Map([...lightTokens(tokensCss), ...darkTokens(tokensCss)]);
    expect(failures(dark, TEXT_PAIRS, 4.5)).toEqual([]);
  });

  it('dark theme: input borders and focus are at least 3:1', () => {
    // The fine rule is decorative in both themes (design-system-mapping.md,
    // U1): #353c47 replaces the earlier 3:1 dark rule, so it is not checked.
    const dark = new Map([...lightTokens(tokensCss), ...darkTokens(tokensCss)]);
    expect(failures(dark, BORDER_PAIRS, 3)).toEqual([]);
  });

  it('notices and errors: text on their grounds is at least 4.5:1 in both themes', () => {
    const pairs: readonly Pair[] = [['--rm-color-ink', '--rm-color-info-ground'], ['--rm-color-error', '--rm-color-error-ground']];
    const dark = new Map([...lightTokens(tokensCss), ...darkTokens(tokensCss)]);
    expect([...failures(lightTokens(tokensCss), pairs, 4.5), ...failures(dark, pairs, 4.5)]).toEqual([]);
  });

  it('matches the ratios in the Direction A contrast table', () => {
    const light = lightTokens(tokensCss);
    // The table rounds to one decimal; allow that rounding.
    const offTable = (fg: string, bg: string, table: number): number =>
      Math.abs(contrastRatio(hex(light, fg), hex(light, bg)) - table);
    expect(offTable('--rm-color-ink', '--rm-color-ground', 17.6)).toBeLessThanOrEqual(0.1);
    expect(offTable('--rm-color-link', '--rm-color-ground', 8.1)).toBeLessThanOrEqual(0.1);
    expect(offTable('--rm-color-input-border', '--rm-color-ground', 3.3)).toBeLessThanOrEqual(0.1);
  });

  it('rejects a colour that is not #rrggbb rather than guessing', () => {
    expect(() => contrastRatio('red', '#ffffff')).toThrow(/Not a #rrggbb colour/);
  });
});
