/**
 * @module tests/design-foundation/css-tokens
 * @description Test helpers: read the Direction A token blocks out of
 * `styles/foundation/tokens.css` and work out WCAG 2.1 contrast ratios, so
 * the contrast tests always check the values the site actually ships.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const REPO_ROOT = resolve(__dirname, '..', '..');
export const FOUNDATION_DIR = resolve(REPO_ROOT, 'styles', 'foundation');

export function readFoundationCss(file: string): string {
  return readFileSync(resolve(FOUNDATION_DIR, file), 'utf-8');
}

/** Read any CSS file by its path from the repository root. */
export function readRepoCss(path: string): string {
  return readFileSync(resolve(REPO_ROOT, path), 'utf-8');
}

/**
 * Every stylesheet the site ships through `styles.css`: the entry file and
 * each file it imports, as repository paths.
 */
export function shippedCssFiles(): string[] {
  const entry = 'styles.css';
  const imports = [...readRepoCss(entry).matchAll(/@import\s+(?:url\()?['"]\.\/([^'"]+)['"]/g)].map((m) => m[1]!);
  return [entry, ...imports];
}

/** Strip `/* … *\/` comments so selectors and values parse cleanly. */
export function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Custom properties declared in every rule whose selector list matches `selectorTest`. */
export function customPropertiesFor(css: string, selectorTest: (selector: string) => boolean): Map<string, string> {
  const props = new Map<string, string>();
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of stripCssComments(css).matchAll(ruleRe)) {
    const selectors = match[1]!.split(',').map((s) => s.trim());
    if (!selectors.some(selectorTest)) continue;
    for (const decl of match[2]!.split(';')) {
      const idx = decl.indexOf(':');
      if (idx < 0) continue;
      const name = decl.slice(0, idx).trim();
      if (name.startsWith('--')) props.set(name, decl.slice(idx + 1).trim());
    }
  }
  return props;
}

/** Tokens of the light theme (`:root` / `html[data-theme="light"]`). */
export function lightTokens(css: string): Map<string, string> {
  return customPropertiesFor(css, (s) => s === ':root' || s === 'html[data-theme="light"]');
}

/** Tokens of the dark theme (`html[data-theme="dark"]`). */
export function darkTokens(css: string): Map<string, string> {
  return customPropertiesFor(css, (s) => s === 'html[data-theme="dark"]');
}

function channel(hex: string, offset: number): number {
  const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.1 relative luminance of a `#rrggbb` colour. */
export function relativeLuminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a #rrggbb colour: ${hex}`);
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** WCAG 2.1 contrast ratio between two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
