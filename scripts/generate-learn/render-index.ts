/**
 * @module Infrastructure/GenerateLearn/RenderIndex
 * @description The Learn page (`learn/index.html`, LearnSection, U4): one
 * page in the 14 interface languages. It holds the numbered lesson list in
 * English and in Swedish (AC9.1.1) and an empty state for the other
 * languages that links to both (AC9.3.1). Which one shows follows the
 * interface language the head script puts on `<html data-rm-lang>`, in CSS
 * (`styles/foundation/pages.css`), so the page needs no script of its own.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import { LESSON_LANGUAGES, type Lesson, type LessonLanguage } from './lessons.js';
import { lessonFileName, readingTime } from './render-lesson.js';

function renderList(lessons: readonly Lesson[], lang: LessonLanguage): string {
  const items = lessons.map((lesson) => `        <li class="rm-lesson-item">
          <a class="rm-lesson-title" href="${lessonFileName(lesson, lang)}">${escapeHtml(lesson.title)}</a>
          <p class="rm-lesson-summary">${escapeHtml(lesson.summary)}</p>
          <p class="rm-lesson-time">${escapeHtml(readingTime(lesson.readingMinutes, lang))}</p>
        </li>`).join('\n');
  return `      <ol class="rm-lesson-list" data-rm-learn-list="${lang}" lang="${lang}">
${items}
      </ol>`;
}

/** The Learn page with both lesson lists and the empty state. */
export function renderLearnIndex(lessons: Readonly<Record<LessonLanguage, readonly Lesson[]>>): string {
  const body = `    <div class="rm-page rm-learn">
      <h1 data-i18n="learn.title">Learn</h1>
      <p class="rm-lead" data-i18n="learn.lead">Five short lessons on how Sweden's parliament works, each built around a real vote, with questions to discuss.</p>
${LESSON_LANGUAGES.map((lang) => renderList(lessons[lang], lang)).join('\n')}
      <div class="rm-learn-empty news-empty-state" data-rm-learn-empty role="status">
        <h2 data-i18n="learn.empty.title">Lessons are in English and Swedish</h2>
        <p data-i18n="learn.empty.body">The lessons are written in English and Swedish. Choose one of them to read.</p>
        <p class="news-empty-state-actions">
          <a class="btn" href="?lang=en" data-i18n="learn.empty.showEnglish">English lessons</a>
          <a class="btn" href="?lang=sv" data-i18n="learn.empty.showSwedish">Swedish lessons</a>
        </p>
      </div>
    </div>`;
  return renderChromedPage({
    lang: 'en',
    title: 'Learn',
    description: 'Five short lessons on how Sweden\'s parliament works, each built around a real vote, with questions to discuss.',
    canonicalPath: 'learn/index.html',
    ogType: 'website',
    heroBanner: false,
  }, body);
}
