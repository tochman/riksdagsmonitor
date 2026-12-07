/**
 * @module Tests/PublicPages/NewsStyles
 * @description The news-list, article and vote rules in
 * `styles/foundation/pages.css`, `layout.css` and
 * `styles/components/article-scannability.css` (US-0405 U4, US1.7
 * AC1.7.2, the look part of AC1.7.3, FR1.2–FR1.5, NFR6): the reading
 * measure inside the article bodies, the ruled-table look on the older
 * pages' tables, tokens only, no gradient or image, square panels, the vote
 * table's stacked rows below the stack breakpoint, and the CSS within the
 * baseline.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { resolve } from 'node:path';

import { bundle } from 'lightningcss';
import postcss, { type AtRule, type Declaration, type Rule } from 'postcss';
import { describe, it, expect } from 'vitest';

import baseline from '../design-foundation/css-baseline.json' with { type: 'json' };
import { REPO_ROOT, lightTokens, readFoundationCss, readRepoCss } from '../design-foundation/css-tokens.js';

/** A selector that belongs to the news list, the articles (newer and older) or their votes. */
const NEWS_SELECTOR = /\.(rm-news|rm-article|rm-vote|news-|article-|rm-reader-guide|rm-source|rm-toc-|rm-methods|rm-political|rm-methodology|rm-disclosure|dashboard-table|data-table|comparison-table)|#articles-grid|#filter-kinds/;

const FILES = ['styles/foundation/pages.css', 'styles/foundation/layout.css', 'styles/components/article-scannability.css'];
const tokens = lightTokens(readFoundationCss('tokens.css'));
const STACK_BELOW = tokens.get('--rm-stack-below')!;

interface NewsDecl {
  readonly file: string;
  readonly selector: string;
  /** The selector list split at top-level commas (commas inside `:where()` stay). */
  readonly selectors: readonly string[];
  readonly media: string;
  readonly decl: Declaration;
}

function newsDeclarations(): NewsDecl[] {
  const found: NewsDecl[] = [];
  for (const file of FILES) {
    postcss.parse(readRepoCss(file)).walkRules((rule: Rule) => {
      if (!rule.selectors.some((s) => NEWS_SELECTOR.test(s))) return;
      const parent = rule.parent as AtRule | undefined;
      const media = parent?.type === 'atrule' && parent.name === 'media' ? parent.params : '';
      rule.walkDecls((decl) => { found.push({ file, selector: rule.selector, selectors: rule.selectors, media, decl }); });
    });
  }
  return found;
}

const decls = newsDeclarations();
const where = (d: NewsDecl): string => `${d.file}: ${d.media ? `@media ${d.media} ` : ''}${d.selector} { ${d.decl.prop}: ${d.decl.value} }`;
const selectorsOf = (d: NewsDecl): string[] => d.selectors.map((s) => s.trim().replace(/\s+/g, ' '));

/** Replace every `var(--rm-*)` with its light-theme token value. */
function resolveVars(value: string): string {
  let out = value;
  for (let i = 0; i < 5 && /var\(--/.test(out); i++) {
    out = out.replace(/var\((--[\w-]+)\)/g, (_, name: string) => tokens.get(name) ?? `UNKNOWN(${name})`);
  }
  return out;
}

/** The largest length in px in a resolved radius value (`0`, `4px`, `0.25rem 0`). */
function maxPx(value: string): number {
  return Math.max(0, ...value.split(/\s+/).map((part) => {
    const m = /^(-?[\d.]+)(rem|px)?$/.exec(part.trim());
    if (!m) throw new Error(`Cannot read a length from "${value}"`);
    return Number(m[1]) * (m[2] === 'rem' ? 16 : 1);
  }));
}

const COLOUR_PROP = /^(color|background(-color)?|fill|stroke|outline(-color)?|border(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?(-color)?|text-decoration(-color)?|caret-color|accent-color)$/;
const SPACE_PROP = /^(margin|padding)(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?$|^(gap|row-gap|column-gap)$/;
const TYPE_PROP = /^(font-size|font-family|line-height)$/;
const LITERAL_COLOUR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch)\(|\b(white|black|red|blue|green|gr[ae]y|yellow)\b/i;

describe('news and article styles (US-0405 U4, AC1.7.2, AC1.7.3, FR1.2–FR1.5, NFR6)', () => {
  it('applies the reading measure inside .rm-article-body and the older .article-content, not only to direct children', () => {
    const measure = decls.filter(({ decl }) => decl.prop === 'max-inline-size' && decl.value === 'var(--rm-measure)');
    for (const body of ['.rm-article-body', '.article-content']) {
      const inside = measure.filter((d) => selectorsOf(d).some((s) => new RegExp(`${body.replace('.', '\\.')}(?![\\w-])\\s+(?!>)`).test(s)));
      expect(inside.map(where), `a descendant rule under ${body}`).not.toEqual([]);
    }
  });

  it('gives the older tables the ruled-table look: a 4 px ink rule on top and fine rules between rows', () => {
    // `article.news-article`: the older pages' article. Generated articles
    // carry `news-article` on <body>, and their tables keep their own rules.
    for (const table of ['table.dashboard-table', '.data-table', '.comparison-table', 'article.news-article table']) {
      const own = decls.filter((d) => selectorsOf(d).includes(table));
      const top = own.find(({ decl }) => decl.prop === 'border-block-start' && /4px solid var\(--rm-color-ink\)/.test(decl.value));
      expect(top, `${table} top rule`).toBeDefined();
      const cells = decls.filter((d) => selectorsOf(d).some((s) => s === `${table} th` || s === `${table} td`));
      expect(cells.some(({ decl }) => decl.prop === 'border-block-end' && /var\(--rm-color-rule\)/.test(decl.value)), `${table} row rules`).toBe(true);
    }
  });

  it('uses only --rm-* custom properties for colour, space and type in news and article rules', () => {
    expect(decls.length).toBeGreaterThan(40);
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

  it('has no gradient, no image and no panel radius above 4 px in news and article rules', () => {
    const images = decls.filter(({ decl }) => /gradient\(|url\(/.test(decl.value));
    expect(images.map(where)).toEqual([]);
    const tooRound = decls.filter(({ decl }) => /radius/.test(decl.prop) && maxPx(resolveVars(decl.value)) > 4);
    expect(tooRound.map(where)).toEqual([]);
  });

  it('stacks the vote table rows below the stack breakpoint, row header first, with labels from data-label', () => {
    expect(STACK_BELOW).toBe('600px');
    const below = `(max-width: ${Number.parseInt(STACK_BELOW, 10) - 0.02}px)`;
    const stacked = decls.filter(({ media }) => media === below);
    expect(stacked.some((d) => selectorsOf(d).some((s) => s.startsWith('.rm-vote-table')) && d.decl.prop === 'display' && d.decl.value === 'block'),
      'vote rows as blocks').toBe(true);
    expect(stacked.some((d) => selectorsOf(d).some((s) => /\.rm-vote-table th\b/.test(s)) && d.decl.prop === 'font-family' && d.decl.value === 'var(--rm-font-heading)'),
      'row header first, in the heading face').toBe(true);
    const label = postcss.parse(readFoundationCss('pages.css')).nodes
      .filter((n): n is AtRule => n.type === 'atrule' && n.params === below)
      .some((at) => at.some((r) => r.type === 'rule' && /\.rm-table td\[data-label\]::before/.test(r.selector)
        && r.some((d) => d.type === 'decl' && d.prop === 'content' && d.value === 'attr(data-label)')));
    expect(label, 'labels from data-label').toBe(true);
  });

  it('keeps the news-list and article CSS at or below the recorded baseline (NFR6)', () => {
    const { code } = bundle({ filename: resolve(REPO_ROOT, 'styles.css'), minify: true });
    for (const kind of ['news-list', 'article'] as const) {
      const own = baseline.pageKinds[kind].maxBytes - baseline.sharedStylesheet.distBytes;
      const budget = baseline.sharedStylesheet.sourceBundleBytes + own;
      expect(code.byteLength + own, kind).toBeLessThanOrEqual(budget);
    }
  });
});
