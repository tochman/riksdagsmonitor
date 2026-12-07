/**
 * @module generate-news-indexes/template/hero
 * @description Page heading (`<header class="news-page-heading">`) of the
 * news list, as on the Direction A news board (US-0405 U4, AC1.7.1): the
 * kicker, the H1 and the subtitle on the page ground, then one plain line
 * of facts (article count, content languages, latest date). There is no
 * hero panel, banner or metric cards. The ids and `data-i18n` keys the
 * browser code and translations use are kept (FR5.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../../html-utils.js';
import type { LanguageConfig } from '../types.js';

/** Articles are published in English and Swedish. */
const CONTENT_LANGUAGE_COUNT = 2;

/** Render the news-index page heading. */
export function renderHero(
  lang: LanguageConfig,
  metricLabels: Readonly<Record<'articles' | 'languages' | 'latest' | 'pipeline', string>>,
  articleCount: number,
  latestDate: string,
): string {
  return `    <header class="news-page-heading">
      <p class="news-kicker" data-i18n="news.heroMetrics.pipeline">${escapeHtml(metricLabels.pipeline)}</p>
      <h1 data-i18n="news.title">${escapeHtml(lang.title)}</h1>
      <p class="news-page-subtitle" data-i18n="news.subtitle">${escapeHtml(lang.subtitle)}</p>
      <dl class="news-page-facts" aria-label="${escapeHtml(lang.title)} statistics">
        <div>
          <dt data-i18n="news.heroMetrics.articles">${escapeHtml(metricLabels.articles)}</dt>
          <dd id="news-metric-articles">${articleCount.toLocaleString(lang.code)}</dd>
        </div>
        <div>
          <dt data-i18n="news.heroMetrics.languages">${escapeHtml(metricLabels.languages)}</dt>
          <dd>${CONTENT_LANGUAGE_COUNT}</dd>
        </div>
        <div>
          <dt data-i18n="news.heroMetrics.latest">${escapeHtml(metricLabels.latest)}</dt>
          <dd><time datetime="${latestDate}">${latestDate}</time></dd>
        </div>
      </dl>
    </header>`;
}
