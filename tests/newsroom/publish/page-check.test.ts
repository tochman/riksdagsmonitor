/**
 * @module tests/newsroom/publish/page-check
 * @description Both pages of an article are checked before the pull request
 * is made (US-0207, U5: BR2.4, NFR4.12).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { checkPage, checkPages } from '../../../scripts/newsroom/publish/page-check.js';
import { renderArticlePages } from '../../../scripts/render-lib/article-pages.js';
import { makeRunDir, removeRunDir } from '../helpers.js';
import { finishRun, placeArticle } from './finished-run.js';
import { HOSTILE_TEXT } from './hostile.js';
import { DATE } from './outcomes.js';

let runDir: string;
let root: string;
let en: string;
let sv: string;

async function renderBoth(): Promise<[string, string]> {
  const pages = await renderArticlePages({ root, date: DATE, subfolder: 'motions', languages: ['en', 'sv'] });
  return [pages[0].html, pages[1].html];
}

beforeAll(async () => {
  runDir = makeRunDir();
  root = makeRunDir();
  await finishRun(runDir);
  placeArticle(runDir, root, 'motions');
  [en, sv] = await renderBoth();
});

afterAll(() => {
  removeRunDir(runDir);
  removeRunDir(root);
});

/** A page with a text added at the end of the article's first part. */
const withText = (html: string): string => en.replace(/(<div class="rm-article-body[^"]*">)/, (start) => `${start}${html}`);

describe('a good article', () => {
  it('passes in both languages', () => {
    expect(checkPage(en, 'en')).toEqual([]);
    expect(checkPage(sv, 'sv')).toEqual([]);
    expect(checkPages({ en, sv })).toEqual([]);
  });

  it('passes also when its source was hostile, and the frame has the same scripts', async () => {
    const folder = path.join(root, 'analysis/daily', DATE, 'motions');
    const kept = ['article.md', 'article.sv.md'].map((name) => [path.join(folder, name), fs.readFileSync(path.join(folder, name), 'utf8')]);
    try {
      for (const [file, text] of kept) fs.writeFileSync(file, text.replace(/^(## .*)$/m, `$1\n\n${HOSTILE_TEXT.replaceAll('$', '$$$$')}`));
      const hostile = await renderBoth();
      expect(checkPages({ en: hostile[0], sv: hostile[1] })).toEqual([]);
      const scripts = (html: string): string[] => html.match(/<(script|style)\b(?![^>]*ld\+json)[\s\S]*?<\/\1>/g) ?? [];
      expect(scripts(hostile[0])).toEqual(scripts(en));
      expect(scripts(hostile[1])).toEqual(scripts(sv));
    } finally {
      for (const [file, text] of kept) fs.writeFileSync(file, text);
    }
  });
});

describe('a page that does not work', () => {
  it.each<[string, () => string, RegExp]>([
    ['the wrong language', () => en.replace(/<html lang="en"/, '<html lang="sv"'), /language/],
    ['no description', () => en.replace(/<meta name="description"[^>]*>/, ''), /description/],
    ['an empty description', () => en.replace(/(<meta name="description" content=")[^"]*/, '$1 '), /description/],
    ['no h1', () => en.replace(/<h1>[\s\S]*?<\/h1>/, ''), /h1/],
    ['an empty h1', () => en.replace(/<h1>[\s\S]*?<\/h1>/, '<h1> </h1>'), /h1/],
    ['two h1', () => withText('<h1>Another</h1>'), /h1/],
    ['an anchor without a target', () => withText('<p><a href="#nowhere">x</a></p>'), /#nowhere/],
    ['a double id', () => withText('<p id="twice">x</p><p id="twice">y</p>'), /twice/],
    ['a tag that is not closed', () => withText('<section>'), /HTMLHint/],
    ['structured data that is no JSON', () => en.replace(/(<script type="application\/ld\+json">)/, '$1{'), /structured data/],
  ])('is found: %s', (_name, page, problem) => {
    expect(checkPage(page(), 'en').join('\n')).toMatch(problem);
  });

  it('is found when the article has no text at all', () => {
    expect(checkPage('<!DOCTYPE html>\n<html lang="en"><head><title>T</title><meta name="description" content="d"></head><body><h1>T</h1></body></html>', 'en').join()).toMatch(/article text/);
  });

  it('is found when the two pages have different headings', () => {
    expect(checkPages({ en: withText('<h3>One more</h3>'), sv }).join()).toMatch(/headings/);
  });
});

describe('active content in the article', () => {
  it.each([
    '<script>window.hacked = 1</script>',
    '<iframe src="https://example.org"></iframe>',
    '<iframe srcdoc="x"></iframe>',
    '<object data="x"></object>',
    '<embed src="x">',
    '<form action="https://example.org"></form>',
    '<style>p { color: red }</style>',
    '<p onclick="x()">x</p>',
    '<img src="/x.png" alt="" onerror="x()">',
    '<a href="javascript:x()">x</a>',
    '<a href=" java&#10;script:x()">x</a>',
    '<a href="data:text/html,x">x</a>',
    '<img alt="" src="data:image/svg+xml,x">',
    '<a href="ftp://example.org/">x</a>',
  ])('is found: %s', (html) => {
    expect(checkPage(withText(html), 'en')).not.toEqual([]);
  });

  it.each(['<a href="https://example.org/a:b">x</a>', '<a href="mailto:a@example.org">x</a>', '<a href="../news/a.html#b:c">x</a>'])('is not seen in an ordinary address: %s', (html) => {
    expect(checkPage(withText(html), 'en')).toEqual([]);
  });

  it('never runs while the page is checked', () => {
    const marker = 'newsroomPageCheckRan';
    checkPage(withText(`<script>globalThis.${marker} = true; window.${marker} = true;</script><img alt="" src="x" onerror="globalThis.${marker} = true">`), 'en');
    expect(Reflect.get(globalThis, marker)).toBeUndefined();
  });
});
