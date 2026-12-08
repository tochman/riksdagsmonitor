/**
 * Vitest unit tests — page chrome lives in the Direction A frame, not in
 * a cross-family harmonisation block in styles.css.
 *
 * Until US-0405 U1, styles.css carried a "Cross-family chrome
 * harmonisation" block that unified the static (.site-header /
 * .site-footer) and generated-article (.rm-site-header / .rm-site-footer)
 * chrome families with cyan glass, sticky headers and hover transforms.
 * U1 deleted the older rules (US1.2): one frame (`styles/foundation/frame.css`,
 * markup from `scripts/render-lib/chrome`) now styles every header and
 * footer. These tests were updated on purpose to pin that, and keep the
 * guarantees the old block gave: touch targets, a visible focus ring and
 * no !important.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const styles = readFileSync(resolve(process.cwd(), 'styles.css'), 'utf8');
const frame = readFileSync(resolve(process.cwd(), 'styles/foundation/frame.css'), 'utf8');
const frameCode = frame.replace(/\/\*[\s\S]*?\*\//g, '');

describe('Page chrome (US-0405 U1)', () => {
  it('no longer carries the cross-family harmonisation block in styles.css', () => {
    expect(styles).not.toContain('Cross-family chrome harmonisation');
    expect(styles).not.toMatch(/:where\(\.site-header,\s*\.rm-site-header\)/);
    expect(styles).not.toMatch(/:where\(\.site-footer,\s*\.rm-site-footer\)/);
  });

  it('imports the frame into the foundation layer', () => {
    expect(styles).toContain("@import './styles/foundation/frame.css' layer(foundation);");
  });

  it('styles the shared header and footer in the frame', () => {
    expect(frameCode).toMatch(/\.rm-frame-header\[data-rm-frame="header"\]/);
    expect(frameCode).toMatch(/\.rm-frame-footer\[data-rm-frame="footer"\]/);
  });

  it('keeps 44 px touch targets through the --rm-touch token', () => {
    expect(frameCode).toMatch(/min-block-size:\s*var\(--rm-touch\)/);
    expect(frameCode).toMatch(/min-inline-size:\s*var\(--rm-touch\)/);
  });

  it('gives the skip link a visible focus outline', () => {
    expect(frameCode).toMatch(/\.rm-skip-link:focus-visible\s*\{[^}]*outline:/);
  });

  it('builds the frame from tokens only, with no older custom properties', () => {
    const vars = [...frameCode.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
    expect(vars.length).toBeGreaterThan(0);
    expect(vars.filter((v) => !v.startsWith('--rm-'))).toEqual([]);
  });

  it('moves only inside prefers-reduced-motion: no-preference', () => {
    expect(frameCode).toMatch(/@media\s*\(prefers-reduced-motion:\s*no-preference\)/);
    const outside = frameCode.replace(/@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{[\s\S]*?\}\s*\}/g, '');
    expect(outside).not.toMatch(/transition:/);
  });

  it('uses no !important declarations in the frame', () => {
    expect(frameCode).not.toMatch(/!\s*important/);
  });
});
