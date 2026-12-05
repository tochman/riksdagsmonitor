/**
 * @module Infrastructure/GenerateHomepage/ThisWeek
 * @description The homepage "This week" list (HomePage, U4, US2.1):
 * articles about decisions and votes (the `retrospective` kind) from the
 * last seven days, newest first, one list per article language (English
 * and Swedish). A week without any gives a quiet-week flag and the three
 * most recent decision articles instead (AC2.1.3).
 *
 * Pure: article metadata and "today" in, lists out.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { ArticleTypeValue, NewsArticleMetadata } from '../generate-news-indexes/types.js';

/** The article kind that reports decisions and votes. */
export const DECISION_KIND: ArticleTypeValue = 'retrospective';

/** How many days back "this week" reaches, today included. */
export const WEEK_DAYS = 7;

/** How many recent decision articles a quiet week shows. */
export const QUIET_WEEK_ITEMS = 3;

/** The article languages the homepage lists. */
export const THIS_WEEK_LANGUAGES = ['en', 'sv'] as const;
export type ThisWeekLanguage = (typeof THIS_WEEK_LANGUAGES)[number];

/** One item in the list. */
export interface ThisWeekItem {
  readonly title: string;
  readonly summary: string;
  readonly date: string;
  /** Root-relative link, e.g. `news/2026/06/x-en.html`. */
  readonly href: string;
}

/** The list for one language. */
export interface ThisWeek {
  readonly quietWeek: boolean;
  readonly items: readonly ThisWeekItem[];
}

function daysBefore(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function toItem(article: NewsArticleMetadata): ThisWeekItem {
  return { title: article.title, summary: article.description, date: article.date.slice(0, 10), href: `news/${article.slug}` };
}

/** The list for one language's articles. */
export function selectThisWeek(articles: readonly NewsArticleMetadata[], today: string): ThisWeek {
  const decisions = articles
    .filter((a) => a.type === DECISION_KIND && a.date.slice(0, 10) <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const since = daysBefore(today, WEEK_DAYS);
  const thisWeek = decisions.filter((a) => a.date.slice(0, 10) > since);
  if (thisWeek.length > 0) return { quietWeek: false, items: thisWeek.map(toItem) };
  return { quietWeek: true, items: decisions.slice(0, QUIET_WEEK_ITEMS).map(toItem) };
}

/** The English and Swedish lists from articles grouped by language. */
export function thisWeekByLanguage(
  byLang: Readonly<Record<string, readonly NewsArticleMetadata[]>>,
  today: string,
): Record<ThisWeekLanguage, ThisWeek> {
  return {
    en: selectThisWeek(byLang.en ?? [], today),
    sv: selectThisWeek(byLang.sv ?? [], today),
  };
}
