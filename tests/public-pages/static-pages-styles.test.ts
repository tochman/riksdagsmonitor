/**
 * @module Tests/PublicPages/StaticPagesStyles
 * @description The long-text, open data, political-intelligence and
 * sitemap rules in `styles/foundation/pages.css` (US-0405 U8, FR1.2–FR1.5,
 * NFR6): the two text pages carry no page stylesheet of their own, every
 * rule is built from --rm-* tokens, with no gradient, image, scan line or
 * literal colour, square panels and tables, the privacy and open data
 * tables stack below the stack breakpoint, the stacked rows mirror right
 * to left, and the CSS stays within the recorded baseline.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { bundle } from 'lightningcss';
import postcss, { type AtRule, type Declaration, type Rule } from 'postcss';
import { describe, it, expect } from 'vitest';

import { listOpenDataFiles, renderOpenDataPage } from '../../scripts/generate-content-pages/open-data.js';
import { renderPrivacyPage } from '../../scripts/generate-content-pages/privacy.js';
import { generatePoliticalIntelligenceHtml } from '../../scripts/political-intelligence/render/page.js';
import { generateSitemapHtml } from '../../scripts/sitemap-html/render/page.js';
import baseline from '../design-foundation/css-baseline.json' with { type: 'json' };
import { REPO_ROOT, lightTokens, readFoundationCss, readRepoCss } from '../design-foundation/css-tokens.js';
import { fixturePath } from './fixtures.js';

/** A selector that belongs to the long-text, open data, political-intelligence or sitemap rules. */
const STATIC_SELECTOR = /\.(pi-|sitemap-|rm-open-data|rm-toc|rm-lead|rm-page--long-text|rm-table)\b/;

const tokens = lightTokens(readFoundationCss('tokens.css'));
const STACK_BELOW = tokens.get('--rm-stack-below')!;
const BELOW = `(max-width: ${Number.parseInt(STACK_BELOW, 10) - 0.02}px)`;

interface StaticDecl {
  readonly selector: string;
  readonly media: string;
  readonly decl: Declaration;
}

function staticDeclarations(): StaticDecl[] {
  const found: StaticDecl[] = [];
  postcss.parse(readRepoCss('styles/foundation/pages.css')).walkRules((rule: Rule) => {
    if (!rule.selectors.some((s) => STATIC_SELECTOR.test(s))) return;
    const parent = rule.parent as AtRule | undefined;
    const media = parent?.type === 'atrule' && parent.name === 'media' ? parent.params : '';
    rule.walkDecls((decl) => { found.push({ selector: rule.selector, media, decl }); });
  });
  return found;
}

const decls = staticDeclarations();
const where = (d: StaticDecl): string => `${d.media ? `@media ${d.media} ` : ''}${d.selector} { ${d.decl.prop}: ${d.decl.value} }`;

function resolveVars(value: string): string {
  let out = value;
  for (let i = 0; i < 5 && /var\(--/.test(out); i++) {
    out = out.replace(/var\((--[\w-]+)\)/g, (_, name: string) => tokens.get(name) ?? `UNKNOWN(${name})`);
  }
  return out;
}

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
const PHYSICAL = /^(margin|padding|border)-(left|right)|^(left|right)$|^(float|clear)$/;

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

const FILES = listOpenDataFiles(fixturePath('cia-data'), { hrefBase: '../cia-data/', buildDate: '2026-12-06' });
const PI_HTML = generatePoliticalIntelligenceHtml('en');
const SITEMAP_HTML = generateSitemapHtml('en', new Map());

describe('static page styles (US-0405 U8, FR1.2–FR1.5, NFR6)', () => {
  it('keeps the political-intelligence and sitemap rules in pages.css, built only from --rm-* tokens', () => {
    for (const html of [PI_HTML, SITEMAP_HTML]) {
      expect(parse(html).querySelectorAll('style')).toHaveLength(0);
    }
    for (const prefix of ['.pi-', '.sitemap-', '.rm-open-data']) {
      expect(decls.some((d) => d.selector.includes(prefix)), prefix).toBe(true);
    }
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

  it('has no gradient, image, scan line, shadow or hex colour in those rules', () => {
    const banned = decls.filter(({ decl }) => /gradient\(|url\(|repeating-|#[0-9a-f]{3,8}\b/i.test(decl.value)
      || /^(box-shadow|text-shadow|filter|backdrop-filter)$/.test(decl.prop));
    expect(banned.map(where)).toEqual([]);
  });

  it('keeps panels and tables square: no radius above 4 px', () => {
    const tooRound = decls.filter(({ decl }) => /radius/.test(decl.prop) && maxPx(resolveVars(decl.value)) > 4);
    expect(tooRound.map(where)).toEqual([]);
  });

  it('stacks the privacy and open data tables below the stack breakpoint, with labels from data-label', () => {
    expect(STACK_BELOW).toBe('600px');
    for (const doc of [parse(renderPrivacyPage('en')), parse(renderOpenDataPage(FILES))]) {
      const table = doc.querySelector('main table')!;
      expect(table.className).toBe('rm-table');
      expect(table.closest('.rm-table-scroll')).toBeNull();
    }
    const stacked = decls.filter(({ media }) => media === BELOW);
    expect(stacked.some((d) => /\.rm-table tr\b/.test(d.selector) && d.decl.prop === 'display' && d.decl.value === 'block')).toBe(true);
    expect(stacked.some((d) => /\.rm-table td\[data-label\]::before/.test(d.selector) && d.decl.prop === 'content' && d.decl.value === 'attr(data-label)')).toBe(true);
    // Nothing in the open data rules keeps the table wider than a phone.
    expect(decls.filter((d) => d.selector.includes('rm-open-data') && /^(min-(inline-size|width)|white-space)$/.test(d.decl.prop)).map(where)).toEqual([]);
  });

  it('mirrors right to left: logical properties only, so the stacked label and value swap sides', () => {
    const physical = decls.filter(({ decl }) => PHYSICAL.test(decl.prop) || (decl.prop === 'text-align' && /\b(left|right)\b/.test(decl.value)));
    expect(physical.map(where)).toEqual([]);
    const cell = decls.filter((d) => d.media === BELOW && /\.rm-table td$/.test(d.selector.trim()));
    expect(cell.some(({ decl }) => decl.prop === 'display' && decl.value === 'grid')).toBe(true);
    expect(decls.some((d) => /\.rm-table th\b/.test(d.selector) && d.decl.prop === 'text-align' && d.decl.value === 'start')).toBe(true);
  });

  it('keeps the political-intelligence, sitemap and politician page CSS at or below the recorded baseline (NFR6)', () => {
    const { code } = bundle({ filename: resolve(REPO_ROOT, 'styles.css'), minify: true });
    const politician = readFileSync(resolve(REPO_ROOT, 'politician-dashboard.html'), 'utf8');
    const pages: Record<string, string> = {
      'political-intelligence.html': PI_HTML,
      'sitemap.html': SITEMAP_HTML,
      'politician-dashboard.html': politician,
    };
    const recorded: Record<string, number> = { ...baseline.pageKinds.static.pages, ...baseline.pageKinds.dashboard.pages };
    for (const [page, html] of Object.entries(pages)) {
      const inline = [...parse(html).querySelectorAll('style')].reduce((n, s) => n + Buffer.byteLength(s.textContent ?? ''), 0);
      const own = recorded[page]! - baseline.sharedStylesheet.distBytes;
      expect(code.byteLength + inline, page).toBeLessThanOrEqual(baseline.sharedStylesheet.sourceBundleBytes + own);
    }
  });
});
