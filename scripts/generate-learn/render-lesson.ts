/**
 * @module Infrastructure/GenerateLearn/RenderLesson
 * @description One lesson page (`learn/<n>-<slug>-<lang>.html`,
 * LearnSection, U4): the lesson text, its real vote as "How each party
 * voted" with a link to the Riksdag's record (AC9.2.1), links to the
 * dashboards and pages it uses, and "Questions to discuss" at the end
 * (AC9.2.2). Lessons are content pages in English and Swedish.
 *
 * Direction A (US-0405 U7, AC1.9.1): the lesson sits in the long-text
 * reading column (`.rm-page--long-text`), with a contents list after the
 * header that links to each of the lesson's headings, the vote, "Read
 * more" and the questions. The vote table is the shared ruled
 * `.rm-table` from `renderVoteSection`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderVoteSection, voteTextFor, type ArticleVote } from '../render-lib/article-votes.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import { REQUIRED_LESSON_SLUGS, type Lesson, type LessonBlock, type LessonLanguage } from './lessons.js';

interface LessonPageText {
  readonly lesson: (n: number, of: number) => string;
  readonly minutes: (n: number) => string;
  readonly contents: string;
  readonly readMore: string;
  readonly questions: string;
  readonly allLessons: string;
  readonly previous: string;
  readonly next: string;
}

const TEXT: Readonly<Record<LessonLanguage, LessonPageText>> = {
  en: {
    lesson: (n, of) => `Lesson ${n} of ${of}`,
    minutes: (n) => `${n} min read`,
    contents: 'In this lesson',
    readMore: 'Read more',
    questions: 'Questions to discuss',
    allLessons: 'All lessons',
    previous: 'Previous lesson',
    next: 'Next lesson',
  },
  sv: {
    lesson: (n, of) => `Lektion ${n} av ${of}`,
    minutes: (n) => `${n} min läsning`,
    contents: 'I den här lektionen',
    readMore: 'Läs mer',
    questions: 'Frågor att diskutera',
    allLessons: 'Alla lektioner',
    previous: 'Föregående lektion',
    next: 'Nästa lektion',
  },
};

/** The page file of a lesson in a language, e.g. `2-how-a-bill-becomes-law-sv.html`. */
export function lessonFileName(lesson: Pick<Lesson, 'number' | 'slug'>, lang: LessonLanguage): string {
  return `${lesson.number}-${lesson.slug}-${lang}.html`;
}

/** "6 min read" in the lesson's language. */
export function readingTime(minutes: number, lang: LessonLanguage): string {
  return TEXT[lang].minutes(minutes);
}

/** One entry of the lesson's contents list: a section heading and its id. */
interface ContentsEntry {
  readonly id: string;
  readonly text: string;
}

const VOTES_HEADING_ID = 'rm-lesson-votes-title';
const LINKS_HEADING_ID = 'rm-lesson-links-title';
const QUESTIONS_HEADING_ID = 'rm-lesson-questions-title';

/** The id of the n-th heading (from 1) in the lesson text. */
function bodyHeadingId(n: number): string {
  return `rm-lesson-section-${n}`;
}

/** The lesson text's own headings, numbered in order, for the contents list. */
function bodyHeadings(lesson: Lesson): ContentsEntry[] {
  return lesson.body
    .filter((block): block is Extract<LessonBlock, { type: 'heading' }> => block.type === 'heading')
    .map((block, i) => ({ id: bodyHeadingId(i + 1), text: block.text }));
}

function renderBlocks(blocks: readonly LessonBlock[]): string {
  let headings = 0;
  return blocks.map((block) => {
    if (block.type === 'heading') {
      headings += 1;
      return `          <h2 id="${bodyHeadingId(headings)}">${escapeHtml(block.text)}</h2>`;
    }
    if (block.type === 'paragraph') return `          <p>${escapeHtml(block.text)}</p>`;
    return `          <ul>\n${block.items.map((item) => `            <li>${escapeHtml(item)}</li>`).join('\n')}\n          </ul>`;
  }).join('\n');
}

/** The contents list: the lesson's headings, the vote, "Read more" and the questions. */
function renderContents(entries: readonly ContentsEntry[], title: string): string {
  return `        <nav class="rm-toc" aria-labelledby="rm-lesson-toc-title">
          <h2 id="rm-lesson-toc-title">${escapeHtml(title)}</h2>
          <ul>
${entries.map((e) => `            <li><a href="#${e.id}" data-testid="lesson-toc-link">${escapeHtml(e.text)}</a></li>`).join('\n')}
          </ul>
        </nav>`;
}

function neighbour(number: number, lang: LessonLanguage): string | null {
  const slug = REQUIRED_LESSON_SLUGS[number - 1];
  return slug ? lessonFileName({ number, slug }, lang) : null;
}

function renderLessonNav(lesson: Lesson, lang: LessonLanguage): string {
  const text = TEXT[lang];
  const previous = neighbour(lesson.number - 1, lang);
  const next = neighbour(lesson.number + 1, lang);
  const item = (href: string, label: string, testId: string, rel = ''): string =>
    `          <li><a href="${href}"${rel ? ` rel="${rel}"` : ''} data-testid="${testId}">${escapeHtml(label)}</a></li>\n`;
  return `      <nav class="rm-lesson-nav" aria-label="${escapeHtml(text.allLessons)}">
        <ul>
${previous ? item(previous, text.previous, 'lesson-nav-previous', 'prev') : ''}${item(`index.html${lang === 'sv' ? '?lang=sv' : ''}`, text.allLessons, 'lesson-nav-all')}${next ? item(next, text.next, 'lesson-nav-next', 'next') : ''}        </ul>
      </nav>`;
}

/** One lesson page, with its resolved votes, in the long-text reading column. */
export function renderLessonPage(lesson: Lesson, lang: LessonLanguage, votes: readonly ArticleVote[]): string {
  const text = TEXT[lang];
  const total = REQUIRED_LESSON_SLUGS.length;
  const links = lesson.links.map((l) => `            <li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`).join('\n');
  const contents: ContentsEntry[] = [
    ...bodyHeadings(lesson),
    ...(votes.length > 0 ? [{ id: VOTES_HEADING_ID, text: voteTextFor(lang).heading }] : []),
    { id: LINKS_HEADING_ID, text: text.readMore },
    { id: QUESTIONS_HEADING_ID, text: text.questions },
  ];
  const body = `    <div class="rm-page rm-page--long-text">
      <article class="rm-lesson" lang="${lang}">
        <header class="rm-lesson-header">
          <p class="rm-lesson-eyebrow">${escapeHtml(text.lesson(lesson.number, total))} · ${escapeHtml(text.minutes(lesson.readingMinutes))}</p>
          <h1>${escapeHtml(lesson.title)}</h1>
          <p class="rm-lead">${escapeHtml(lesson.summary)}</p>
        </header>
${renderContents(contents, text.contents)}
        <section class="rm-lesson-body">
${renderBlocks(lesson.body)}
        </section>
${renderVoteSection(votes, lang, { headingId: VOTES_HEADING_ID })}
        <section class="rm-lesson-links" aria-labelledby="${LINKS_HEADING_ID}">
          <h2 id="${LINKS_HEADING_ID}">${escapeHtml(text.readMore)}</h2>
          <ul>
${links}
          </ul>
        </section>
        <section class="rm-lesson-questions" aria-labelledby="${QUESTIONS_HEADING_ID}">
          <h2 id="${QUESTIONS_HEADING_ID}">${escapeHtml(text.questions)}</h2>
          <ol>
${lesson.discussionQuestions.map((q) => `            <li>${escapeHtml(q)}</li>`).join('\n')}
          </ol>
        </section>
      </article>
${renderLessonNav(lesson, lang)}
    </div>`;
  return renderChromedPage({
    lang,
    title: lesson.title,
    description: lesson.summary,
    canonicalPath: `learn/${lessonFileName(lesson, lang)}`,
    hreflangAlternates: { en: `learn/${lessonFileName(lesson, 'en')}`, sv: `learn/${lessonFileName(lesson, 'sv')}` },
    ogType: 'article',
    heroBanner: false,
    currentSection: 'learn',
  }, body);
}
