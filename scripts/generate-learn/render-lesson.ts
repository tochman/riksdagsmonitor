/**
 * @module Infrastructure/GenerateLearn/RenderLesson
 * @description One lesson page (`learn/<n>-<slug>-<lang>.html`,
 * LearnSection, U4): the lesson text, its real vote as "How each party
 * voted" with a link to the Riksdag's record (AC9.2.1), links to the
 * dashboards and pages it uses, and "Questions to discuss" at the end
 * (AC9.2.2). Lessons are content pages in English and Swedish.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderVoteSection, type ArticleVote } from '../render-lib/article-votes.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import { REQUIRED_LESSON_SLUGS, type Lesson, type LessonBlock, type LessonLanguage } from './lessons.js';

interface LessonPageText {
  readonly lesson: (n: number, of: number) => string;
  readonly minutes: (n: number) => string;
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
    readMore: 'Read more',
    questions: 'Questions to discuss',
    allLessons: 'All lessons',
    previous: 'Previous lesson',
    next: 'Next lesson',
  },
  sv: {
    lesson: (n, of) => `Lektion ${n} av ${of}`,
    minutes: (n) => `${n} min läsning`,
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

function renderBlock(block: LessonBlock): string {
  if (block.type === 'heading') return `        <h2>${escapeHtml(block.text)}</h2>`;
  if (block.type === 'paragraph') return `        <p>${escapeHtml(block.text)}</p>`;
  return `        <ul>\n${block.items.map((item) => `          <li>${escapeHtml(item)}</li>`).join('\n')}\n        </ul>`;
}

function neighbour(number: number, lang: LessonLanguage): string | null {
  const slug = REQUIRED_LESSON_SLUGS[number - 1];
  return slug ? lessonFileName({ number, slug }, lang) : null;
}

/** One lesson page, with its resolved votes. */
export function renderLessonPage(lesson: Lesson, lang: LessonLanguage, votes: readonly ArticleVote[]): string {
  const text = TEXT[lang];
  const total = REQUIRED_LESSON_SLUGS.length;
  const links = lesson.links.map((l) => `          <li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`).join('\n');
  const previous = neighbour(lesson.number - 1, lang);
  const next = neighbour(lesson.number + 1, lang);
  const body = `    <div class="rm-page rm-page--article">
      <article class="rm-lesson" lang="${lang}">
        <header class="rm-lesson-header">
          <p class="rm-lesson-eyebrow">${escapeHtml(text.lesson(lesson.number, total))} · ${escapeHtml(text.minutes(lesson.readingMinutes))}</p>
          <h1>${escapeHtml(lesson.title)}</h1>
          <p class="rm-lead">${escapeHtml(lesson.summary)}</p>
        </header>
      <section class="rm-lesson-body">
${lesson.body.map(renderBlock).join('\n')}
      </section>
${renderVoteSection(votes, lang, { headingId: 'rm-lesson-votes-title' })}
      <section class="rm-lesson-links" aria-labelledby="rm-lesson-links-title">
        <h2 id="rm-lesson-links-title">${escapeHtml(text.readMore)}</h2>
        <ul>
${links}
        </ul>
      </section>
      <section class="rm-lesson-questions" aria-labelledby="rm-lesson-questions-title">
        <h2 id="rm-lesson-questions-title">${escapeHtml(text.questions)}</h2>
        <ol>
${lesson.discussionQuestions.map((q) => `          <li>${escapeHtml(q)}</li>`).join('\n')}
        </ol>
      </section>
      </article>
      <nav class="rm-lesson-nav" aria-label="${escapeHtml(text.allLessons)}">
        <ul>
${previous ? `          <li><a href="${previous}" rel="prev">${escapeHtml(text.previous)}</a></li>\n` : ''}          <li><a href="index.html${lang === 'sv' ? '?lang=sv' : ''}">${escapeHtml(text.allLessons)}</a></li>
${next ? `          <li><a href="${next}" rel="next">${escapeHtml(text.next)}</a></li>\n` : ''}        </ul>
      </nav>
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
