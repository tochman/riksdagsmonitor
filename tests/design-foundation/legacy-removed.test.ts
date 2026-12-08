/**
 * @file tests/design-foundation/legacy-removed.test.ts
 * @description The older rules are gone (US1.2 AC1.2.1–2, FR1.5, NFR6,
 * ADR-001): the legacy layer is empty or absent, no shipped rule adds
 * "01"-style heading numbers, ▸ list markers, translucent rounded section
 * panels, a hero gradient or a banner image, every font family comes from
 * the foundation tokens, and the CSS each page kind loads is no larger than
 * the baseline recorded before U1 (`css-baseline.json`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import postcss, { type AtRule, type Declaration, type Rule } from 'postcss';
import { bundle } from 'lightningcss';
import baseline from './css-baseline.json' with { type: 'json' };
import { REPO_ROOT, readRepoCss, shippedCssFiles } from './css-tokens.js';

const files = shippedCssFiles();
const roots = files.map((file) => ({ file, root: postcss.parse(readRepoCss(file)) }));

/** Every declaration in the shipped CSS outside @font-face, with its rule's selector. */
function declarations(): { file: string; selector: string; decl: Declaration }[] {
  const found: { file: string; selector: string; decl: Declaration }[] = [];
  for (const { file, root } of roots) {
    root.walkDecls((decl) => {
      const parent = decl.parent as Rule | AtRule | undefined;
      if (parent?.type === 'atrule' && parent.name === 'font-face') return;
      found.push({ file, selector: parent?.type === 'rule' ? parent.selector : '', decl });
    });
  }
  return found;
}

const decls = declarations();
const where = ({ file, selector }: { file: string; selector: string }): string => `${file}: ${selector}`;

describe('older rules removed (US1.2, ADR-001)', () => {
  it('leaves the legacy layer empty or absent', () => {
    const legacy: string[] = [];
    roots.find(({ file }) => file === 'styles.css')!.root.walkAtRules('layer', (rule) => {
      if (rule.params.trim() === 'legacy' && (rule.nodes ?? []).some((n) => n.type !== 'comment')) legacy.push(`${rule.nodes!.length} nodes`);
    });
    expect(legacy).toEqual([]);
  });

  it('adds no counter() heading numbers', () => {
    const numbered = decls.filter(({ decl }) => (decl.prop === 'content' && /\bcounters?\(/.test(decl.value)) || decl.prop === 'counter-increment');
    expect(numbered.map(where)).toEqual([]);
  });

  it('adds no ▸ list markers', () => {
    const markers = decls.filter(({ decl }) => decl.prop === 'content' && /[▸▶►‣]/.test(decl.value));
    expect(markers.map(where)).toEqual([]);
  });

  it('adds no translucent rounded section panels', () => {
    const panels = decls.filter(({ selector, decl }) => {
      const sectionLike = selector.split(',').some((s) => /(^|[\s>+~])section\b|-section\b/.test(s.trim().split(/\s+/).pop() ?? ''));
      if (!sectionLike) return false;
      const rounded = decl.prop === 'border-radius' && !/^0(px)?$/.test(decl.value.trim());
      const translucent = /^background(-color)?$/.test(decl.prop) && /rgba?\([^)]*,\s*0?\.\d+\)|\/\s*0?\.\d+\)|transparent\s+\d/.test(decl.value);
      return rounded || translucent;
    });
    expect(panels.map((p) => `${where(p)} { ${p.decl.prop}: ${p.decl.value} }`)).toEqual([]);
  });

  it('adds no hero gradient or banner image rules', () => {
    const hero = decls.filter(({ selector, decl }) => {
      // The one allowed banner rule hides it (AC1.2.2: no banner image is shown).
      if (/hero-banner/.test(selector)) return !(selector.trim() === '.hero-banner' && decl.prop === 'display' && decl.value === 'none');
      return /hero|banner/.test(selector) && /^background(-image)?$/.test(decl.prop) && /gradient\(|url\(/.test(decl.value);
    });
    expect([...new Set(hero.map(where))]).toEqual([]);
  });

  it('sets font-family only from the foundation tokens', () => {
    const allowed = /^(var\(--rm-font-(heading|text)\)|inherit)$/;
    const other = decls.filter(({ decl }) => decl.prop === 'font-family' && !allowed.test(decl.value.trim()));
    expect(other.map((o) => `${where(o)} { font-family: ${o.decl.value} }`)).toEqual([]);
  });

  it('keeps the CSS of every page kind at or below the recorded baseline (NFR6)', () => {
    const { code } = bundle({ filename: resolve(REPO_ROOT, 'styles.css'), minify: true });
    const shared = code.byteLength;
    const over = Object.entries(baseline.pageKinds)
      .map(([kind, { maxBytes }]) => {
        // Page-specific CSS (inline <style> blocks, the hub bundle) is not U1's;
        // it is carried over unchanged from the baseline.
        const own = maxBytes - baseline.sharedStylesheet.distBytes;
        const budget = baseline.sharedStylesheet.sourceBundleBytes + own;
        return { kind, bytes: shared + own, budget };
      })
      .filter(({ bytes, budget }) => bytes > budget)
      .map(({ kind, bytes, budget }) => `${kind}: ${bytes} > ${budget}`);
    expect(over).toEqual([]);
    expect(shared).toBeLessThanOrEqual(baseline.sharedStylesheet.sourceBundleBytes);
  });
});
