/**
 * @module tests/newsroom/collect/import-graph.test
 * @description Collect makes no Claude call and reads no Supabase data
 * (US-0207, U2: NFR2.5, NFR5.3, NFR4.5). A second check beside the ESLint
 * block: no file under `scripts/newsroom/collect/`, `bundle/` or the entry
 * `collect.ts` imports `claude/` or Supabase, or names `SUPABASE_` or
 * `ANTHROPIC_API_KEY`; and `bundle/` imports nothing from `collect/`.
 */

import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = path.join(process.cwd(), 'scripts/newsroom');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith('.ts') ? [full] : [];
  });
}

function importsOf(source: string): string[] {
  return [...source.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((match) => match[1]);
}

const COLLECT_FILES = [...sourceFiles(path.join(ROOT, 'collect')), ...sourceFiles(path.join(ROOT, 'bundle')), path.join(ROOT, 'collect.ts')];

describe('collect import graph', () => {
  it('scans the collect, bundle and entry files', () => {
    expect(COLLECT_FILES.length).toBeGreaterThanOrEqual(20);
  });

  it.each(COLLECT_FILES.map((file) => [path.relative(process.cwd(), file), file]))('%s imports no Claude client and no Supabase', (_name, file) => {
    const source = fs.readFileSync(file, 'utf8');
    for (const specifier of importsOf(source)) {
      expect(specifier).not.toMatch(/(^|\/)claude(\/|$)/);
      expect(specifier).not.toMatch(/supabase/i);
      expect(specifier).not.toMatch(/^@anthropic-ai\//);
    }
    expect(source).not.toContain('SUPABASE_');
    expect(source).not.toContain('ANTHROPIC_API_KEY');
  });

  it('keeps bundle/ free of collect/, so U4 imports the contract without the fetch code', () => {
    for (const file of sourceFiles(path.join(ROOT, 'bundle'))) {
      for (const specifier of importsOf(fs.readFileSync(file, 'utf8'))) expect(specifier).not.toMatch(/(^|\/)collect(\/|\.js$)/);
    }
  });
});
