/**
 * @file tests/theme-init-ssot.test.ts
 * @description Verify that the inline anti-flash theme bootstrap shipped by
 * every page template is derived from the single canonical source file
 * `js/theme-init.js` (via `scripts/shared/theme-init.ts`). This prevents
 * the bootstrap from drifting across templates and guarantees the minifier
 * produced a working IIFE. Every generated page carries exactly those
 * bytes (US1.11): the normaliser re-inlines them into the static pages.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import { THEME_INIT_INLINE, THEME_INIT_SCRIPT_TAG } from '../scripts/shared/theme-init.js';

const REPO_ROOT = resolve(__dirname, '..');
const CANONICAL = readFileSync(resolve(REPO_ROOT, 'js', 'theme-init.js'), 'utf-8');

/** Folders that hold build output, fixtures or records rather than site pages. */
const NOT_PAGES = new Set(['node_modules', 'dist', 'coverage', 'builds', 'aidlc', '.cache', '.git', '.vitest', 'cypress', 'tests', 'scripts', 'docs', 'public']);

/** Inline anti-flash bootstraps: any `<script>` that sets data-theme from the stored key. */
const INLINE_BOOTSTRAP_RE = /<script>\(function\(\)\{var (?:k|key)='riksdagsmonitor-theme';[\s\S]*?<\/script>/g;

function walkHtml(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!NOT_PAGES.has(entry.name)) walkHtml(join(dir, entry.name), out);
    } else if (entry.name.endsWith('.html')) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

/** Every site page in the repository that carries an inline theme bootstrap. */
function generatedPagesWithBootstrap(): { path: string; scripts: string[] }[] {
  return walkHtml(REPO_ROOT)
    .map((file) => ({ path: relative(REPO_ROOT, file), scripts: readFileSync(file, 'utf-8').match(INLINE_BOOTSTRAP_RE) ?? [] }))
    .filter(({ scripts }) => scripts.length > 0);
}

describe('shared/theme-init (single source of truth)', () => {
  it('exports a non-empty inline string', () => {
    expect(typeof THEME_INIT_INLINE).toBe('string');
    expect(THEME_INIT_INLINE.length).toBeGreaterThan(50);
  });

  it('wraps the inline script in a <script> tag', () => {
    expect(THEME_INIT_SCRIPT_TAG.startsWith('<script>')).toBe(true);
    expect(THEME_INIT_SCRIPT_TAG.endsWith('</script>')).toBe(true);
    expect(THEME_INIT_SCRIPT_TAG).toContain(THEME_INIT_INLINE);
  });

  it('minified output uses the same storage key as the canonical source', () => {
    expect(THEME_INIT_INLINE).toContain("'riksdagsmonitor-theme'");
    expect(CANONICAL).toContain("'riksdagsmonitor-theme'");
  });

  it('minified output preserves all semantic tokens from the canonical source', () => {
    // These are the irreducible behaviour tokens; dropping any one would
    // break anti-flash theme restoration.
    const must = [
      'localStorage.getItem',
      'localStorage.removeItem',
      "setAttribute('data-theme'",
    ];
    for (const token of must) {
      expect(THEME_INIT_INLINE).toContain(token);
    }
    // With nothing stored, the computer's setting picks the theme (US1.11,
    // FR4.1). This replaces the earlier light-by-default rule (old AC1.6.1).
    expect(THEME_INIT_INLINE).toContain("matchMedia('(prefers-color-scheme: dark)')");
    expect(CANONICAL).toContain("matchMedia('(prefers-color-scheme: dark)')");
  });

  it('the fallback copy in scripts/shared/theme-init.ts follows the computer setting too', () => {
    const helper = readFileSync(resolve(REPO_ROOT, 'scripts', 'shared', 'theme-init.ts'), 'utf-8');
    const fallback = /return "(\(function\(\)\{[^"]+)";/.exec(helper)?.[1];
    expect(fallback).toBeDefined();
    expect(fallback).toContain("matchMedia('(prefers-color-scheme: dark)')");
    expect(fallback).not.toMatch(/t='light';\}/);
  });

  it('the inlined bytes are identical on every generated page', () => {
    const pages = generatedPagesWithBootstrap();
    expect(pages.length).toBeGreaterThan(100);
    const different = pages.filter(({ scripts }) => scripts.length !== 1 || scripts[0] !== THEME_INIT_SCRIPT_TAG).map(({ path }) => path);
    expect(different.slice(0, 10)).toEqual([]);
    expect(different).toHaveLength(0);
  });

  it('minified output is syntactically valid JavaScript (IIFE executes)', () => {
    // Execute in a sandbox that mimics the browser globals the IIFE touches.
    const mockStorage = new Map<string, string>();
    const win: Record<string, unknown> = {
      matchMedia: (_q: string) => ({ matches: false }),
    };
    const doc: Record<string, unknown> = {
      documentElement: {
        _theme: null as string | null,
        setAttribute(name: string, value: string) {
          if (name === 'data-theme') { (this as { _theme: string | null })._theme = value; }
        },
      },
    };
    const localStorage = {
      getItem: (k: string) => mockStorage.has(k) ? mockStorage.get(k)! : null,
      setItem: (k: string, v: string) => { mockStorage.set(k, v); },
      removeItem: (k: string) => { mockStorage.delete(k); },
    };
    const fn = new Function('window', 'document', 'localStorage', THEME_INIT_INLINE);
    expect(() => fn(win, doc, localStorage)).not.toThrow();
    // With empty storage + prefers-color-scheme:dark=false, theme should be 'light'
    expect((doc.documentElement as { _theme: string })._theme).toBe('light');
  });

  it('minified output is substantially smaller than the canonical source', () => {
    // Rough sanity check: minifier must strip at least the JSDoc header,
    // which alone is ~400 bytes.
    expect(THEME_INIT_INLINE.length).toBeLessThan(CANONICAL.length);
  });
});
