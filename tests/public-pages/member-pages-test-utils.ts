/**
 * @module Tests/PublicPages/MemberPagesTestUtils
 * @description Shared readers for the U7 member-page tests: parse a page
 * body, read the declarations of a top-level rule in
 * `styles/foundation/pages.css`, resolve `var(--rm-*)` to a theme's token
 * value, and check the recorded script hooks of a page.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import postcss, { type Rule } from 'postcss';
import { expect } from 'vitest';

import { darkTokens, lightTokens, readFoundationCss } from '../design-foundation/css-tokens.js';
import hooks from './member-pages-hooks.json' with { type: 'json' };

export type HookPage = keyof typeof hooks.pages;

const tokensCss = readFoundationCss('tokens.css');
const LIGHT = lightTokens(tokensCss);
const DARK = new Map([...LIGHT, ...darkTokens(tokensCss)]);
const pagesCss = postcss.parse(readFoundationCss('pages.css'));

/** Parse a page body (or a whole page) into a document. */
export function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

/** Text content with runs of white space folded. */
export function text(el: Element | null): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The declarations of every top-level rule (outside @media) that lists `selector`, last one winning. */
export function declsFor(selector: string): Map<string, string> {
  const found = new Map<string, string>();
  pagesCss.walkRules((rule: Rule) => {
    if (rule.parent?.type === 'atrule') return;
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls((d) => { found.set(d.prop, d.value); });
  });
  return found;
}

/** Replace every `var(--rm-*)` in `value` with the theme's token value. */
export function resolveToken(value: string, theme: 'light' | 'dark'): string {
  const tokens = theme === 'light' ? LIGHT : DARK;
  let out = value;
  for (let i = 0; i < 5 && /var\(--/.test(out); i++) {
    out = out.replace(/var\((--[\w-]+)\)/g, (_, name: string) => tokens.get(name) ?? `UNKNOWN(${name})`);
  }
  return out.trim().toLowerCase();
}

/** Every recorded hook of `page` appears in `root` as often as before the change. */
export function expectHooks(root: ParentNode, page: HookPage): void {
  for (const [selector, count] of Object.entries(hooks.pages[page].hooks)) {
    expect(root.querySelectorAll(selector), `${page} ${selector}`).toHaveLength(count);
  }
}

/** No inline style attribute and no <style> element in `root`. */
export function expectNoInlineStyles(root: ParentNode): void {
  expect(root.querySelectorAll('[style]')).toHaveLength(0);
  expect(root.querySelectorAll('style')).toHaveLength(0);
}
