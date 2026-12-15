/**
 * @module tests/newsroom/claude/single-door
 * @description One door to the Claude API (U1 NFR1.1): only
 * `scripts/newsroom/claude/client.ts` names an Anthropic package, the API key
 * variable or the API host. Also checks that the ESLint block reports an SDK
 * import or a key read anywhere else under `scripts/newsroom/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const NEWSROOM = path.join(ROOT, 'scripts/newsroom');
const DOOR = 'scripts/newsroom/claude/client.ts';
const NEEDLES = ['@anthropic-ai/', 'ANTHROPIC_API_KEY', 'api.anthropic.com'];

function listFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

describe('single door to the Claude API', () => {
  it('names the SDK, the key variable and the API host only in client.ts', () => {
    const offenders = listFiles(NEWSROOM)
      .map((file) => path.relative(ROOT, file).split(path.sep).join('/'))
      .filter((file) => file !== DOOR)
      .flatMap((file) => {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
        return NEEDLES.filter((needle) => text.includes(needle)).map((needle) => `${file}: ${needle}`);
      });
    expect(offenders).toEqual([]);
  });

  it('finds the SDK import and the key read in client.ts', () => {
    const text = fs.readFileSync(path.join(ROOT, DOOR), 'utf8');
    expect(text).toContain("from '@anthropic-ai/sdk'");
    expect(text).toContain('process.env.ANTHROPIC_API_KEY');
  });
});

describe('lint block for scripts/newsroom', () => {
  const eslint = new ESLint({ cwd: ROOT });

  async function ruleIds(code: string, file: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, file) });
    return result.messages.map((message) => message.ruleId ?? 'parse-error');
  }

  it('reports an SDK import, a dynamic import and key reads outside client.ts', async () => {
    const code = [
      "import Anthropic from '@anthropic-ai/sdk';",
      "export const lazy = (): Promise<unknown> => import('@anthropic-ai/sdk');",
      'export const dotKey = process.env.ANTHROPIC_API_KEY;',
      "export const bracketKey = process.env['ANTHROPIC_API_KEY'];",
      'export const client = Anthropic;',
    ].join('\n');
    const ids = await ruleIds(code, 'scripts/newsroom/run-log/scratch.ts');
    expect(ids.filter((id) => id === 'no-restricted-imports')).toHaveLength(1);
    expect(ids.filter((id) => id === 'no-restricted-syntax')).toHaveLength(3);
  }, 30_000);

  it('allows the same code in client.ts', async () => {
    const code = "import Anthropic from '@anthropic-ai/sdk';\nexport const key = process.env.ANTHROPIC_API_KEY;\nexport const client = Anthropic;\n";
    const ids = await ruleIds(code, DOOR);
    expect(ids.filter((id) => id === 'no-restricted-imports' || id === 'no-restricted-syntax')).toEqual([]);
  }, 30_000);
});
