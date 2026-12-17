/**
 * @module tests/newsroom/review/imports
 * @description What the reviewers may load (US-0209: NFR4, NFR6). They read
 * untrusted text, so no module of theirs runs a program, opens a connection
 * or builds a Claude client: they get the gateway that they are given.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const REVIEW = path.join(process.cwd(), 'scripts/newsroom/review');
const FILES = fs.readdirSync(REVIEW, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts')).sort();

/** The modules that a file names, without the ones that are only types. */
function importsOf(file: string): string[] {
  const code = fs.readFileSync(path.join(REVIEW, file), 'utf8');
  return [...code.matchAll(/(?:^|\n)(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)'|\b(?:import|require)\s*\(\s*'([^']+)'/g)].map(([, name, called]) => name ?? called);
}

describe('the modules of the reviews', () => {
  it('are all scanned', () => {
    expect(FILES).toEqual([
      'claims.ts', 'correct.ts', 'guides.ts', 'outcome.ts', 'report.ts', 'request.ts', 'review.ts', 'weekly/articles.ts', 'weekly/job.ts', 'weekly/report.ts', 'weekly/week.ts',
    ]);
  });

  it.each(FILES)('%s runs no program, opens no connection and builds no client', (file) => {
    const imports = importsOf(file);
    for (const name of imports) {
      expect(name).not.toMatch(/child_process|node:(?:https?|net|tls|dns)|undici|anthropic|octokit|claude\/(?:client|gateway)|publish\//);
      if (!name.startsWith('.')) expect(['node:fs', 'node:path', 'node:url']).toContain(name);
    }
    expect(fs.readFileSync(path.join(REVIEW, file), 'utf8')).not.toMatch(/\bfetch\s*\(/);
  });
});

describe('the weekly review', () => {
  // Vitest is more forgiving than Node about what a package exports, so the script is started as the workflow does.
  it('loads outside of Vitest', () => {
    const { stderr, status } = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/newsroom/weekly-review.ts'], {
      encoding: 'utf8', env: { ...process.env, NEWSROOM_RUN_DIR: '' },
    });
    expect([stderr.trim(), status]).toEqual(['newsroom weekly review failed: NEWSROOM_RUN_DIR is not set', 1]);
  }, 30_000);
});
