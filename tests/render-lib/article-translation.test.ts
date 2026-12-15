/**
 * @module tests/render-lib/article-translation
 * @description A Swedish page gets the heading anchors of the English one, by
 * position (US-0207, U5: BR2.2, BR2.3).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { renderArticleHtml } from '../../scripts/render-lib/article.js';
import { cutOwnSections, readHtmlHeadings, readTranslation, type HtmlHeading } from '../../scripts/render-lib/article-translation.js';
import { stripBodyDuplicateSections } from '../../scripts/render-lib/article.js';
import { finishRun } from '../newsroom/publish/finished-run.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

const FILE = 'analysis/daily/2026-12-15/motions/article.sv.md';

const ENGLISH = `---
date: 2026-12-15
subfolder: motions
language: en
---

## What Happened

Late trains, see [the risks](#rm-risk-assessment).

### Two lines

\`\`\`text
## no heading
\`\`\`

## Reader Intelligence Guide

| Reader need | Link |
|---|---|
| Lede | [Go](#rm-what-happened) |

## Risk Assessment

#### Two lines

The end.

## Article Sources

- executive-brief.md
`;

const SWEDISH = `---
date: 2026-12-15
subfolder: motions
language: sv
title: Försenade tåg
description: Så blir det med tågen.
---

## Det här hände

Försenade tåg, se [riskerna](#rm-risk-assessment).

### Två banor

\`\`\`text
## ingen rubrik
\`\`\`

## Läsguide

| Behov | Länk |
|---|---|
| Inledning | [Gå](#rm-what-happened) |

## Riskerna

#### Två banor

Slut.

## Källor

- executive-brief.md
`;

const render = (lang: 'en' | 'sv', translatedMarkdown?: string, markdown = ENGLISH): Promise<string> => renderArticleHtml({
  markdown,
  lang,
  canonicalPath: `news/2026-12-15-motions-${lang}.html`,
  subfolderRepoRelPath: 'analysis/daily/2026-12-15/motions',
  subfolderSlug: 'motions',
  artifactsUsed: ['executive-brief.md', 'risk-assessment.md'],
  translatedMarkdown,
});

/** The headings of the article's own text. */
function articleHeadings(html: string): HtmlHeading[] {
  const bodies = [...html.matchAll(/<div class="rm-article-body[^"]*">([\s\S]*?)\n {8}<\/div>/g)].map(([, body]) => body);
  return readHtmlHeadings(bodies.join('\n'));
}

function brokenAnchors(html: string): string[] {
  const ids = new Set([...html.matchAll(/\sid="([^"]*)"/g)].map(([, id]) => id));
  return [...html.matchAll(/href="#([^"]*)"/g)].map(([, id]) => id).filter((id) => !ids.has(id));
}

describe('the anchors', () => {
  it('are those of the English page, on the Swedish headings', async () => {
    const english = articleHeadings(await render('en'));
    const html = await render('sv', SWEDISH);
    const swedish = articleHeadings(html);
    expect(english.map(({ text }) => text)).toEqual(['What Happened', 'Two lines', 'Risk Assessment', 'Two lines']);
    expect(swedish.map(({ text }) => text)).toEqual(['Det här hände', 'Två banor', 'Riskerna', 'Två banor']);
    expect(swedish.map(({ id, level }) => [id, level])).toEqual(english.map(({ id, level }) => [id, level]));
    expect(new Set(swedish.map(({ id }) => id)).size).toBe(4);
    expect(html).toContain('href="#rm-two-lines-1"');
    expect(brokenAnchors(html)).toEqual([]);
  });

  it('stand in the contents with the words of the Swedish headings', async () => {
    const html = await render('sv', SWEDISH);
    const contents = /<nav class="rm-article-toc"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
    expect([...contents.matchAll(/rm-toc-text">([^<]*)/g)].map(([, text]) => text)).toEqual(['Det här hände', 'Riskerna']);
  });
});

describe('headings that do not match', () => {
  it.each<[string, (text: string) => string, string]>([
    ['one too many', (text) => text.replace('Slut.', '## Ännu en\n\nSlut.'), 'heading 7'],
    ['one too few', (text) => text.replace('#### Två banor\n', ''), 'heading 5'],
    ['another level', (text) => text.replace('### Två banor', '## Två banor'), 'heading 2'],
    ['one as HTML', (text) => text.replace('Slut.', '<h3>Dold</h3>\n\nSlut.'), 'heading 5'],
  ])('fail with the file and the position: %s', async (_name, change, position) => {
    await expect(render('sv', change(SWEDISH))).rejects.toThrow(new RegExp(`^${FILE.replaceAll('.', '\\.')}: ${position} `));
  });

  it('do not count a line in a code block', async () => {
    await expect(render('sv', SWEDISH.replace('## ingen rubrik', 'ingen rubrik'))).resolves.toContain('Det här hände');
  });
});

describe('the two sections the page makes itself', () => {
  it('are cut by position, whatever they are called', async () => {
    const html = await render('sv', SWEDISH);
    expect(html).not.toMatch(/Läsguide<|>Källor<|Inledning</);
  });

  it.each([
    ['Reader Intelligence Guide', 'Läsguide', '## Risk'],
    ['Article Sources', 'Källor', '$'],
  ])('may be missing: %s', async (name, swedish, next) => {
    const cut = (text: string, title: string, until: string): string => text.replace(new RegExp(`## ${title}[\\s\\S]*?(?=${until})`), '');
    const html = await render('sv', cut(SWEDISH, swedish, next), cut(ENGLISH, name, next));
    expect(articleHeadings(html).map(({ text }) => text)).toEqual(['Det här hände', 'Två banor', 'Riskerna', 'Två banor']);
  });
});

describe('the front matter', () => {
  it.each(['title', 'description'])('must have a %s', async (field) => {
    await expect(render('sv', SWEDISH.replace(new RegExp(`^${field}: .*\n`, 'm'), ''))).rejects.toThrow(`${FILE}: ${field} is missing`);
    expect(() => readTranslation(SWEDISH.replace(new RegExp(`^${field}: .*$`, 'm'), `${field}: " "`), FILE)).toThrow(`${FILE}: ${field} is missing`);
  });

  it('must be readable', () => {
    expect(() => readTranslation('---\ntitle: "x\n---\n', FILE)).toThrow(`${FILE}: the front matter cannot be read`);
  });
});

describe('a real article', () => {
  let runDir: string;

  beforeAll(async () => {
    runDir = makeRunDir();
    await finishRun(runDir);
  });

  afterAll(() => {
    removeRunDir(runDir);
  });

  it('keeps every anchor and every link to one', async () => {
    const read = (name: string): string => fs.readFileSync(path.join(runDir, 'articles/motions', name), 'utf8');
    const english = await render('en', undefined, read('article.md'));
    const swedish = await render('sv', read('article.sv.md'), read('article.md'));
    const anchors = (html: string): (string | number)[][] => articleHeadings(html).map(({ id, level }) => [id, level]);
    expect(anchors(swedish).length).toBeGreaterThan(8);
    expect(anchors(swedish)).toEqual(anchors(english));
    expect(brokenAnchors(swedish)).toEqual([]);
  });

  it('is cut like the English one', () => {
    const body = ENGLISH.split('---\n').slice(2).join('---\n');
    const own = (text: string): string => text.split('\n').filter((line) => line.startsWith('#')).join('|');
    expect(own(cutOwnSections(body, body, FILE))).toBe(own(stripBodyDuplicateSections(body)));
  });
});
