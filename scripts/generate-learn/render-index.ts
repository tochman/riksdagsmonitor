/**
 * @module Infrastructure/GenerateLearn/RenderIndex
 * @description The Learn page (`learn/index.html`, LearnSection, U4): one
 * page in the 14 interface languages. It holds the numbered lesson list in
 * English and in Swedish (AC9.1.1) and an empty state for the other
 * languages that links to both (AC9.3.1). Which one shows follows the
 * interface language the head script puts on `<html data-rm-lang>`, in CSS
 * (`styles/foundation/pages.css`), so the page needs no script of its own.
 *
 * Direction A (US-0405 U7, AC1.9.1): a plain list on the page width, each
 * lesson its number in the heading face beside the title, the summary and
 * the reading time, with ruled rows and no panels.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import { LESSON_LANGUAGES, type Lesson, type LessonLanguage } from './lessons.js';
import { lessonFileName, readingTime } from './render-lesson.js';

function renderList(lessons: readonly Lesson[], lang: LessonLanguage): string {
  // The number is shown in the heading face beside the text; the list is an
  // <ol>, so screen readers already hear it and the visible copy is hidden
  // from them.
  const items = lessons.map((lesson) => `        <li class="rm-lesson-item">
          <span class="rm-lesson-number" aria-hidden="true">${lesson.number}</span>
          <div class="rm-lesson-text">
            <a class="rm-lesson-title" href="${lessonFileName(lesson, lang)}" data-testid="learn-lesson-link">${escapeHtml(lesson.title)}</a>
            <p class="rm-lesson-summary">${escapeHtml(lesson.summary)}</p>
            <p class="rm-lesson-time">${escapeHtml(readingTime(lesson.readingMinutes, lang))}</p>
          </div>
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
      <div class="rm-learn-empty" data-rm-learn-empty role="status">
        <h2 data-i18n="learn.empty.title">Lessons are in English and Swedish</h2>
        <p data-i18n="learn.empty.body">The lessons are written in English and Swedish. Choose one of them to read.</p>
        <p class="rm-learn-empty-actions">
          <a class="rm-button rm-button--secondary" href="?lang=en" data-testid="learn-empty-english" data-i18n="learn.empty.showEnglish">English lessons</a>
          <a class="rm-button rm-button--secondary" href="?lang=sv" data-testid="learn-empty-swedish" data-i18n="learn.empty.showSwedish">Swedish lessons</a>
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
