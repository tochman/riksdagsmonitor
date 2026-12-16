/**
 * @module tests/newsroom/analyse/roles
 * @description The six specialist roles and their guides (US-0207, U4: BR1.1,
 * BR1.2).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MAX_GUIDE_CHARS, ROLES, readGuides, rolesFor } from '../../../scripts/newsroom/analyse/roles.js';
import { tokenizeWords, validateAnalysisLanguage } from '../../../scripts/check-analysis-language.js';
import { makeRunDir, removeRunDir } from '../helpers.js';

const GUIDE_DIR = path.join(process.cwd(), 'scripts/newsroom/analyse/roles');

let dir: string;

beforeEach(() => {
  dir = makeRunDir();
});

afterEach(() => {
  removeRunDir(dir);
});

describe('roles', () => {
  it('gives five roles, and the election role only in an election run', () => {
    const five = ['documents', 'votes-coalitions', 'economy', 'outlook-risks', 'stakeholders'];
    expect(rolesFor(false).map((role) => role.roleId)).toEqual(five);
    expect(rolesFor(true).map((role) => role.roleId)).toEqual([...five, 'election']);
  });

  it('gives each role its own digests', () => {
    expect(Object.fromEntries(ROLES.map((role) => [role.roleId, role.contextParts]))).toEqual({
      documents: [],
      'votes-coalitions': ['votes', 'europe'],
      economy: ['imf', 'scb', 'riksbank'],
      'outlook-risks': ['calendar'],
      stakeholders: [],
      election: [],
    });
  });
});

describe('guides', () => {
  it('reads a guide for every role', () => {
    expect([...readGuides().keys()]).toEqual(ROLES.map((role) => role.roleId));
  });

  it.each(ROLES.map((role) => role.roleId))('keeps the guide of %s short, and with its four parts', (roleId) => {
    const text = readGuides().get(roleId) ?? '';
    expect(text.length).toBeLessThanOrEqual(MAX_GUIDE_CHARS);
    expect(tokenizeWords(text).length).toBeLessThan(1_000);
    for (const heading of ['What to look for', 'How sure you are', 'What to leave out', 'Political neutrality']) {
      expect(text).toContain(`\n## ${heading}\n`);
    }
  });

  it('is written in English, without internal rule numbers', () => {
    expect(validateAnalysisLanguage(GUIDE_DIR)).toEqual([]);
    for (const text of readGuides().values()) expect(text).not.toMatch(/\b(?:BR|FR|NFR|US-|PIR-?)\d/);
  });

  it.each<[string, string | undefined]>([
    ['missing', undefined],
    ['empty', ' \n'],
    ['too long', 'x'.repeat(MAX_GUIDE_CHARS + 1)],
  ])('fails on a guide that is %s', (_name, text) => {
    for (const role of ROLES) fs.writeFileSync(path.join(dir, role.guide), 'A guide.');
    const file = path.join(dir, 'economy.md');
    if (text === undefined) fs.rmSync(file);
    else fs.writeFileSync(file, text);
    expect(() => readGuides(dir)).toThrow(/economy\.md/);
  });
});
