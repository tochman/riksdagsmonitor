/**
 * @file tests/design-foundation/tokens.test.ts
 * @description Direction A tokens (AC1.3.2): every colour the frame needs
 * exists in the light and the dark theme, the light values are the ones on
 * the canvas, the shared type, spacing, focus and touch tokens exist, and no
 * foundation rule outside the token file uses a raw colour.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { darkTokens, lightTokens, readFoundationCss, stripCssComments } from './css-tokens.js';

const COLOUR_TOKENS = [
  '--rm-color-ground',
  '--rm-color-ink',
  '--rm-color-secondary',
  '--rm-color-label',
  '--rm-color-link',
  '--rm-color-link-hover',
  '--rm-color-band',
  '--rm-color-rule',
  '--rm-color-input-border',
  '--rm-color-accent',
  '--rm-color-on-accent',
  '--rm-color-focus',
  '--rm-color-dark-band',
  '--rm-color-dark-band-text',
  '--rm-color-info-rule',
  '--rm-color-info-ground',
  '--rm-color-error',
  '--rm-color-error-ground',
] as const;

const SHARED_TOKENS = [
  '--rm-font-heading',
  '--rm-font-text',
  '--rm-font-size-sm',
  '--rm-font-size-base',
  '--rm-font-size-lg',
  '--rm-font-size-xl',
  '--rm-font-size-2xl',
  '--rm-font-size-3xl',
  '--rm-space-1',
  '--rm-space-2',
  '--rm-space-3',
  '--rm-space-4',
  '--rm-space-5',
  '--rm-space-6',
  '--rm-space-7',
  '--rm-rule-width',
  '--rm-radius',
  '--rm-focus-width',
  '--rm-focus-offset',
  '--rm-touch',
  '--rm-page-width',
] as const;

const tokensCss = readFoundationCss('tokens.css');

describe('Direction A tokens', () => {
  it('defines every frame colour in the light theme and the dark theme', () => {
    const light = lightTokens(tokensCss);
    const dark = darkTokens(tokensCss);
    const missing = COLOUR_TOKENS.flatMap((name) => [
      ...(light.has(name) ? [] : [`light ${name}`]),
      ...(dark.has(name) ? [] : [`dark ${name}`]),
    ]);
    expect(missing).toEqual([]);
  });

  it('uses the Direction A light palette from the canvas', () => {
    const light = lightTokens(tokensCss);
    expect(Object.fromEntries(COLOUR_TOKENS.map((n) => [n, light.get(n)?.toLowerCase()]))).toEqual({
      '--rm-color-ground': '#ffffff',
      '--rm-color-ink': '#15191f',
      '--rm-color-secondary': '#3d4654',
      '--rm-color-label': '#4a5361',
      '--rm-color-link': '#1f45b5',
      '--rm-color-link-hover': '#15318a',
      '--rm-color-band': '#eef1f6',
      '--rm-color-rule': '#d9dde3',
      // #858e9b replaces #8a94a3: design-system-mapping.md (U1, US-0405).
      '--rm-color-input-border': '#858e9b',
      '--rm-color-accent': '#1f45b5',
      '--rm-color-on-accent': '#ffffff',
      '--rm-color-focus': '#1f45b5',
      '--rm-color-dark-band': '#15191f',
      '--rm-color-dark-band-text': '#d4d9e1',
      '--rm-color-info-rule': '#1f45b5',
      '--rm-color-info-ground': '#eef2fb',
      '--rm-color-error': '#a4161a',
      '--rm-color-error-ground': '#fbeeee',
    });
  });

  it('uses the Direction A dark palette for ground, text, links and band', () => {
    // design-system-mapping.md (U1, US-0405) replaces the earlier #12161c
    // ground, #e8ebf0 ink and #b7bfcb secondary text.
    const dark = darkTokens(tokensCss);
    expect(dark.get('--rm-color-ground')?.toLowerCase()).toBe('#15191f');
    expect(dark.get('--rm-color-ink')?.toLowerCase()).toBe('#eef0f3');
    expect(dark.get('--rm-color-secondary')?.toLowerCase()).toBe('#c3cad4');
    expect(dark.get('--rm-color-link')?.toLowerCase()).toBe('#8fb0ff');
    expect(dark.get('--rm-color-band')?.toLowerCase()).toBe('#1c222b');
  });

  it('defines the shared type, spacing, focus and touch tokens once for both themes', () => {
    const light = lightTokens(tokensCss);
    expect(SHARED_TOKENS.filter((name) => !light.has(name))).toEqual([]);
    expect(light.get('--rm-font-heading')).toMatch(/^'Source Serif 4',/);
    expect(light.get('--rm-font-text')).toMatch(/^'Public Sans',/);
    expect(light.get('--rm-radius')).toBe('0');
    expect(light.get('--rm-rule-width')).toBe('1px');
    expect(light.get('--rm-focus-width')).toBe('3px');
    expect(light.get('--rm-focus-offset')).toBe('2px');
    expect(light.get('--rm-touch')).toBe('44px');
  });

  it.each(['base.css', 'layout.css', 'frame.css', 'pages.css', 'dashboard.css'])('%s sets no raw colour, only tokens', (file) => {
    const css = stripCssComments(readFoundationCss(file));
    expect(css.trim().length).toBeGreaterThan(0);
    const raw = css.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [];
    expect(raw).toEqual([]);
  });
});
