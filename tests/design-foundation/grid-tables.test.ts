/**
 * @file tests/design-foundation/grid-tables.test.ts
 * @description One card grid and ruled tables (US1.3, FR1.3,
 * design-system-mapping.md Layout): every card group uses the one
 * `.rm-card-grid` rule with the shared columns and gap; cards wrap long
 * words (AC1.3.2); `.rm-table` has a 4 px ink top rule and a 1 px ink header
 * rule, and below the phone breakpoint its rows stack as label and value
 * pairs, each cell keeping its header text through `data-label`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import postcss, { type AtRule, type Rule } from 'postcss';
import { readRepoCss, shippedCssFiles } from './css-tokens.js';

const PHONE_BREAKPOINT_PX = 600;

/** Foundation and component files: the layers a card grid could live in. */
const LAYERED_FILES = shippedCssFiles().filter((file) => /^styles\/(foundation|components|themes)\//.test(file));

interface FoundRule {
  readonly file: string;
  readonly rule: Rule;
  readonly media: string | null;
}

function allRules(files: readonly string[]): FoundRule[] {
  const found: FoundRule[] = [];
  for (const file of files) {
    postcss.parse(readRepoCss(file)).walkRules((rule) => {
      const parent = rule.parent as AtRule | undefined;
      found.push({ file, rule, media: parent?.type === 'atrule' && parent.name === 'media' ? parent.params : null });
    });
  }
  return found;
}

function decl(rule: Rule, prop: string): string | undefined {
  let value: string | undefined;
  rule.walkDecls(prop, (d) => { value = d.value; });
  return value;
}

function isBelowPhone(media: string | null): boolean {
  const max = media === null ? null : /max-width:\s*([\d.]+)px/.exec(media);
  return max !== null && Number(max[1]) < PHONE_BREAKPOINT_PX;
}

const rules = allRules(LAYERED_FILES);
const selectorsOf = (found: FoundRule): string[] => found.rule.selectors.map((s) => s.trim());

describe('one card grid (US1.3)', () => {
  it('has exactly one base .rm-card-grid rule with the shared columns and gap', () => {
    const grid = rules.filter((r) => r.media === null && selectorsOf(r).includes('.rm-card-grid'));
    expect(grid).toHaveLength(1);
    const rule = grid[0]!.rule;
    expect(decl(rule, 'display')).toBe('grid');
    expect(decl(rule, 'grid-template-columns')).toBe('repeat(auto-fill, minmax(min(100%, 16rem), 1fr))');
    expect(decl(rule, 'gap')).toBe('var(--rm-space-5)');
  });

  it('lets cards shrink and wrap long words (AC1.3.2, long German words)', () => {
    const cards = rules.filter((r) => r.media === null && selectorsOf(r).includes('.rm-card-grid > *'));
    expect(cards).toHaveLength(1);
    expect(decl(cards[0]!.rule, 'min-inline-size') ?? decl(cards[0]!.rule, 'min-width')).toBe('0');
    expect(decl(cards[0]!.rule, 'overflow-wrap')).toBe('anywhere');
  });

  it('allows no other card grid rule in the foundation or component layers', () => {
    const others = rules
      .filter((r) => decl(r.rule, 'grid-template-columns') !== undefined)
      .filter((r) => !selectorsOf(r).includes('.rm-card-grid'))
      // A card group: the grid container itself (the last compound) is named
      // for cards or tiles, or is the homepage steps list.
      .filter((r) => selectorsOf(r).some((s) => /(card|tile)[\w-]*$|\.rm-steps$/.test(s.split(/\s+|>/).pop() ?? '')))
      .map((r) => `${r.file}: ${r.rule.selector}`);
    expect(others).toEqual([]);
  });
});

describe('ruled tables (US1.3, design-system-mapping.md Layout)', () => {
  it('gives .rm-table a 4 px ink top rule and a 1 px ink header rule', () => {
    const table = rules.find((r) => r.media === null && selectorsOf(r).includes('.rm-table'));
    expect(table).toBeDefined();
    expect(decl(table!.rule, 'border-block-start')).toBe('4px solid var(--rm-color-ink)');
    const header = rules.find((r) => r.media === null && selectorsOf(r).includes('.rm-table thead th'));
    expect(header).toBeDefined();
    expect(decl(header!.rule, 'border-block-end')).toBe('1px solid var(--rm-color-ink)');
  });

  it('stacks rows as label and value pairs below the phone breakpoint', () => {
    const phone = rules.filter((r) => isBelowPhone(r.media));
    const row = phone.find((r) => selectorsOf(r).includes('.rm-table tr'));
    const cell = phone.find((r) => selectorsOf(r).includes('.rm-table td'));
    const head = phone.find((r) => selectorsOf(r).includes('.rm-table thead'));
    expect(decl(row!.rule, 'display')).toBe('block');
    expect(decl(cell!.rule, 'display')).toBe('grid');
    expect(decl(cell!.rule, 'grid-template-columns')).toMatch(/minmax\(0,/);
    // The header row is hidden visually on phones but stays for screen readers.
    expect(decl(head!.rule, 'clip-path')).toBe('inset(50%)');
  });

  it('keeps each stacked cell\'s header text through data-label, and only on phones', () => {
    const label = rules.find((r) => selectorsOf(r).includes('.rm-table td[data-label]::before'));
    expect(label).toBeDefined();
    expect(isBelowPhone(label!.media)).toBe(true);
    expect(decl(label!.rule, 'content')).toBe('attr(data-label)');
  });
});
