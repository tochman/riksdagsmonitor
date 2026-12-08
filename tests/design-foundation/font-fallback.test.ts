/**
 * @file tests/design-foundation/font-fallback.test.ts
 * @description Metric-matched fallback faces for the self-hosted web fonts
 * (NFR1, AC2.3.2, NFR6; Build and Test loop-back 2). The web fonts use
 * `font-display: swap`, so text is first drawn in a local font and redrawn
 * when Source Serif 4 and Public Sans arrive. Each fallback face points at a
 * local font only and scales it (`size-adjust`) and sets its vertical
 * metrics (`ascent-override`, `descent-override`, `line-gap-override`) so it
 * takes the same room as the web font, and the long article headings do not
 * rewrap and push the article down when the swap happens.
 *
 * The expected overrides are worked out here from the fonts' own metrics, so
 * the test fails if the numbers in `tokens.css` drift from the metrics:
 *  - Source Serif 4 and Public Sans: read from the shipped `public/fonts/*-latin-*.woff2`
 *    (head, hhea, OS/2, cmap and hmtx tables).
 *  - Georgia and Arial: the published constants Capsize lists
 *    (`@capsizecss/metrics`), as recorded in the unit's `code-summary.md`.
 *  - Times New Roman: read from Liberation Serif, which is metric-compatible
 *    with it (same unitsPerEm, ascender, descender, line gap and advances).
 *
 * `xWidthAvg` is the English-letter-frequency weighted average advance of
 * a–z and space (the Capsize method), in font units.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import postcss, { type AtRule, type Declaration } from 'postcss';
import { lightTokens, readFoundationCss } from './css-tokens.js';

interface FontMetrics {
  readonly unitsPerEm: number;
  readonly ascent: number;
  readonly descent: number;
  readonly lineGap: number;
  readonly xWidthAvg: number;
}

const SOURCE_SERIF_4: FontMetrics = { unitsPerEm: 1000, ascent: 1036, descent: -335, lineGap: 0, xWidthAvg: 476 };
const PUBLIC_SANS: FontMetrics = { unitsPerEm: 2000, ascent: 1900, descent: -450, lineGap: 0, xWidthAvg: 908 };
const GEORGIA: FontMetrics = { unitsPerEm: 2048, ascent: 1878, descent: -449, lineGap: 0, xWidthAvg: 904 };
const TIMES_NEW_ROMAN: FontMetrics = { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, xWidthAvg: 819 };
const ARIAL: FontMetrics = { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, xWidthAvg: 904 };

interface Overrides {
  readonly sizeAdjust: number;
  readonly ascent: number;
  readonly descent: number;
  readonly lineGap: number;
}

/** The overrides (in percent) that make `local` take the room of `web`. */
function expectedOverrides(web: FontMetrics, local: FontMetrics): Overrides {
  const sizeAdjust = (web.xWidthAvg / web.unitsPerEm) / (local.xWidthAvg / local.unitsPerEm);
  const pct = (units: number): number => (Math.abs(units) / web.unitsPerEm / sizeAdjust) * 100;
  return { sizeAdjust: sizeAdjust * 100, ascent: pct(web.ascent), descent: pct(web.descent), lineGap: pct(web.lineGap) };
}

interface Face {
  readonly family: string;
  readonly decls: ReadonlyMap<string, string>;
}

const tokensCss = readFoundationCss('tokens.css');

function fontFaces(css: string): Face[] {
  const faces: Face[] = [];
  postcss.parse(css).walkAtRules('font-face', (rule: AtRule) => {
    const decls = new Map<string, string>();
    rule.walkDecls((decl: Declaration) => {
      decls.set(decl.prop, decl.value);
    });
    faces.push({ family: (decls.get('font-family') ?? '').replace(/["']/g, '').trim(), decls });
  });
  return faces;
}

/** The fonts named by `local(...)` in a `src` value, unquoted. */
function localNames(src: string): string[] {
  return [...src.matchAll(/local\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((m) => m[2].trim());
}

/** The families of a font stack, unquoted. */
function stack(value: string): string[] {
  return value.split(',').map((f) => f.trim().replace(/^["']|["']$/g, ''));
}

const percent = (value: string | undefined): number => {
  const match = /^(\d+(?:\.\d+)?)%$/.exec((value ?? '').trim());
  return match ? Number(match[1]) : Number.NaN;
};

function face(family: string): Face {
  const found = fontFaces(tokensCss).find((f) => f.family === family);
  if (!found) throw new Error(`no @font-face for "${family}" in styles/foundation/tokens.css`);
  return found;
}

/** The face points at `locals` only and carries the overrides worked out from the metrics (to 0.1 percentage point). */
function expectMatchedFace(family: string, locals: readonly string[], expected: Overrides): void {
  const { decls } = face(family);
  expect(localNames(decls.get('src') ?? '')).toEqual(expect.arrayContaining([...locals]));
  const actual = {
    sizeAdjust: percent(decls.get('size-adjust')),
    ascent: percent(decls.get('ascent-override')),
    descent: percent(decls.get('descent-override')),
    lineGap: percent(decls.get('line-gap-override')),
  };
  (Object.keys(expected) as (keyof Overrides)[]).forEach((key) => {
    expect(actual[key], `${family} ${key}`).toBeCloseTo(expected[key], 1);
  });
}

describe('metric-matched fallback faces for the web fonts (NFR1, AC2.3.2)', () => {
  it('scales local Georgia, then a Times New Roman compatible serif, to Source Serif 4', () => {
    expectMatchedFace('Source Serif 4 Fallback', ['Georgia'], expectedOverrides(SOURCE_SERIF_4, GEORGIA));
    expectMatchedFace('Source Serif 4 Fallback Times', ['Times New Roman', 'Liberation Serif', 'Tinos'], expectedOverrides(SOURCE_SERIF_4, TIMES_NEW_ROMAN));
  });

  it('scales local Arial, Helvetica or a metric-compatible sans to Public Sans', () => {
    expectMatchedFace('Public Sans Fallback', ['Arial', 'Helvetica', 'Liberation Sans', 'Arimo'], expectedOverrides(PUBLIC_SANS, ARIAL));
  });

  it('lists the fallback families straight after the web font and before the generic stack', () => {
    const tokens = lightTokens(tokensCss);
    expect(stack(tokens.get('--rm-font-heading') ?? '').slice(0, 3)).toEqual(['Source Serif 4', 'Source Serif 4 Fallback', 'Source Serif 4 Fallback Times']);
    expect(stack(tokens.get('--rm-font-heading') ?? '').at(-1)).toBe('serif');
    expect(stack(tokens.get('--rm-font-text') ?? '').slice(0, 2)).toEqual(['Public Sans', 'Public Sans Fallback']);
    expect(stack(tokens.get('--rm-font-text') ?? '').at(-1)).toBe('sans-serif');
  });

  it('loads nothing remote for a fallback face and leaves the web fonts as they are (NFR6)', () => {
    const faces = fontFaces(tokensCss);
    const fallbacks = faces.filter((f) => / Fallback( |$)/.test(f.family));
    expect(fallbacks.map((f) => f.family).sort()).toEqual(['Public Sans Fallback', 'Source Serif 4 Fallback', 'Source Serif 4 Fallback Times']);
    fallbacks.forEach((f) => {
      const src = f.decls.get('src') ?? '';
      expect(src, `${f.family} src`).not.toMatch(/url\(/);
      expect(src.replace(/local\([^)]*\)/g, '').replace(/[\s,]/g, ''), `${f.family} src has only local() fonts`).toBe('');
    });
    const webFonts = faces.filter((f) => !fallbacks.includes(f));
    expect(webFonts).toHaveLength(4);
    webFonts.forEach((f) => {
      expect(f.decls.get('font-display')).toBe('swap');
      expect(f.decls.get('src')).toMatch(/^url\('\/fonts\/[a-z0-9-]+\.woff2'\) format\('woff2'\)$/);
    });
  });
});
