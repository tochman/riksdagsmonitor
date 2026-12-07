/**
 * @module generate-news-indexes/template/filters
 * @description Filter panel of the news list (U4, AC3.1.2; Direction A
 * news board, US-0405 U4 AC1.7.1, with a `data-testid` on every control): a
 * search box, one checkbox per kind of article with its count, and topic
 * and sort under "More filters". The counts written here are for English;
 * the inline script updates them for the interface language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../../html-utils.js';
import type { ArticleTypeValue, FilterLabels, LanguageConfig } from '../types.js';

/** The kinds of article, in the order the filter lists them. */
export const ARTICLE_KINDS: readonly ArticleTypeValue[] = ['retrospective', 'analysis', 'prospective', 'breaking'];

/** Articles per kind. */
export type KindCounts = Readonly<Record<ArticleTypeValue, number>>;

/** Count articles per kind. */
export function countKinds(articles: ReadonlyArray<{ readonly type: ArticleTypeValue }>): KindCounts {
  const counts: Record<ArticleTypeValue, number> = { prospective: 0, retrospective: 0, analysis: 0, breaking: 0 };
  for (const a of articles) counts[a.type] += 1;
  return counts;
}

function kindCheckbox(kind: ArticleTypeValue, label: string, count: number): string {
  return `          <li><label class="rm-kind-option">
            <input type="checkbox" name="kind" value="${kind}" data-testid="news-kind-${kind}">
            <span data-i18n="news.filters.${kind}">${escapeHtml(label)}</span>
            <span class="rm-kind-count" data-rm-kind-count="${kind}">(${count})</span>
          </label></li>`;
}

/** Render the filter bar. */
export function renderFilterBar(lang: LanguageConfig, counts: KindCounts): string {
  const f: FilterLabels = lang.filters;
  const strip = (label: string): string => escapeHtml(label).replace(/:$/, '');
  return `    <details class="filter-bar-wrapper" open>
      <summary class="filter-bar-toggle">
        <span class="filter-bar-toggle-label" data-i18n="news.filters.label">Filters</span>
        <span class="filter-bar-active-count" id="filter-active-count" aria-live="polite"></span>
      </summary>
      <div class="filter-bar">
      <div class="filter-group search-group">
        <label for="search-input" data-i18n="news.i18n.search">${escapeHtml(lang.i18n.search)}</label>
        <input type="search" id="search-input" data-testid="news-search-input" data-i18n-attr="placeholder:news.i18n.searchPlaceholder" placeholder="${escapeHtml(lang.i18n.searchPlaceholder)}" autocomplete="off">
      </div>

      <fieldset class="filter-group rm-kind-filter" id="filter-kinds">
        <legend data-i18n="news.filters.kind">Kind</legend>
        <ul class="rm-kind-options" role="list">
${ARTICLE_KINDS.map((kind) => kindCheckbox(kind, f[kind], counts[kind])).join('\n')}
        </ul>
      </fieldset>

      <details class="rm-more-filters">
        <summary data-i18n="news.filters.more">More filters</summary>
        <div class="filter-group">
          <label for="filter-topic" data-i18n="news.filters.topic">${strip(f.topic)}</label>
          <select id="filter-topic" data-testid="news-topic-select">
            <option value="all" data-i18n="news.filters.allTopics">${escapeHtml(f.allTopics)}</option>
            <option value="parliament" data-i18n="news.filters.parliament">${escapeHtml(f.parliament)}</option>
            <option value="government" data-i18n="news.filters.government">${escapeHtml(f.government)}</option>
            <option value="eu">EU</option>
            <option value="defense" data-i18n="news.filters.defense">${escapeHtml(f.defense)}</option>
            <option value="environment" data-i18n="news.filters.environment">${escapeHtml(f.environment)}</option>
            <option value="committees" data-i18n="news.filters.committees">${escapeHtml(f.committees)}</option>
            <option value="legislation" data-i18n="news.filters.legislation">${escapeHtml(f.legislation)}</option>
          </select>
        </div>

        <div class="filter-group">
          <label for="filter-sort" data-i18n="news.filters.sort">${strip(f.sort)}</label>
          <select id="filter-sort" data-testid="news-sort-select">
            <option value="date-desc" data-i18n="news.filters.newest">${escapeHtml(f.newest)}</option>
            <option value="date-asc" data-i18n="news.filters.oldest">${escapeHtml(f.oldest)}</option>
            <option value="title" data-i18n="news.filters.titleSort">${escapeHtml(f.titleSort)}</option>
          </select>
        </div>
      </details>
    </div>
    </details>`;
}
