/**
 * @module Tests/PublicPages/LearnDirectionA
 * @description Learn in the Direction A layout (U7, US1.9 AC1.9.1): the
 * lesson index as a plain numbered list on the page width, each lesson in
 * the long-text reading column with a contents list, and every hook the
 * Learn language CSS depends on kept.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';

import { describe, it, expect } from 'vitest';

import { parseLessonFile } from '../../scripts/generate-learn/lessons.js';
import { renderLearnIndex } from '../../scripts/generate-learn/render-index.js';
import { renderLessonPage } from '../../scripts/generate-learn/render-lesson.js';
import { loadBallotVotes, resolveArticleVotes } from '../../scripts/render-lib/article-votes.js';
import { fixturePath } from './fixtures.js';
import { declsFor, expectHooks, expectNoInlineStyles, parse, text } from './member-pages-test-utils.js';

const read = (lang: 'en' | 'sv'): ReturnType<typeof parseLessonFile> =>
  parseLessonFile(JSON.parse(readFileSync(fixturePath('learn', `${lang}.json`), 'utf8')), lang);
const LESSONS = { en: read('en'), sv: read('sv') };
const VOTES = loadBallotVotes(fixturePath('ballot-party-rows.csv'));

/** The page content between the frame's header and footer. */
const main = (doc: Document): Element => doc.querySelector('main') ?? doc.body;

const indexDoc = parse(renderLearnIndex(LESSONS));
const lessonDocs = (['en', 'sv'] as const).flatMap((lang) => LESSONS[lang].map((lesson) =>
  parse(renderLessonPage(lesson, lang, resolveArticleVotes(lesson.votes, VOTES, `learn ${lang} ${lesson.number}`)))));
const lessonDoc = lessonDocs[1]!;

describe('Learn index (U7, AC1.9.1)', () => {
  it('lists the lessons as a plain list on the page width, with number, title, summary and reading time', () => {
    const page = main(indexDoc).querySelector('.rm-page')!;
    expect(page.classList.contains('rm-learn')).toBe(true);
    expect(page.classList.contains('rm-page--article')).toBe(false);
    expect(page.classList.contains('rm-page--long-text')).toBe(false);
    for (const lang of ['en', 'sv'] as const) {
      const items = [...indexDoc.querySelectorAll(`ol[data-rm-learn-list="${lang}"] > li.rm-lesson-item`)];
      expect(items).toHaveLength(LESSONS[lang].length);
      items.forEach((item, i) => {
        const lesson = LESSONS[lang][i]!;
        expect(text(item.querySelector('.rm-lesson-number'))).toBe(String(lesson.number));
        expect(text(item.querySelector('.rm-lesson-title'))).toBe(lesson.title);
        expect(text(item.querySelector('.rm-lesson-summary'))).toBe(lesson.summary);
        expect(text(item.querySelector('.rm-lesson-time'))).toMatch(new RegExp(String(lesson.readingMinutes)));
      });
    }
    const list = declsFor('.rm-lesson-list');
    expect(list.get('list-style')).toBe('none');
    expect(list.has('max-inline-size')).toBe(false);
    expect(declsFor('.rm-lesson-item').get('display')).toBe('grid');
  });

  it('keeps the English and Swedish list hooks and the empty state hook', () => {
    expectHooks(indexDoc, 'learn');
    expect(indexDoc.querySelector('[data-rm-learn-empty]')?.getAttribute('role')).toBe('status');
  });
});

describe('Learn lesson pages (U7, AC1.9.1)', () => {
  it('uses the long-text reading column with a contents list that links to every section', () => {
    for (const doc of lessonDocs) {
      const page = main(doc).querySelector('.rm-page')!;
      expect(page.classList.contains('rm-page--long-text')).toBe(true);
      const toc = page.querySelector('nav.rm-toc')!;
      expect(toc).not.toBeNull();
      expect(toc.getAttribute('aria-labelledby')).toBe(toc.querySelector('h2')?.id);
      const targets = [...toc.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');
      const headings = [...page.querySelectorAll('article h2')].filter((h) => !toc.contains(h));
      expect(targets).toEqual(headings.map((h) => `#${h.id}`));
      for (const href of targets) expect(doc.getElementById(href.slice(1)), href).not.toBeNull();
    }
  });

  it('keeps the vote table caption and row headers', () => {
    const table = lessonDoc.querySelector('.rm-article-votes table')!;
    expect(text(table.querySelector('caption'))).not.toBe('');
    const rows = [...table.querySelectorAll('tbody tr')];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.querySelector('th[scope="row"]')).not.toBeNull();
    expect(table.classList.contains('rm-table')).toBe(true);
    for (const cell of table.querySelectorAll('tbody td')) expect(cell.getAttribute('data-label')).toBeTruthy();
  });

  it('has no inline style attribute and no <style> element in the index or the lessons', () => {
    for (const doc of [indexDoc, ...lessonDocs]) expectNoInlineStyles(main(doc));
  });

  it('gives lesson links and the previous and next links a data-testid', () => {
    for (const link of indexDoc.querySelectorAll('.rm-lesson-title')) {
      expect(link.getAttribute('data-testid')).toBe('learn-lesson-link');
    }
    const nav = lessonDoc.querySelector('.rm-lesson-nav')!;
    expect(nav.querySelector('a[rel="prev"]')?.getAttribute('data-testid')).toBe('lesson-nav-previous');
    expect(nav.querySelector('a[rel="next"]')?.getAttribute('data-testid')).toBe('lesson-nav-next');
    expect(nav.querySelector('a[href^="index.html"]')?.getAttribute('data-testid')).toBe('lesson-nav-all');
  });
});
