/**
 * @file tests/design-foundation/dashboard-tokens.test.ts
 * @description The design tokens US-0106 adds (U1, US1.4, FR1.7, NFR1;
 * design-system-mapping "New tokens"): the loading placeholder, the thin
 * comparison bar, and one colour and one initials ink per party, in the light
 * and the dark theme. Party ink on its party colour is at least 4.5:1 and the
 * comparison bar on the ground at least 3:1, worked out with the WCAG 2.1
 * formula from the values the site ships.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { contrastRatio, darkTokens, lightTokens, readFoundationCss } from './css-tokens.js';

const tokensCss = readFoundationCss('tokens.css');
const light = lightTokens(tokensCss);
/** The dark theme overrides some light tokens; the rest (the party colours) carry over. */
const dark = new Map([...light, ...darkTokens(tokensCss)]);

const PARTIES = ['s', 'm', 'sd', 'c', 'v', 'kd', 'l', 'mp'] as const;
const PARTY_TOKENS = PARTIES.flatMap((p) => [`--rm-party-${p}`, `--rm-party-${p}-ink`]);

function hex(tokens: Map<string, string>, name: string): string {
  const value = tokens.get(name);
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`token ${name} is missing or not #rrggbb: ${value}`);
  return value;
}

describe('US-0106 dashboard tokens', () => {
  it('light theme: defines the placeholder, comparison and every party colour and ink as #rrggbb', () => {
    for (const name of ['--rm-color-placeholder', '--rm-color-compare', ...PARTY_TOKENS]) {
      expect(() => hex(light, name), name).not.toThrow();
    }
    expect(light.get('--rm-color-placeholder')).toBe('#dfe3ea');
    expect(light.get('--rm-color-compare')).toBe('#858e9b');
  });

  it('dark theme: has its own placeholder and comparison values, and keeps every party token', () => {
    expect(darkTokens(tokensCss).get('--rm-color-placeholder')).toBe('#2a313b');
    expect(darkTokens(tokensCss).get('--rm-color-compare')).toBe('#6b7482');
    for (const name of PARTY_TOKENS) expect(() => hex(dark, name), name).not.toThrow();
  });

  it('every party ink on its party colour is at least 4.5:1, in both themes', () => {
    const failures = [light, dark].flatMap((tokens) => PARTIES
      .map((p) => ({ p, ratio: contrastRatio(hex(tokens, `--rm-party-${p}-ink`), hex(tokens, `--rm-party-${p}`)) }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ p, ratio }) => `${p}: ${ratio.toFixed(2)}`));
    expect(failures).toEqual([]);
  });

  it('light theme: the comparison bar on the ground is at least 3:1', () => {
    expect(contrastRatio(hex(light, '--rm-color-compare'), hex(light, '--rm-color-ground'))).toBeGreaterThanOrEqual(3);
  });

  it('dark theme: the comparison bar on the ground is at least 3:1', () => {
    expect(contrastRatio(hex(dark, '--rm-color-compare'), hex(dark, '--rm-color-ground'))).toBeGreaterThanOrEqual(3);
  });
});
