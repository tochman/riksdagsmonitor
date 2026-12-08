/**
 * @file tests/design-foundation/theme-rule.test.ts
 * @description The theme rule (US1.11 AC1.11.2–3, US1.2 AC1.2.3, ADR-004):
 * only `data-theme` on the root chooses light or dark, so no shipped CSS
 * file has a `prefers-color-scheme` media rule. Neither theme has a
 * patterned background. The dark theme defines every colour the light one
 * does, with the values in `design-system-mapping.md`, and every text and
 * ground pair is at least 4.5:1.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import postcss from 'postcss';
import { contrastRatio, darkTokens, lightTokens, readFoundationCss, readRepoCss, shippedCssFiles, stripCssComments } from './css-tokens.js';

const tokensCss = readFoundationCss('tokens.css');
const light = lightTokens(tokensCss);
const dark = new Map([...light, ...darkTokens(tokensCss)]);

/** Dark values from `design-system-mapping.md` (Colour tokens, Dark column). */
const DARK_MAPPING: Readonly<Record<string, string>> = {
  '--rm-color-ground': '#15191f',
  '--rm-color-ink': '#eef0f3',
  '--rm-color-secondary': '#c3cad4',
  '--rm-color-label': '#aab3bf',
  '--rm-color-link': '#8fb0ff',
  '--rm-color-link-hover': '#b5caff',
  '--rm-color-accent': '#8fb0ff',
  '--rm-color-on-accent': '#15191f',
  '--rm-color-rule': '#353c47',
  '--rm-color-input-border': '#6b7482',
  '--rm-color-info-rule': '#8fb0ff',
  '--rm-color-info-ground': '#1b2333',
  '--rm-color-error': '#ff8a8a',
  '--rm-color-error-ground': '#2e1a1c',
};

/** Text on its ground: at least 4.5:1 in both themes. */
const TEXT_ON_GROUND: readonly (readonly [string, string])[] = [
  ['--rm-color-ink', '--rm-color-ground'],
  ['--rm-color-secondary', '--rm-color-ground'],
  ['--rm-color-label', '--rm-color-ground'],
  ['--rm-color-link', '--rm-color-ground'],
  ['--rm-color-link-hover', '--rm-color-ground'],
  ['--rm-color-on-accent', '--rm-color-accent'],
  ['--rm-color-ink', '--rm-color-info-ground'],
  ['--rm-color-error', '--rm-color-error-ground'],
];

function shippedRoots(): { file: string; root: postcss.Root }[] {
  return shippedCssFiles().map((file) => ({ file, root: postcss.parse(readRepoCss(file)) }));
}

describe('theme rule (ADR-004)', () => {
  it('no shipped CSS file has a prefers-color-scheme media rule', () => {
    const found: string[] = [];
    for (const { file, root } of shippedRoots()) {
      root.walkAtRules('media', (rule) => { if (/prefers-color-scheme/i.test(rule.params)) found.push(`${file}: @media ${rule.params}`); });
    }
    expect(found).toEqual([]);
  });

  it('neither theme has a scan-line or hex-pattern background', () => {
    const found: string[] = [];
    for (const { file, root } of shippedRoots()) {
      root.walkDecls(/^background(-image)?$/, (decl) => {
        if (/repeating-(linear|radial)-gradient|url\(\s*["']?data:image\/svg/i.test(decl.value)) found.push(`${file}: ${(decl.parent as postcss.Rule).selector ?? ''}`);
      });
    }
    expect(found).toEqual([]);
  });

  it('html[data-theme="dark"] defines every colour token the light theme defines', () => {
    const own = darkTokens(tokensCss);
    const missing = [...light.keys()].filter((name) => name.startsWith('--rm-color-') && !own.has(name));
    expect(missing).toEqual([]);
  });

  it('uses the dark values from design-system-mapping.md', () => {
    const actual = Object.fromEntries(Object.keys(DARK_MAPPING).map((name) => [name, dark.get(name)?.toLowerCase()]));
    expect(actual).toEqual(DARK_MAPPING);
  });

  it('uses #858e9b for the light control border (3:1 on white)', () => {
    expect(light.get('--rm-color-input-border')?.toLowerCase()).toBe('#858e9b');
    expect(contrastRatio('#858e9b', light.get('--rm-color-ground')!)).toBeGreaterThanOrEqual(3);
    expect(stripCssComments(tokensCss)).not.toMatch(/#9aa3b0/i);
  });

  it('every text and ground pair is at least 4.5:1 in both themes', () => {
    const failing = (tokens: Map<string, string>, theme: string): string[] =>
      TEXT_ON_GROUND.map(([fg, bg]) => ({ fg, bg, ratio: contrastRatio(tokens.get(fg) ?? 'missing', tokens.get(bg) ?? 'missing') }))
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ fg, bg, ratio }) => `${theme} ${fg} on ${bg}: ${ratio.toFixed(2)}`);
    const tryFailing = (tokens: Map<string, string>, theme: string): string[] => {
      try { return failing(tokens, theme); } catch (error) { return [`${theme}: ${(error as Error).message}`]; }
    };
    expect([...tryFailing(light, 'light'), ...tryFailing(dark, 'dark')]).toEqual([]);
  });
});
