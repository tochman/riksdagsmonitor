/**
 * @module Tests/PublicPages/DashboardStyles
 * @description The Direction A dashboard, chart panel and hub rules
 * (US-0405 U5, US1.8, FR1.2–FR1.5, NFR6): `styles/foundation/dashboard.css`,
 * the dashboard rules in `styles/foundation/layout.css` and what is left of
 * the legacy `dashboard/styles.css`. Tokens only, no gradient, image, glow
 * or scan lines, square panels, the hub table stacking below the stack
 * breakpoint with logical properties (so right to left swaps the label and
 * value), no legacy override of the foundation's type, colour or tables,
 * and the CSS within the recorded baseline.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { resolve } from 'node:path';

import { bundle } from 'lightningcss';
import postcss, { type AtRule, type Declaration, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';

import baseline from '../design-foundation/css-baseline.json' with { type: 'json' };
import { REPO_ROOT, lightTokens, readFoundationCss, readRepoCss } from '../design-foundation/css-tokens.js';

/** A selector that belongs to the dashboards, their chart panels or the hub. */
const DASHBOARD_SELECTOR = /\.(rm-dashboard|rm-hub|rm-page--dashboard|rm-values|rm-more-charts|rm-table-scroll|rm-card-grid|rm-gate-offer|chart-|dashboard-)|#(riskHeatMap|seasonal-heatmap|severity-heatmap|coalitionNetwork|alignmentHeatMap|risk-dashboard|coalition-dashboard)/;
const LEGACY = 'dashboard/styles.css';

const tokens = lightTokens(readFoundationCss('tokens.css'));
const STACK_BELOW = tokens.get('--rm-stack-below')!;
const BELOW = `(max-width: ${Number.parseInt(STACK_BELOW, 10) - 0.02}px)`;

interface Decl {
  readonly file: string;
  readonly selectors: readonly string[];
  /** The enclosing at-rules, outermost first (`media (max-width: …)`). */
  readonly atRules: readonly string[];
  readonly decl: Declaration;
}

function atRulesOf(rule: Rule): string[] {
  const out: string[] = [];
  for (let node = rule.parent; node && node.type !== 'root'; node = node.parent) {
    if (node.type === 'atrule') out.unshift(`${(node as AtRule).name} ${(node as AtRule).params}`);
  }
  return out;
}

function declarations(file: string, only: RegExp | null): Decl[] {
  const found: Decl[] = [];
  postcss.parse(readRepoCss(file)).walkRules((rule: Rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test((rule.parent as AtRule).name)) return;
    if (only && !rule.selectors.some((s) => only.test(s))) return;
    const selectors = rule.selectors.map((s) => s.trim().replace(/\s+/g, ' '));
    rule.walkDecls((decl) => { found.push({ file, selectors, atRules: atRulesOf(rule), decl }); });
  });
  return found;
}

const FOUNDATION = [...declarations('styles/foundation/dashboard.css', null), ...declarations('styles/foundation/layout.css', DASHBOARD_SELECTOR)];
const legacy = (): Decl[] => declarations(LEGACY, null);
const where = (d: Decl): string => `${d.file}: ${d.atRules.map((a) => `@${a} `).join('')}${d.selectors.join(', ')} { ${d.decl.prop}: ${d.decl.value} }`;
const ruleFor = (decls: readonly Decl[], test: RegExp): Decl[] => decls.filter((d) => d.selectors.some((s) => test.test(s)));

/** Replace every `var(--rm-*)` with its light-theme token value. */
function resolveVars(value: string): string {
  let out = value;
  for (let i = 0; i < 5 && /var\(--/.test(out); i++) {
    out = out.replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (_, name: string) => tokens.get(name) ?? `UNKNOWN(${name})`);
  }
  return out;
}

/** The largest radius in px; Infinity for a percentage or a value that is not a token. */
function maxRadiusPx(value: string): number {
  return Math.max(0, ...resolveVars(value).split(/\s+/).map((part) => {
    const m = /^(-?[\d.]+)(rem|px)?$/.exec(part.trim());
    return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : Number.POSITIVE_INFINITY;
  }));
}

const COLOUR_PROP = /^(color|background(-color)?|fill|stroke|outline(-color)?|border(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?(-color)?|text-decoration(-color)?|caret-color|accent-color)$/;
const SPACE_PROP = /^(margin|padding)(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?$|^(gap|row-gap|column-gap)$/;
const TYPE_PROP = /^(font-size|font-family|line-height)$/;
const LITERAL_COLOUR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch)\(|\b(white|black|red|blue|green|gr[ae]y|yellow)\b/i;
const PHYSICAL = /^(margin|padding|border)-(left|right)|^(left|right)$|^float$/;

function notTokens({ decl }: Decl): boolean {
  if (decl.prop.startsWith('--')) return true;
  if (/var\(--(?!rm-)/.test(decl.value)) return true;
  if (COLOUR_PROP.test(decl.prop) && LITERAL_COLOUR.test(decl.value)) return true;
  if (SPACE_PROP.test(decl.prop)) return !decl.value.split(/\s+(?![^(]*\))/).every((part) => /^(0|auto|var\(--rm-space-\d\))$/.test(part));
  if (TYPE_PROP.test(decl.prop)) return !/^(inherit|calc\()?var\(--rm-(font|line-height)[\w-]*\)/.test(decl.value);
  return false;
}

describe('dashboard and hub styles (US-0405 U5, US1.8, FR1.2–FR1.5, NFR6)', () => {
  it('uses only --rm-* tokens for colour, space and type in the dashboard, chart panel and hub rules', () => {
    for (const part of [/\.rm-hub-table\b/, /\.rm-hub-title\b/, /\.rm-dashboard-name\b/, /\.rm-dashboard-summary\b/, /\.rm-dashboard-related-list\b/]) {
      expect(ruleFor(FOUNDATION, part).length, `a rule for ${part.source}`).toBeGreaterThan(0);
    }
    expect(FOUNDATION.filter(notTokens).map(where)).toEqual([]);
  });

  it('has no gradient, image, glow or scan-line pattern in those rules, nor in what is left of dashboard/styles.css', () => {
    const decorative = (d: Decl): boolean =>
      /gradient\(|url\(/.test(d.decl.value) || /^(box-shadow|text-shadow)$/.test(d.decl.prop) || (d.decl.prop === 'filter' && /drop-shadow|blur/.test(d.decl.value));
    expect(FOUNDATION.filter(decorative).map(where)).toEqual([]);
    expect(legacy().filter(decorative).map(where)).toEqual([]);
    expect(readRepoCss(LEGACY)).not.toMatch(/scan-?line|cyberpunk|glow/i);
  });

  it('gives chart panels and the hub table no radius above 4 px', () => {
    const radii = [...FOUNDATION, ...legacy()].filter(({ decl }) => /radius/.test(decl.prop));
    expect(radii.filter(({ decl }) => maxRadiusPx(decl.value) > 4).map(where)).toEqual([]);
  });

  it('stacks the hub table below --rm-stack-below, with logical properties so right to left swaps label and value', () => {
    expect(STACK_BELOW).toBe('600px');
    const pages = declarations('styles/foundation/pages.css', /\.rm-table\b/);
    const stackedCell = pages.find((d) => d.atRules.includes(`media ${BELOW}`) && d.selectors.includes('.rm-table td') && d.decl.prop === 'display');
    expect(stackedCell?.decl.value, 'stacked cells lay out label and value on a grid, which follows the writing direction').toBe('grid');
    const hub = ruleFor(FOUNDATION, /\.rm-hub/);
    expect(hub.some((d) => d.selectors.some((s) => /\.rm-hub-table \[data-rm-access\]/.test(s)) && d.decl.prop === 'display'), 'the access cell sets its lock and word in a row').toBe(true);
    const physical = [...hub, ...pages.filter((d) => d.atRules.includes(`media ${BELOW}`))]
      .filter(({ decl }) => PHYSICAL.test(decl.prop) || (decl.prop === 'text-align' && /left|right/.test(decl.value)));
    expect(physical.map(where)).toEqual([]);
  });

  it('keeps dashboard/styles.css from overriding the foundation type, colours or tables', () => {
    const decls = legacy();
    expect(decls.length).toBeGreaterThan(0);
    const overrides = decls.filter((d) =>
      d.atRules.some((a) => /prefers-color-scheme/.test(a))
      || d.selectors.some((s) => /html\[data-theme|^(html|body|a|h[1-6]|table|th|td|caption)\b|\b(table|th|td)$/.test(s))
      || /^font(-family)?$/.test(d.decl.prop)
      || notTokens(d));
    expect(overrides.map(where)).toEqual([]);
  });

  it('keeps the CSS for the hub and a dashboard page at or below the recorded baseline (NFR6)', () => {
    const shared = bundle({ filename: resolve(REPO_ROOT, 'styles.css'), minify: true }).code.byteLength;
    const hubOwn = bundle({ filename: resolve(REPO_ROOT, LEGACY), minify: true }).code.byteLength;
    const { pages } = baseline.pageKinds.dashboard;
    const sharedBudget = baseline.sharedStylesheet.sourceBundleBytes;
    expect(shared, 'styles.css').toBeLessThanOrEqual(sharedBudget);
    expect(hubOwn, 'dashboard/styles.css').toBeLessThanOrEqual(pages['dashboard/index.html'] - baseline.sharedStylesheet.distBytes);
    expect(pages['dashboards/parties.html']).toBe(baseline.sharedStylesheet.distBytes);
  });

  it('keeps no rules for the old Coalitions charts, which went with the old module (US-0106 U9)', () => {
    const old = /#(coalitionNetwork|alignmentHeatMap)\b|#coalition-dashboard \.chart-card/;
    const left = [...declarations('styles/foundation/dashboard.css', null), ...legacy()].filter((d) => d.selectors.some((s) => old.test(s)));
    expect(left.map(where)).toEqual([]);
  });
});
