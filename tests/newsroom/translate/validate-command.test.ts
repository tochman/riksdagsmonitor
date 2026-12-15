/**
 * @module tests/newsroom/translate/validate-command.test
 * @description The check as a command on run folders (US-0508, U3: BR3.1,
 * NFR7.3, security-design §2 and §7).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { main } from '../../../scripts/validate-article-translations.js';
import { swedishDocument } from '../../../scripts/newsroom/translate/front-matter.js';
import type { ArticleTexts } from '../../../scripts/newsroom/translate/types.js';
import { makeRunDir, removeRunDir } from '../helpers.js';
import { ENGLISH, SWEDISH } from './articles.js';

let root: string;

beforeEach(() => {
  root = makeRunDir();
});

afterEach(() => {
  removeRunDir(root);
});

/** Makes a run folder; a text that is left out gives no file. */
function makeFolder(name: string, texts: { english?: string; swedish?: string }): string {
  const folder = path.join(root, name);
  fs.mkdirSync(folder);
  if (texts.english !== undefined) fs.writeFileSync(path.join(folder, 'article.md'), texts.english);
  if (texts.swedish !== undefined) fs.writeFileSync(path.join(folder, 'article.sv.md'), texts.swedish);
  return folder;
}

function run(...args: string[]): { code: number; lines: string[] } {
  const lines: string[] = [];
  const code = main(args, (line) => lines.push(line));
  for (const line of lines) expect(line).not.toMatch(/[\r\n]|^\s*::/);
  return { code, lines };
}

const english = `---\ndate: 2026-06-13\n---\n${ENGLISH.body}`;
const englishWithTitles = swedishDocument(undefined, ENGLISH);
const swedish = (changes: Partial<ArticleTexts> = {}): string => swedishDocument('date: 2026-06-13', { ...SWEDISH, ...changes });

describe('exit code 0', () => {
  it('passes a good translation, with its titles compared', () => {
    const folder = makeFolder('a', { english: englishWithTitles, swedish: swedish() });
    expect(run(folder)).toEqual({ code: 0, lines: [`OK ${folder}`, 'Checked 1 translation: 0 failed, 0 folders not translated.'] });
  });

  it('says when only the bodies were compared', () => {
    const folder = makeFolder('a', { english, swedish: swedish() });
    expect(run(folder)).toEqual({
      code: 0,
      lines: [
        `OK ${folder}`,
        '  note: article.md has no title and description, so only the bodies were compared',
        'Checked 1 translation: 0 failed, 0 folders not translated.',
      ],
    });
  });

  it('names a folder without a translation and does not fail', () => {
    const folder = makeFolder('a', { english });
    expect(run(folder)).toEqual({ code: 0, lines: [`SKIP ${folder}: not translated`, 'Checked 0 translations: 0 failed, 1 folder not translated.'] });
  });
});

describe('exit code 1', () => {
  it('prints each mismatch, and goes on with the other folders', () => {
    const wrong = makeFolder('a', { english: englishWithTitles, swedish: swedish({ body: SWEDISH.body.replace('99,5', '95,5') }) });
    const right = makeFolder('b', { english: englishWithTitles, swedish: swedish() });
    expect(run(wrong, right)).toEqual({
      code: 1,
      lines: [
        `FAIL ${wrong}`,
        '  figures: missing 99.5',
        '  figures: extra 95,5',
        `OK ${right}`,
        'Checked 2 translations: 1 failed, 0 folders not translated.',
      ],
    });
  });

  it('fails a translation without its article.md', () => {
    const folder = makeFolder('a', { swedish: swedish() });
    expect(run(folder).code).toBe(1);
    expect(run(folder).lines.slice(0, 2)).toEqual([`FAIL ${folder}`, '  format: missing article.md']);
  });

  it('finds leftover English in a Swedish title that cannot be compared', () => {
    const folder = makeFolder('a', { english, swedish: swedish({ title: 'Executive Brief' }) });
    expect(run(folder).code).toBe(1);
    expect(run(folder).lines).toContain('  english-left: extra phrase "Executive Brief"');
  });

  it('fails a Swedish file without a title, and front matter that is not valid YAML', () => {
    const untitled = makeFolder('a', { english, swedish: `---\nlanguage: sv\n---\n${SWEDISH.body}` });
    expect(run(untitled).lines.slice(1, 3)).toEqual([
      '  format: missing title in article.sv.md',
      '  format: missing description in article.sv.md',
    ]);
    const broken = makeFolder('b', { english, swedish: `---\ntitle: "x\n---\n${SWEDISH.body}` });
    expect(run(broken).code).toBe(1);
    expect(run(broken).lines[1]).toBe('  format: different front matter of article.sv.md is not valid YAML');
    const brokenEnglish = makeFolder('c', { english: `---\ntitle: "x\n---\n${ENGLISH.body}`, swedish: swedish() });
    expect(run(brokenEnglish).lines[1]).toBe('  format: different front matter of article.md is not valid YAML');
  });

  it('never starts a line with a workflow command from an article', () => {
    const body = `${SWEDISH.body}\n[a](::error::x) ![b](<::set-env name=x>)\n\n# ::error::y`;
    const { code, lines } = run(makeFolder('a', { english, swedish: swedish({ body }) }));
    expect(code).toBe(1);
    expect(lines).toContain('  links: extra ::error::x');
  });
});

describe('exit code 2', () => {
  it('explains the use when no folder or an option is given', () => {
    expect(run()).toEqual({ code: 2, lines: ['Usage: npx tsx scripts/validate-article-translations.ts <run folder> [<run folder> ...]'] });
    expect(run('--all').code).toBe(2);
  });

  it('names a folder that does not exist, or that is a file, and checks nothing', () => {
    const folder = makeFolder('a', { english, swedish: swedish() });
    const missing = path.join(root, 'nope');
    expect(run(folder, missing)).toEqual({ code: 2, lines: [`ERROR ${missing}: no such folder`] });
    expect(run(path.join(folder, 'article.md')).code).toBe(2);
  });
});
