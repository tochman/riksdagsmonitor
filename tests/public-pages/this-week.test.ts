/**
 * @module Tests/PublicPages/ThisWeek
 * @description The homepage "This week" list (U4, US2.1: AC2.1.1, AC2.1.3).
 */
import { describe, it, expect } from 'vitest';

import { selectThisWeek, thisWeekByLanguage } from '../../scripts/generate-homepage/this-week.js';
import type { ArticleTypeValue, NewsArticleMetadata } from '../../scripts/generate-news-indexes/types.js';

function article(slug: string, date: string, type: ArticleTypeValue = 'retrospective', lang = 'en'): NewsArticleMetadata {
  return { slug, lang, title: `Title ${slug}`, description: `Summary ${slug}`, date, type, topics: [], tags: [] };
}

const TODAY = '2026-06-12';

describe('selectThisWeek', () => {
  it('lists decision articles from the last seven days, newest first, linking each to its article', () => {
    const week = selectThisWeek([
      article('a-en.html', '2026-06-06'),
      article('b-en.html', '2026-06-11'),
      article('c-en.html', '2026-06-05'),
      article('2026/06/d-en.html', '2026-06-12'),
    ], TODAY);
    expect(week.quietWeek).toBe(false);
    expect(week.items.map((i) => i.href)).toEqual(['news/2026/06/d-en.html', 'news/b-en.html', 'news/a-en.html']);
    expect(week.items[0]).toMatchObject({ title: 'Title 2026/06/d-en.html', summary: 'Summary 2026/06/d-en.html', date: '2026-06-12' });
  });

  it('leaves out articles that are not about decisions and articles dated after today', () => {
    const week = selectThisWeek([
      article('a-en.html', '2026-06-10', 'prospective'),
      article('b-en.html', '2026-06-10', 'analysis'),
      article('c-en.html', '2026-06-13'),
      article('d-en.html', '2026-06-09'),
    ], TODAY);
    expect(week.items.map((i) => i.href)).toEqual(['news/d-en.html']);
  });

  it('says it is a quiet week and shows the three most recent decision articles when none are this week', () => {
    const week = selectThisWeek([
      article('a-en.html', '2026-05-01'),
      article('b-en.html', '2026-05-20'),
      article('c-en.html', '2026-04-01'),
      article('d-en.html', '2026-05-10'),
      article('e-en.html', '2026-06-10', 'analysis'),
    ], TODAY);
    expect(week.quietWeek).toBe(true);
    expect(week.items.map((i) => i.href)).toEqual(['news/b-en.html', 'news/d-en.html', 'news/a-en.html']);
  });

  it('gives an empty quiet week when there are no decision articles at all', () => {
    expect(selectThisWeek([], TODAY)).toEqual({ quietWeek: true, items: [] });
  });
});

describe('thisWeekByLanguage', () => {
  it('keeps the English and Swedish lists separate', () => {
    const lists = thisWeekByLanguage({
      en: [article('a-en.html', '2026-06-10')],
      sv: [article('a-sv.html', '2026-06-11', 'retrospective', 'sv'), article('b-sv.html', '2026-06-01', 'retrospective', 'sv')],
      de: [article('a-de.html', '2026-06-11', 'retrospective', 'de')],
    }, TODAY);
    expect(Object.keys(lists)).toEqual(['en', 'sv']);
    expect(lists.en.items.map((i) => i.href)).toEqual(['news/a-en.html']);
    expect(lists.sv.items.map((i) => i.href)).toEqual(['news/a-sv.html']);
  });

  it('gives an empty quiet week for a language with no articles', () => {
    const lists = thisWeekByLanguage({ en: [article('a-en.html', '2026-06-10')] }, TODAY);
    expect(lists.sv).toEqual({ quietWeek: true, items: [] });
    expect(thisWeekByLanguage({}, TODAY).en).toEqual({ quietWeek: true, items: [] });
  });
});
