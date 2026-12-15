/**
 * @module tests/newsroom/analyse/files
 * @description Every path and write of analyse (US-0207, U4: BR3.2, NFR3.5,
 * NFR4.2, NFR4.3).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  articleFolder,
  emptyArticleFolder,
  handoffFile,
  listPublished,
  nodeFileOps,
  writeFile,
} from '../../../scripts/newsroom/analyse/files.js';
import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { makeRunDir, readText, removeRunDir } from '../helpers.js';

const PARTS = ['executive-brief.md', 'documents/HD03123-analysis.md'];

let runDir: string;
let folder: string;

beforeEach(() => {
  runDir = makeRunDir();
  folder = articleFolder(runDir, 'motions');
});

afterEach(() => {
  removeRunDir(runDir);
});

function writeAll(...names: string[]): void {
  for (const name of names) writeFile(path.join(folder, name), 'Text.\n');
}

describe('paths', () => {
  it('builds them from the fixed lists', () => {
    expect(folder).toBe(path.join(runDir, 'articles', 'motions'));
    expect(handoffFile(runDir, 'election-cycle', 'election')).toBe(path.join(runDir, 'handoffs', 'election-cycle', 'election.json'));
  });

  it('refuses a name that is in no list', () => {
    expect(() => articleFolder(runDir, '../motions' as ArticleType)).toThrow('unknown article type');
    expect(() => handoffFile(runDir, 'motions', '../x' as 'economy')).toThrow('unknown role');
  });
});

describe('emptying the article folder', () => {
  it('makes the folder when there is none', () => {
    emptyArticleFolder(runDir, 'motions');
    expect(fs.readdirSync(folder)).toEqual([]);
  });

  it('removes what the folder holds and touches nothing else', () => {
    writeAll(...PARTS, 'article.md');
    writeFile(path.join(runDir, 'articles/propositions/article.md'), 'Another.\n');
    writeFile(handoffFile(runDir, 'motions', 'documents'), '{}\n');
    writeFile(path.join(runDir, 'motions/documents.json'), '{}\n');
    emptyArticleFolder(runDir, 'motions');
    expect(fs.readdirSync(folder)).toEqual([]);
    expect(readText(runDir, 'articles/propositions/article.md')).toBe('Another.\n');
    expect(readText(runDir, 'handoffs/motions/documents.json')).toBe('{}\n');
    expect(readText(runDir, 'motions/documents.json')).toBe('{}\n');
  });

  it('refuses a folder that leads outside the run folder', () => {
    const outside = makeRunDir();
    try {
      fs.mkdirSync(path.join(outside, 'motions'));
      fs.writeFileSync(path.join(outside, 'motions', 'keep.md'), 'Keep.');
      fs.symlinkSync(outside, path.join(runDir, 'articles'));
      expect(() => emptyArticleFolder(runDir, 'motions')).toThrow('the article folder is outside the run folder');
      expect(readText(outside, 'motions/keep.md')).toBe('Keep.');
    } finally {
      removeRunDir(outside);
    }
  });

  it('throws a file error on', () => {
    const ops = { ...nodeFileOps, rmSync: () => { throw Object.assign(new Error('no access'), { code: 'EACCES' }); } };
    expect(() => emptyArticleFolder(runDir, 'motions', ops)).toThrow('no access');
  });
});

describe('the files to publish', () => {
  it('lists the parts, the two articles and their evidence', () => {
    writeAll(...PARTS, 'article.md', 'article.sv.md', 'evidence.json');
    expect(listPublished(folder, PARTS)).toEqual([...PARTS, 'article.md', 'article.sv.md', 'evidence.json']);
  });

  it('fails without the evidence', () => {
    writeAll(...PARTS, 'article.md', 'article.sv.md');
    expect(() => listPublished(folder, PARTS)).toThrow('article folder: evidence.json is missing');
  });

  it('fails on a missing file', () => {
    writeAll(...PARTS, 'article.md');
    expect(() => listPublished(folder, PARTS)).toThrow('article folder: article.sv.md is missing');
  });

  it('fails on an empty file', () => {
    writeAll(...PARTS, 'article.md', 'article.sv.md', 'evidence.json');
    fs.writeFileSync(path.join(folder, PARTS[1]), '');
    expect(() => listPublished(folder, PARTS)).toThrow(`article folder: ${PARTS[1]} is empty`);
  });

  it.each(['notes.json', 'documents/HD03124-analysis.md', 'article.sv.md.tmp'])('fails on the extra file %s', (name) => {
    writeAll(...PARTS, 'article.md', 'article.sv.md', 'evidence.json', name);
    expect(() => listPublished(folder, PARTS)).toThrow(`article folder: ${name} does not belong there`);
  });
});
