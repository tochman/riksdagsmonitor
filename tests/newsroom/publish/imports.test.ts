/**
 * @module tests/newsroom/publish/imports
 * @description What the two publish steps load (US-0207, U5: NFR1.1,
 * NFR4.3). The push step holds the token, so it loads no package and none of
 * the code that handles an article's text; neither step can reach Claude.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const SCRIPTS = path.join(process.cwd(), 'scripts');

/** What a module loads when it runs; an `import type` is gone by then. */
function importsOf(file: string): string[] {
  const code = fs.readFileSync(file, 'utf8').replace(/^\s*(?:\/?\*|\/\/).*$/gm, '');
  return [...code.matchAll(/(?:^|\n)(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)'|\b(?:import|require)\s*\(\s*'([^']+)'/g)].map(([, name, called]) => name ?? called);
}

/** Every module and package that a file pulls in, by path below `scripts/` or by name. */
function reach(start: string): { modules: string[]; packages: string[] } {
  const modules = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string): void => {
    const name = path.relative(SCRIPTS, file);
    if (modules.has(name)) return;
    modules.add(name);
    for (const specifier of importsOf(file)) {
      if (!specifier.startsWith('.')) packages.add(specifier);
      else {
        const target = path.resolve(path.dirname(file), specifier);
        if (target.endsWith('.js')) visit(fs.existsSync(target.replace(/\.js$/, '.ts')) ? target.replace(/\.js$/, '.ts') : target);
      }
    }
  };
  visit(path.join(SCRIPTS, start));
  return { modules: [...modules], packages: [...packages] };
}

describe('the push step', () => {
  const { modules, packages } = reach('newsroom/publish/push.ts');

  it('loads only Node\'s own modules', () => {
    expect(modules.length).toBeGreaterThan(10);
    expect(packages.filter((name) => !name.startsWith('node:'))).toEqual([]);
  });

  it('loads nothing that handles an article\'s text', () => {
    expect(modules.filter((name) => /^render-lib\/|^validators\/|claude\/(?:client|gateway)|translator|publish\/(?:article|page-check|prepare)/.test(name))).toEqual([]);
  });

  it('loads of the reviews only what an outcome is, and not how one is made (US-0209)', () => {
    expect(modules.filter((name) => name.startsWith('newsroom/review/'))).toEqual(['newsroom/review/outcome.ts']);
  });
});

describe('the prepare step', () => {
  it('loads no Claude client and no GitHub', () => {
    const { modules, packages } = reach('newsroom/publish/prepare.ts');
    expect(modules).toContain('render-lib/article-pages.ts');
    expect(modules.filter((name) => /claude\/(?:client|gateway)|translator|publish\/(?:github|push)/.test(name))).toEqual([]);
    expect(packages.filter((name) => /anthropic|octokit/i.test(name))).toEqual([]);
  });
});

describe('each step', () => {
  // Vitest is more forgiving than Node about what a package exports, so the steps are started as the workflow does.
  it.each(['prepare', 'push'])('loads outside of Vitest: %s', (step) => {
    const { stderr, status } = spawnSync(process.execPath, ['--import', 'tsx', `scripts/newsroom/publish/${step}.ts`], {
      encoding: 'utf8', env: { ...process.env, NEWSROOM_RUN_DIR: '' },
    });
    expect([stderr.trim(), status]).toEqual(['newsroom publish failed: NEWSROOM_RUN_DIR is not set', 1]);
  }, 30_000);
});

describe('programs', () => {
  it('are started in one place', () => {
    const folder = path.join(SCRIPTS, 'newsroom/publish');
    const users = fs.readdirSync(folder).filter((name) => importsOf(path.join(folder, name)).includes('node:child_process'));
    expect(users).toEqual(['command.ts']);
  });
});
