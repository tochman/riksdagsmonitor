/**
 * @file tests/dashboard-framework/styles.test.ts
 * @description Layout stability of the dashboard section (U5, Step 17a,
 * Lighthouse 90). While a view loads, the static section holds only its title
 * and "Loading the data…". It must reserve at least one screen of height, so
 * the "More dashboards" links below it start off screen and do not jump when
 * the view fills in (cumulative layout shift).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readFoundationCss, stripCssComments } from '../design-foundation/css-tokens.js';

/** The declarations of the first rule whose selector is exactly `selector`. */
function ruleBody(css: string, selector: string): string | null {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1]!.split(',').map((s) => s.trim());
    if (selectors.includes(selector)) return match[2]!;
  }
  return null;
}

describe('dashboard.css: the loading section', () => {
  const css = stripCssComments(readFoundationCss('dashboard.css'));

  it('reserves at least one screen of block size while the section is busy', () => {
    const body = ruleBody(css, '.rm-dashboard[aria-busy="true"]');
    expect(body).not.toBeNull();
    expect(body).toMatch(/min-block-size:\s*100vh/);
    expect(body).toMatch(/min-block-size:\s*100svh/);
  });

  it('keeps no reserved height once the view has loaded', () => {
    const base = ruleBody(css, '.rm-dashboard') ?? '';
    expect(base).not.toMatch(/min-block-size/);
  });

  it('uses a logical property, not height or min-height', () => {
    const body = ruleBody(css, '.rm-dashboard[aria-busy="true"]') ?? '';
    expect(body).not.toMatch(/(^|[;\s])(min-)?height\s*:/);
  });
});
