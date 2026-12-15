/**
 * @module tests/newsroom/publish/instructions
 * @description The newsroom asks Claude for English and Swedish only
 * (US-0207, U5: BR5.9, NFR9.1). The instructions are taken from the requests
 * a whole run sends, and the role guides from their files.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FakeClient } from '../analyse/fake-claude.js';
import { makeRunDir, removeRunDir } from '../helpers.js';
import { finishRun } from './finished-run.js';

/** The site's other languages, and any request for all of them. */
const OTHER_LANGUAGES = /\b(?:Danish|Norwegian|Finnish|German|French|Spanish|Dutch|Arabic|Hebrew|Japanese|Korean|Chinese)\b|\b(?:14|fourteen|all) languages\b/i;

const runDirs: string[] = [];
const instructions: string[] = [];

beforeAll(async () => {
  for (const election of [false, true]) {
    const runDir = makeRunDir();
    runDirs.push(runDir);
    // A first reply that fails the gate, so the repair's instructions are seen too.
    let failed = false;
    const client = new FakeClient((kind) => {
      if (kind !== 'writer' || failed) return undefined;
      failed = true;
      return { text: 'no files' };
    });
    await finishRun(runDir, { election, types: election ? [] : ['motions'], client });
    instructions.push(...client.sent.map(({ params }) => JSON.stringify([params.system, params.messages])));
  }
});

afterAll(() => {
  runDirs.forEach(removeRunDir);
});

describe('the instructions', () => {
  it('of a whole run name no other language', () => {
    expect(instructions.length).toBeGreaterThan(12);
    expect(instructions.join('\n')).toContain('translated into Swedish');
    expect(instructions.flatMap((text) => OTHER_LANGUAGES.exec(text)?.[0] ?? [])).toEqual([]);
  });

  it('of every role guide name no other language', () => {
    const folder = path.join(process.cwd(), 'scripts/newsroom/analyse/roles');
    const guides = fs.readdirSync(folder).filter((name) => name.endsWith('.md'));
    expect(guides).toHaveLength(6);
    for (const name of guides) expect([name, OTHER_LANGUAGES.exec(fs.readFileSync(path.join(folder, name), 'utf8'))?.[0]]).toEqual([name, undefined]);
  });
});
