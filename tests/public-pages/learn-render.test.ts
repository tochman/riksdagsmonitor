/**
 * @module Tests/PublicPages/LearnRender
 * @description Learn: the lesson list and the lesson pages
 * (U4, US9.1: AC9.1.1; US9.2: AC9.2.1, AC9.2.2; US9.3: AC9.3.1).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import { generateLearn } from '../../scripts/generate-learn/cli.js';
import { parseLessonFile } from '../../scripts/generate-learn/lessons.js';
import { renderLearnIndex } from '../../scripts/generate-learn/render-index.js';
import { lessonFileName, renderLessonPage } from '../../scripts/generate-learn/render-lesson.js';
import { loadBallotVotes, resolveArticleVotes } from '../../scripts/render-lib/article-votes.js';
import { fixturePath, tempDir } from './fixtures.js';

const read = (lang: 'en' | 'sv'): ReturnType<typeof parseLessonFile> =>
  parseLessonFile(JSON.parse(readFileSync(fixturePath('learn', `${lang}.json`), 'utf8')), lang);
const LESSONS = { en: read('en'), sv: read('sv') };
const VOTES = loadBallotVotes(fixturePath('ballot-party-rows.csv'));

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('renderLearnIndex', () => {
  const doc = parse(renderLearnIndex(LESSONS));

  it('lists five numbered lessons for English and for Swedish, each with title, summary and reading time', () => {
    for (const lang of ['en', 'sv'] as const) {
      const items = [...doc.querySelectorAll(`ol[data-rm-learn-list="${lang}"] > li`)];
      expect(items).toHaveLength(5);
      expect(items[0]!.querySelector('a')?.getAttribute('href')).toBe(`1-who-the-349-members-are-${lang}.html`);
      expect(text(items[1]!.querySelector('.rm-lesson-summary'))).toBe(LESSONS[lang][1]!.summary);
      expect(text(items[1]!.querySelector('.rm-lesson-time'))).toMatch(/6/);
    }
    expect(doc.querySelector('ol[data-rm-learn-list="sv"]')?.getAttribute('lang')).toBe('sv');
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
  });

  it('has an empty state for the other languages, linking to the English and Swedish lessons', () => {
    const empty = doc.querySelector('[data-rm-learn-empty]')!;
    expect(empty.getAttribute('data-i18n')).toBeNull();
    expect(text(empty.querySelector('[data-i18n="learn.empty.title"]'))).not.toBe('');
    expect([...empty.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['?lang=en', '?lang=sv']);
    expect(doc.documentElement.innerHTML).toContain('/src/browser/i18n-entry.ts');
  });
});

describe('renderLessonPage', () => {
  const lesson = LESSONS.en[1]!;
  const doc = parse(renderLessonPage(lesson, 'en', resolveArticleVotes(lesson.votes, VOTES, 'learn')));

  it('shows its real vote as a table with a link to the Riksdag record, and its links', () => {
    const votes = doc.querySelector('.rm-article-votes')!;
    expect(votes.querySelector('caption')?.textContent).toContain('Valfrågor');
    expect(votes.querySelector('a[href^="https://data.riksdagen.se/votering/A-2024"]')).not.toBeNull();
    expect([...doc.querySelectorAll('.rm-lesson-links a')].map((a) => a.getAttribute('href'))).toContain('../dashboards/parties.html');
  });

  it('ends with the discussion questions', () => {
    const sections = [...doc.querySelectorAll('article section')];
    const last = sections.at(-1)!;
    expect(text(last.querySelector('h2'))).toBe('Questions to discuss');
    expect([...last.querySelectorAll('ol li')].map(text)).toEqual(lesson.discussionQuestions);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(lessonFileName(lesson, 'sv')).toBe('2-how-a-bill-becomes-law-sv.html');
  });
});

describe('generateLearn', () => {
  it('writes the list and ten lesson pages, and refuses a vote outside the term', () => {
    const out = tempDir('learn');
    const result = generateLearn({ contentDir: fixturePath('learn'), ballotCsv: fixturePath('ballot-party-rows.csv'), outDir: out, today: '2025-06-01' });
    expect(result.pages).toBe(11);
    expect(existsSync(join(out, 'index.html'))).toBe(true);
    expect(existsSync(join(out, '5-reading-the-data-yourself-sv.html'))).toBe(true);
    expect(() => generateLearn({ contentDir: fixturePath('learn'), ballotCsv: fixturePath('ballot-old-term.csv'), outDir: out, today: '2019-06-01' }))
      .toThrow(/lesson 1.*C-2025:SAKFRÅGAN/i);
  });
});
