/**
 * @module tests/render-lib/article-pages
 * @description The pages of an article's folder, as the newsroom and the site
 * build make them (US-0207, U5: BR2.1, BR2.2, NFR3.6, NFR4.12, NFR9.1).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { aggregateAnalysis } from '../../scripts/render-lib/aggregator/index.js';
import { renderArticlePages } from '../../scripts/render-lib/article-pages.js';
import { HOSTILE_TEXT, activeContentIn } from '../newsroom/publish/hostile.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

const DATE = '2026-12-15';

let root: string;

beforeEach(() => {
  root = makeRunDir();
});

afterEach(() => {
  removeRunDir(root);
});

const BRIEF = `# Quarterly zebra crossing count doubles

## BLUF

Zebra crossings doubled across Dalarna this quarter, says the Wombat Agency.

## Document Analysis

A HIGH (A2) reading for T+30d.
`;

const SWEDISH_FRONT_MATTER = `title: "Dubbelt så många övergångsställen"
description: "Antalet övergångsställen i Dalarna fördubblades."`;

/** Writes an article's folder the way the newsroom does, and returns it. */
function writeArticle({ date = DATE, extraFrontMatter = '' }: { date?: string; extraFrontMatter?: string } = {}): string {
  const folder = path.join(root, 'analysis/daily', date, 'motions');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'executive-brief.md'), BRIEF);
  fs.writeFileSync(path.join(folder, 'risk-assessment.md'), '# Risks\n\nWombats may object.\n');
  const { markdown } = aggregateAnalysis({ subfolderAbsPath: folder, subfolderRepoRelPath: `analysis/daily/${date}/motions`, date, subfolder: 'motions' });
  fs.writeFileSync(path.join(folder, 'article.md'), markdown);
  const body = markdown.slice(markdown.indexOf('\n---\n', 4) + 5);
  const swedish = body
    .replace('## What Happened', '## Det här hände')
    .replace('Zebra crossings doubled across Dalarna this quarter, says the Wombat Agency.', 'Övergångsställena fördubblades i Dalarna.')
    .replace('Document Analysis', 'Dokumenten')
    .replace('reading for', 'avläsning för')
    .replace('## Risk Assessment', '## Riskerna')
    .replace('Wombats may object.', 'Vombater kan protestera.');
  fs.writeFileSync(path.join(folder, 'article.sv.md'), `---\ndate: ${date}\nsubfolder: motions\nlanguage: sv\n${SWEDISH_FRONT_MATTER}\n${extraFrontMatter}---\n\n${swedish}`);
  return folder;
}

async function pages(date = DATE): Promise<{ en: string; sv: string }> {
  const [en, sv] = await renderArticlePages({ root, date, subfolder: 'motions', languages: ['en', 'sv'] });
  return { en: en.html, sv: sv.html };
}

const keywordsOf = (html: string): string => /<meta name="keywords" content="([^"]*)"/.exec(html)?.[1] ?? '';

describe('the pages', () => {
  it('come with their language and path, and nothing is written', async () => {
    writeArticle();
    const result = await renderArticlePages({ root, date: DATE, subfolder: 'motions', languages: ['en', 'sv'] });
    expect(result.map(({ language, path: file }) => [language, file])).toEqual([['en', `news/${DATE}-motions-en.html`], ['sv', `news/${DATE}-motions-sv.html`]]);
    expect(fs.readdirSync(root)).toEqual(['analysis']);
  });

  it('need article.md', async () => {
    await expect(pages()).rejects.toThrow(`analysis/daily/${DATE}/motions/article.md`);
  });
});

describe('a Swedish page from article.sv.md', () => {
  it('has the Swedish title, description and headings', async () => {
    writeArticle();
    const { sv } = await pages();
    expect(sv).toContain('<h1>Dubbelt så många övergångsställen</h1>');
    expect(sv).toMatch(/<title>Dubbelt så många övergångsställen/);
    expect(sv).toContain('<meta name="description" content="Antalet övergångsställen i Dalarna fördubblades.');
    expect(sv).toContain('"headline":"Dubbelt så många övergångsställen"');
    expect(sv).toContain('Vombater kan protestera.');
    expect(sv).toMatch(/<h2 id="rm-what-happened">Det här hände/);
  });

  it('has nothing of the English article', async () => {
    writeArticle();
    const { en, sv } = await pages();
    expect(en).toMatch(/Quarterly zebra crossing count doubles[\s\S]*Wombat Agency/);
    // The article's own text, its title, its description and its keywords.
    expect(sv.match(/.{0,40}(?:zebra|wombat|quarterly|doubled|may object).{0,40}/gi)).toBeNull();
    expect(keywordsOf(sv)).not.toBe('');
    expect(keywordsOf(sv)).not.toMatch(/zebra|wombat|motions|English|Swedish/i);
    // Headings and hidden texts the page frame adds in English elsewhere.
    expect(sv.match(/.{0,40}(?:What Happened|Risk Assessment|Document Analysis|Confidence: HIGH|Admiralty code A2|Next 30 days|Executive Brief<).{0,40}/g)).toBeNull();
    expect(sv.match(/.{0,40}(?:language-fallback|in English|på engelska).{0,40}/gi)).toBeNull();
  });

  it('folds the same section as the English page', async () => {
    const folder = writeArticle();
    fs.writeFileSync(path.join(folder, 'article.md'), '---\ndate: 2026-12-15\n---\n## A\n\nx\n\n## Document Analysis\n\ny\n');
    fs.writeFileSync(path.join(folder, 'article.sv.md'),'---\ntitle: T\ndescription: D\n---\n## A\n\nx\n\n## Handlingarna\n\ny\n');
    const { en, sv } = await pages();
    expect(en).toContain('<details class="rm-disclosure"><summary>Document Analysis</summary>');
    expect(sv).toContain('<details class="rm-disclosure"><summary>Handlingarna</summary>');
  });

  it('takes its own keywords when it has them', async () => {
    writeArticle({ extraFrontMatter: 'keywords: "trafik, övergångsställe"\n' });
    expect(keywordsOf((await pages()).sv)).toContain('övergångsställe');
  });

  it('cuts a long title and description like any other page', async () => {
    const folder = writeArticle();
    const file = path.join(folder, 'article.sv.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^title: .*$/m, `title: "${'Mycket långa ord '.repeat(10)}"`));
    const title = /<h1>([^<]*)<\/h1>/.exec((await pages()).sv)?.[1] ?? '';
    expect(title).toMatch(/…$/);
    expect(title.length).toBeLessThanOrEqual(70);
  });

  it('fails, naming the file, without a title', async () => {
    const folder = writeArticle();
    const file = path.join(folder, 'article.sv.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^title: .*\n/m, ''));
    await expect(pages()).rejects.toThrow(`analysis/daily/${DATE}/motions/article.sv.md: title is missing`);
  });
});

describe('a Swedish page as before', () => {
  it.each([
    ['without article.sv.md', DATE, true],
    ['of an article before 2026-12-15, whose article.sv.md the old workflow wrote', '2026-05-14', false],
  ])('%s', async (_name, date, remove) => {
    const folder = writeArticle({ date });
    if (remove) fs.rmSync(path.join(folder, 'article.sv.md'));
    const { sv } = await pages(date);
    expect(sv).toContain('Wombat Agency');
    expect(sv).not.toContain('Vombater');
  });
});

describe('files outside the order list', () => {
  it('are neither in the guide nor in the sources from 2026-12-15', async () => {
    const names = ['my-notes.md', 'media-impact-analysis.md'];
    for (const date of ['2026-12-14', DATE]) {
      const folder = writeArticle({ date });
      names.forEach((name) => fs.writeFileSync(path.join(folder, name), '# Extra\n\nText.\n'));
      for (const html of Object.values(await pages(date))) {
        for (const name of names) expect(html.includes(name)).toBe(date < DATE);
        expect(html).toContain('risk-assessment.md');
      }
    }
  });
});

describe('a hostile article', () => {
  it('puts nothing active into either page', async () => {
    const folder = writeArticle();
    for (const name of ['article.md', 'article.sv.md']) {
      const file = path.join(folder, name);
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/Wombats may object\.|Vombater kan protestera\./, (text) => `${text}\n\n${HOSTILE_TEXT}`));
    }
    const { en, sv } = await pages();
    expect(en).toContain('raw link');
    expect(activeContentIn(en)).toEqual([]);
    expect(activeContentIn(sv)).toEqual([]);
    expect(sv).toContain('Vombater');
  });

  it('cannot break out of the title, the description or the data for search engines', async () => {
    const folder = writeArticle();
    const file = path.join(folder, 'article.sv.md');
    const hostile = '</script></title><script>alert(1)</script>';
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
      .replace(/^title: .*$/m, `title: '${hostile}'`)
      .replace(/^description: .*$/m, `description: '"><img src=x onerror=alert(1)>'`));
    const { sv } = await pages();
    expect(sv).not.toContain('<script>alert');
    expect(sv).not.toContain('<img src=x');
  });
});
