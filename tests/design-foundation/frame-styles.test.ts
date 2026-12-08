/**
 * @file tests/design-foundation/frame-styles.test.ts
 * @description The language picker keeps its place in the frame header
 * (NFR1, AC2.3.2, Build and Test loop-back 1). Pages ship a static language
 * label in `.rm-lang-picker-slot`; the i18n script later swaps it for the
 * wider `<select class="rm-language-select">`. On phone widths that swap
 * used to wrap the tools row and push `main` down (CLS 0.283). These tests
 * pin the reserved size in `styles/foundation/frame.css`, so the slot is as
 * big before the script runs as after.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import postcss, { type Rule } from 'postcss';
import { readFoundationCss } from './css-tokens.js';

const SLOT = ':root .rm-frame-header .rm-lang-picker-slot';
const SELECT = ':root .rm-frame-header .rm-language-select';
const LABEL = ':root .rm-frame-header .rm-lang-picker-current';

const root = postcss.parse(readFoundationCss('frame.css'));

/**
 * The declarations that apply to `selector` outside media queries, in
 * source order, so a later rule overrides an earlier one as in the cascade.
 */
function declarationsFor(selector: string): Map<string, string> {
  const out = new Map<string, string>();
  root.walkRules((rule: Rule) => {
    if (rule.parent?.type === 'atrule') return;
    if (!rule.selectors.map((s) => s.trim()).includes(selector)) return;
    rule.walkDecls((decl) => {
      out.set(decl.prop, decl.value.trim());
    });
  });
  return out;
}

/** Strip `var(--rm-*)` tokens, then check that only ch/rem lengths, numbers and calc() remain. */
function usesOnlyFontRelativeUnits(value: string): boolean {
  const withoutTokens = value.replace(/var\(\s*--rm-[\w-]+\s*\)/g, '');
  const lengths = withoutTokens.match(/\d*\.?\d+[a-z%]+/gi) ?? [];
  const otherFunctions = withoutTokens.replace(/\bcalc\(/g, '(').match(/[a-z-]+\(/gi) ?? [];
  return lengths.every((len) => /(?:ch|rem)$/i.test(len)) && otherFunctions.length === 0;
}

describe('frame.css: the language picker reserves its size (loop-back 1)', () => {
  it('.rm-lang-picker-slot reserves the same minimum inline and block size as .rm-language-select', () => {
    const slot = declarationsFor(SLOT);
    const select = declarationsFor(SELECT);
    expect(slot.get('min-inline-size'), 'slot min-inline-size').toBeDefined();
    expect(slot.get('min-inline-size')).toBe(select.get('min-inline-size'));
    expect(slot.get('min-block-size')).toBe('var(--rm-touch)');
    expect(select.get('min-block-size')).toBe('var(--rm-touch)');
    // The ch inside the reserved size must mean the same on both elements.
    expect(slot.get('font-size')).toBeDefined();
    expect(slot.get('font-size')).toBe(select.get('font-size'));
    // The select fills the slot rather than sizing itself.
    expect(select.get('inline-size')).toBe('100%');
  });

  it('the static label cannot make the slot narrower than the reserved size', () => {
    const slot = declarationsFor(SLOT);
    const label = declarationsFor(LABEL);
    expect(slot.get('display')).toBe('inline-flex');
    // The label grows to fill the reserved slot instead of sizing it.
    expect(label.get('flex')).toBe('1 1 auto');
    for (const prop of ['inline-size', 'max-inline-size', 'width', 'max-width']) {
      expect(slot.has(prop), `slot sets ${prop}`).toBe(false);
      expect(label.has(prop), `label sets ${prop}`).toBe(false);
    }
  });

  it('the reserved size uses only --rm-* tokens or ch/rem units, so it follows the font size', () => {
    let reserved = declarationsFor(SLOT).get('min-inline-size') ?? '';
    // A frame-local custom property is resolved to its definition.
    const local = /^var\(\s*(--rm-[\w-]+)\s*\)$/.exec(reserved)?.[1];
    if (local) reserved = declarationsFor(':root .rm-frame-header').get(local) ?? '';
    expect(reserved).toMatch(/\d(?:ch|rem)\b/);
    expect(usesOnlyFontRelativeUnits(reserved), reserved).toBe(true);
  });
});
