/**
 * @file tests/design-foundation/cascade-layers.test.ts
 * @description Cascade layers in `styles.css` (US1.1, ADR-001): one fixed
 * layer order, every foundation import in `layer(foundation)`, every
 * component and theme import in `layer(components)`, and no unlayered rule
 * after the imports, so the Direction A foundation always beats the older
 * rules whatever their position. No `!important` is added to win instead.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss, { type AtRule, type ChildNode } from 'postcss';
import baseline from './css-baseline.json' with { type: 'json' };
import { REPO_ROOT, readRepoCss, shippedCssFiles } from './css-tokens.js';

const LAYER_ORDER = 'legacy, foundation, components, pages';

const root = postcss.parse(readRepoCss('styles.css'));
const nodes: ChildNode[] = root.nodes.filter((node) => node.type !== 'comment');
const imports = nodes.filter((node): node is AtRule => node.type === 'atrule' && node.name === 'import');

function importTarget(rule: AtRule): string {
  return /['"]\.\/([^'"]+)['"]/.exec(rule.params)?.[1] ?? '';
}

function importLayer(rule: AtRule): string | null {
  return /\blayer\(([\w-]+)\)\s*$/.exec(rule.params)?.[1] ?? null;
}

describe('styles.css cascade layers (ADR-001)', () => {
  it('opens with the fixed layer order statement', () => {
    const first = nodes[0];
    expect(first?.type).toBe('atrule');
    expect((first as AtRule).name).toBe('layer');
    expect((first as AtRule).params).toBe(LAYER_ORDER);
    expect((first as AtRule).nodes).toBeUndefined();
  });

  it('puts every styles/foundation import in layer(foundation)', () => {
    const foundation = imports.filter((rule) => importTarget(rule).startsWith('styles/foundation/'));
    expect(foundation.length).toBeGreaterThanOrEqual(6);
    expect(foundation.filter((rule) => importLayer(rule) !== 'foundation').map(importTarget)).toEqual([]);
  });

  it('puts every component and theme import in layer(components)', () => {
    const components = imports.filter((rule) => /^styles\/(components|themes)\//.test(importTarget(rule)));
    expect(components.length).toBeGreaterThanOrEqual(5);
    expect(components.filter((rule) => importLayer(rule) !== 'components').map(importTarget)).toEqual([]);
  });

  it('leaves no unlayered rule after the imports', () => {
    const afterImports = nodes.slice(nodes.indexOf(imports[imports.length - 1]!) + 1);
    const unlayered = afterImports
      .filter((node) => !(node.type === 'atrule' && node.name === 'layer' && Array.isArray(node.nodes)))
      .map((node) => (node.type === 'rule' ? node.selector : node.type === 'atrule' ? `@${node.name} ${node.params}` : node.type));
    expect(unlayered).toEqual([]);
  });

  it('adds no !important to win the cascade', () => {
    const count = shippedCssFiles()
      .map((file) => (readRepoCss(file).replace(/\/\*[\s\S]*?\*\//g, '').match(/!important/g) ?? []).length)
      .reduce((sum, n) => sum + n, 0);
    expect(count).toBeLessThanOrEqual(baseline.importantCount);
  });

  it('imports the token file in the foundation layer, before any other foundation file', () => {
    const tokens = imports.find((rule) => importTarget(rule) === 'styles/foundation/tokens.css');
    expect(tokens).toBeDefined();
    expect(importLayer(tokens!)).toBe('foundation');
    const firstFoundation = imports.find((rule) => importTarget(rule).startsWith('styles/foundation/'));
    expect(firstFoundation).toBe(tokens);
  });
});

// The build must not reorder or flatten the layers (Step 17). Vite inlines
// the imports and Lightning CSS minifies; the order a browser uses is the
// order in which each layer name first appears. Runs after `vite build`.
const BUILT_CSS = resolve(REPO_ROOT, 'dist', 'assets', 'styles.css');

describe.skipIf(!existsSync(BUILT_CSS))('built styles.css keeps the cascade layers (Step 17)', () => {
  // Vitest runs a skipped describe's body while collecting, so read lazily:
  // without `dist/` (the unit job runs before any build) nothing is opened.
  const built = existsSync(BUILT_CSS) ? postcss.parse(readFileSync(BUILT_CSS, 'utf-8')) : postcss.root();

  it('names the layers first in the fixed order', () => {
    const seen: string[] = [];
    built.walkAtRules('layer', (rule) => {
      for (const name of rule.params.split(',').map((n) => n.trim()).filter(Boolean)) {
        if (!seen.includes(name)) seen.push(name);
      }
    });
    expect(seen).toEqual(LAYER_ORDER.split(', '));
  });

  it('puts every top-level rule inside a layer', () => {
    const unlayered = built.nodes
      .filter((node) => node.type !== 'comment')
      .filter((node) => !(node.type === 'atrule' && node.name === 'layer'))
      .map((node) => (node.type === 'rule' ? node.selector : node.type === 'atrule' ? `@${node.name} ${node.params}` : node.type));
    expect(unlayered).toEqual([]);
  });

  it('carries the foundation tokens and the dark theme into the build', () => {
    const css = built.toString();
    expect(css).toMatch(/--rm-color-ground:\s*#fff(fff)?\b/);
    expect(css).toMatch(/html\[data-theme=["']?dark["']?\]/);
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});
