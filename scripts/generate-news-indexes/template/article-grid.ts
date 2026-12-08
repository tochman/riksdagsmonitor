/**
 * @module generate-news-indexes/template/article-grid
 * @description The news list as on the Direction A news board (US-0405 U4,
 * AC1.7.1): a plain ruled ordered list, not a card grid (skeleton items until the
 * inline script fills it), the empty state for interface languages without
 * articles (AC3.2.1, AC3.2.2: links to the English and Swedish lists with
 * their counts) and the no-match state with "Clear search" (AC3.1.3).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../../html-utils.js';
import type { LanguageConfig } from '../types.js';

/** Articles per content language, shown in the empty-state links. */
export interface LanguageCounts {
  readonly en: number;
  readonly sv: number;
}

/** Render a single article skeleton (used three times in the list). */
function skeletonCard(): string {
  return `      <li class="article-card-skeleton" aria-hidden="true">
        <div class="skeleton-line skeleton-meta"></div>
        <div class="skeleton-line skeleton-title"></div>
        <div class="skeleton-line skeleton-title-2"></div>
        <div class="skeleton-line skeleton-excerpt"></div>
        <div class="skeleton-line skeleton-excerpt-2"></div>
        <div class="skeleton-line skeleton-tags"></div>
      </li>`;
}

function languageLink(lang: keyof LanguageCounts, key: string, label: string, count: number): string {
  return `<a class="btn" href="?lang=${lang}"><span data-i18n="news.emptyLanguage.${key}">${label}</span> <span class="rm-ltr" dir="ltr" data-rm-lang-count="${lang}">(${count})</span></a>`;
}

/** Render the article list (3 skeleton placeholders) and the empty and no-match states. */
export function renderArticleGrid(lang: LanguageConfig, counts: LanguageCounts): string {
  return `    <ol class="rm-news-list" id="articles-grid" aria-busy="true" data-testid="news-list">
${skeletonCard()}
${skeletonCard()}
${skeletonCard()}
    </ol>

    <div id="no-articles" class="news-empty-state" role="status" hidden>
      <h2 class="news-empty-state-title" data-i18n="news.emptyLanguage.title">No articles in this language yet</h2>
      <p data-i18n="news.emptyLanguage.body">Articles are published in English and Swedish. Choose one of them to read the news.</p>
      <p class="news-empty-state-actions">
        ${languageLink('en', 'showEnglish', 'Show English articles', counts.en)}
        ${languageLink('sv', 'showSwedish', 'Show Swedish articles', counts.sv)}
      </p>
    </div>

    <div id="no-results" class="news-empty-state" role="status" hidden>
      <p data-i18n="news.noResults">${escapeHtml(lang.noResults)}</p>
      <button type="button" id="clear-filters-btn" class="clear-filters-btn" data-testid="news-clear-search-button"><span class="clear-filters-label" data-i18n="news.clearSearch">Clear search</span></button>
    </div>

    <div class="pagination-controls" role="navigation" aria-label="${escapeHtml(lang.i18n.loadMore)}" data-i18n-attr="aria-label:news.i18n.loadMore">
      <p id="article-counter" class="article-counter" aria-live="polite" aria-atomic="true"></p>
      <button type="button" id="load-more-btn" class="load-more-btn btn" hidden data-testid="news-load-more-button" data-i18n="news.i18n.loadMore">${escapeHtml(lang.i18n.loadMore)}</button>
    </div>`;
}
