/**
 * @module tests/newsroom/analyse/imports
 * @description Analyse runs no program, knows no GitHub and reaches Claude
 * only through the gateway it is given; and the publish job can read the
 * outcomes without any of it (US-0207, U4: NFR1.1, NFR6.1).
 */

import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = path.join(process.cwd(), 'scripts/newsroom');
const ANALYSE = path.join(ROOT, 'analyse');
const FILES = fs.readdirSync(ANALYSE).filter((name) => name.endsWith('.ts')).map((name) => path.join(ANALYSE, name));

function importsOf(file: string): string[] {
  return [...fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((match) => match[1]);
}

/** The file and everything of `scripts/` it pulls in. */
function reach(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const specifier of importsOf(file)) {
    if (specifier.startsWith('.')) reach(path.resolve(path.dirname(file), specifier).replace(/\.js$/, '.ts'), seen);
  }
  return seen;
}

describe('the imports of analyse', () => {
  it('scans every module', () => {
    expect(FILES.length).toBe(16);
  });

  it.each(FILES.map((file) => [path.basename(file), file]))('%s runs no program and builds no client', (_name, file) => {
    for (const specifier of importsOf(file)) {
      expect(specifier).not.toMatch(/child_process|octokit|@actions\/|github/i);
      expect(specifier).not.toMatch(/claude\/client/);
    }
  });

  it('leaves the publish job free of the rest of analyse and of every file operation', () => {
    for (const name of ['outcome.ts', 'summary.ts']) {
      const files = [...reach(path.join(ANALYSE, name))];
      const inAnalyse = files.filter((file) => file.startsWith(ANALYSE)).map((file) => path.basename(file)).sort();
      expect(inAnalyse).toEqual(name === 'outcome.ts' ? ['outcome.ts'] : ['outcome.ts', 'summary.ts']);
      expect(files.filter((file) => file.includes('/newsroom/review/')).map((file) => path.basename(file))).toEqual(['outcome.ts']);
      expect(files.filter((file) => file.includes('/claude/') || file.includes('/collect/') || file.includes('/render-lib/'))).toEqual([]);
      for (const file of files) for (const specifier of importsOf(file)) expect(specifier).not.toMatch(/^node:fs/);
    }
  });
});
