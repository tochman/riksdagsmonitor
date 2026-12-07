/**
 * @module Tests/PublicPages/HomepageStyles
 * @description The homepage rules in `styles/foundation/pages.css` (U3,
 * US1.6 AC1.6.1–2, FR1.2–FR1.5, NFR6): tokens only, no gradient or image,
 * square panels, the hemicycle and seat list side by side from the stack
 * breakpoint, the board's h1 sizes, and the CSS within the baseline.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { resolve } from 'node:path';

import { bundle } from 'lightningcss';
import postcss, { type AtRule, type Declaration, type Rule } from 'postcss';
import { describe, it, expect } from 'vitest';

import baseline from '../design-foundation/css-baseline.json' with { type: 'json' };
import { REPO_ROOT, lightTokens, readFoundationCss } from '../design-foundation/css-tokens.js';

/** A selector that belongs to the homepage block. */
const HOME_SELECTOR = /\.rm-(home|seat|hemicycle|week|step|band)\b/;

const tokens = lightTokens(readFoundationCss('tokens.css'));
const root = postcss.parse(readFoundationCss('pages.css'));

interface HomeDecl {
  readonly selector: string;
  readonly media: string;
  readonly decl: Declaration;
}

function homeDeclarations(): HomeDecl[] {
  const found: HomeDecl[] = [];
  root.walkRules((rule: Rule) => {
    if (!rule.selectors.some((s) => HOME_SELECTOR.test(s))) return;
    const parent = rule.parent as AtRule | undefined;
    const media = parent?.type === 'atrule' && parent.name === 'media' ? parent.params : '';
    rule.walkDecls((decl) => { found.push({ selector: rule.selector, media, decl }); });
  });
  return found;
}

const decls = homeDeclarations();
const where = (d: HomeDecl): string => `${d.media ? `@media ${d.media} ` : ''}${d.selector} { ${d.decl.prop}: ${d.decl.value} }`;

/** Replace every `var(--rm-*)` with its light-theme token value. */
function resolveVars(value: string): string {
  let out = value;
  for (let i = 0; i < 5 && /var\(--/.test(out); i++) {
    out = out.replace(/var\((--[\w-]+)\)/g, (_, name: string) => tokens.get(name) ?? `UNKNOWN(${name})`);
  }
  return out;
}

/** A length in px from a resolved value: `3rem`, `48px`, or `calc(a ± b)` of those. */
function toPx(value: string): number {
  const v = value.trim().replace(/^calc\((.*)\)$/, '$1');
  const terms = v.split(/\s+(?=[+-]\s)/);
  return terms.reduce((sum, term) => {
    const m = /^([+-])?\s*(-?[\d.]+)(rem|px)?$/.exec(term.trim());
    if (!m) throw new Error(`Cannot read a length from "${value}"`);
    const n = Number(m[2]) * (m[3] === 'rem' ? 16 : 1);
    return m[1] === '-' ? sum - n : sum + n;
  }, 0);
}

const COLOUR_PROP = /^(color|background(-color)?|fill|stroke|outline(-color)?|border(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?(-color)?|text-decoration(-color)?|caret-color|accent-color)$/;
const SPACE_PROP = /^(margin|padding)(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?$|^(gap|row-gap|column-gap)$/;
const TYPE_PROP = /^(font-size|font-family|line-height)$/;
const LITERAL_COLOUR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch)\(|\b(white|black|red|blue|green|gr[ae]y|yellow)\b/i;

describe('homepage styles (U3, FR1.2–FR1.5, NFR6)', () => {
  it('uses only --rm-* custom properties for colour, space and type', () => {
    expect(decls.length).toBeGreaterThan(20);
    const bad = decls.filter(({ decl }) => {
      if (decl.prop.startsWith('--')) return true;
      if (/var\(--(?!rm-)/.test(decl.value)) return true;
      if (COLOUR_PROP.test(decl.prop) && LITERAL_COLOUR.test(decl.value)) return true;
      if (SPACE_PROP.test(decl.prop)) return !decl.value.split(/\s+(?![^(]*\))/).every((part) => /^(0|auto|var\(--rm-space-\d\))$/.test(part));
      if (TYPE_PROP.test(decl.prop)) return !/^(inherit|calc\()?var\(--rm-(font|line-height)[\w-]*\)/.test(decl.value);
      return false;
    });
    expect(bad.map(where)).toEqual([]);
  });

  it('has no gradient or image in any homepage rule', () => {
    const images = decls.filter(({ decl }) => /linear-gradient|radial-gradient|conic-gradient|url\(/.test(decl.value));
    expect(images.map(where)).toEqual([]);
  });

  it('keeps panels square, with at most 4 px on buttons and fields', () => {
    const radii = decls.filter(({ decl }) => /radius/.test(decl.prop));
    const tooRound = radii.filter(({ decl }) => toPx(resolveVars(decl.value)) > 4);
    expect(tooRound.map(where)).toEqual([]);
    const roundPanels = radii.filter(({ selector, decl }) => !/button|input|select|textarea/.test(selector) && toPx(resolveVars(decl.value)) !== 0);
    expect(roundPanels.map(where)).toEqual([]);
  });

  it('puts the hemicycle and seat list side by side from the stack breakpoint, and stacks them below it', () => {
    const stackBelow = tokens.get('--rm-stack-below');
    expect(stackBelow).toBe('600px');
    const seats = decls.filter(({ selector }) => selector.split(',').some((s) => s.trim() === '.rm-home-seats'));
    const base = seats.find(({ media, decl }) => !media && decl.prop === 'grid-template-columns');
    expect(base?.decl.value.replace(/\s+/g, ' ')).toBe('minmax(0, 1fr)');
    expect(seats.some(({ media, decl }) => !media && decl.prop === 'display' && decl.value === 'grid')).toBe(true);
    const wide = seats.find(({ media, decl }) => media === `(min-width: ${stackBelow})` && decl.prop === 'grid-template-columns');
    expect(wide, 'a two-column rule at the stack breakpoint').toBeDefined();
    expect(wide!.decl.value.split(/\s+(?![^(]*\))/)).toHaveLength(2);
  });

  it('sizes the h1 48 px on desktop and 34 px on phone, from the type tokens', () => {
    const h1 = decls.filter(({ selector, decl }) => /\.rm-home-hero h1/.test(selector) && decl.prop === 'font-size');
    const phone = h1.find(({ media }) => !media);
    const desktop = h1.find(({ media }) => media === `(min-width: ${tokens.get('--rm-stack-below')})`);
    expect(phone?.decl.value).toMatch(/var\(--rm-font-size-/);
    expect(desktop?.decl.value).toMatch(/var\(--rm-font-size-/);
    expect(toPx(resolveVars(phone!.decl.value))).toBe(34);
    expect(toPx(resolveVars(desktop!.decl.value))).toBe(48);
  });

  it('keeps the homepage CSS at or below the recorded baseline (NFR6)', () => {
    const { code } = bundle({ filename: resolve(REPO_ROOT, 'styles.css'), minify: true });
    const own = baseline.pageKinds.homepage.maxBytes - baseline.sharedStylesheet.distBytes;
    const budget = baseline.sharedStylesheet.sourceBundleBytes + own;
    expect(code.byteLength + own).toBeLessThanOrEqual(budget);
  });
});
