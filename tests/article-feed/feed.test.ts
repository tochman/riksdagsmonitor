/**
 * @module tests/article-feed/feed
 * @description The article feed: what each file and the index hold, and when
 * a version changes (US-0210: FR1, FR2, FR3.3, FR4.1 to FR4.3).
 */

import { describe, expect, it } from 'vitest';

import { feedArticle, feedIndex, parseChanges, readPage, type ArticleChange, type ArticleSource, type FeedArticle, type PageRecord } from '../../scripts/article-feed/feed.js';
import { DATE, ID, makeEvidence } from './samples.js';

const SITE = 'https://riksdagsmonitor.netlify.app';
const OLD = '2026-06-13-realtime-monitor';

const pagesOf = (id: string): PageRecord[] => ['en', 'sv'].map((lang) => ({
  file: `${id}-${lang}.html`, headline: `Headline ${lang}`, description: `Description ${lang}`, datePublished: `${DATE}T00:00:00Z`,
}));

const SOURCE: ArticleSource = {
  english: `---\nslug: ${ID}\ngenerated_at: 2026-12-15T05:00:00Z\n---\n## What Happened\n<!-- source: a.md -->\nHE1054 builds on HE01FiU1.\n\n## Reader Intelligence Guide\n\nUse it.\n\n## Article Sources\n\n- a.md\n`,
  swedish: '---\ntitle: Rubriken\ndescription: Ingressen\n---\n## Det här hände\n\nHE1054 bygger på HE01FiU1.\n\n## Läsguide\n\nAnvänd den.\n\n## Artikelns källor\n\n- a.md\n',
  evidence: makeEvidence(),
};
const CORRECTED: ArticleChange = { on: '2026-12-16', kind: 'corrected', reason: 'A wrong date.' };
const WITHDRAWN: ArticleChange = { on: '2026-12-17', kind: 'withdrawn', reason: 'Wrong throughout.' };

const make = (source = SOURCE, changes: ArticleChange[] = [], id = ID): FeedArticle => feedArticle(id, pagesOf(id), source, changes);

describe('an article of the restarted newsroom', () => {
  it('has its data, and the text in both languages without front matter, comments, guide and sources', () => {
    const article = make();
    expect(article).toMatchObject({
      schemaVersion: 1, id: ID, status: 'published', type: 'motions', publishedOn: DATE, changedOn: DATE, covers: { start: '2026-12-08', end: '2026-12-14' }, aiGenerated: true, changes: [],
    });
    expect(article.version).toMatch(/^[0-9a-f]{16}$/);
    expect(article.languages).toEqual({
      en: { title: 'Headline en', summary: 'Description en', pageUrl: `${SITE}/news/${ID}-en.html`, body: '## What Happened\nHE1054 builds on HE01FiU1.' },
      sv: { title: 'Rubriken', summary: 'Ingressen', pageUrl: `${SITE}/news/${ID}-sv.html`, body: '## Det här hände\n\nHE1054 bygger på HE01FiU1.' },
    });
  });

  it('lists the documents it was written from and those its text names, each with a link', () => {
    expect(make().documents).toEqual([
      { id: 'HE1054', title: 'En ny strategi', url: 'https://data.riksdagen.se/dokument/HE1054.html' },
      { id: 'HE1055', title: 'Minoriteter', url: 'https://data.riksdagen.se/dokument/HE1055.html' },
      { id: 'HE01FiU1', title: null, url: 'https://data.riksdagen.se/dokument/HE01FiU1.html' },
    ]);
  });

  it('marks its evidence as notes that were not reviewed, with what was corrected in them', () => {
    const { specialists, corrections } = makeEvidence();
    const { evidence } = make();
    expect(evidence).toEqual({ status: 'available', reviewed: false, note: expect.stringMatching(/not reviewed.*the article goes first/), specialists, corrections });
    expect(make({ ...SOURCE, evidence: makeEvidence({ corrections: undefined }) }).evidence).toMatchObject({ corrections: [] });
  });

  it.each<[string, string[]]>([
    ['HD01FöU7, H901FiU12, HD03267, HD024194, HD0399 and HD09120', ['H901FiU12', 'HD01FöU7', 'HD024194', 'HD0399', 'HD03267', 'HD09120']],
    ['HDA3EUN37 of the committee on the European Union', ['HDA3EUN37']],
    ['H2022, HD01, HD26 and xHD03267', []],
  ])('finds the documents in: %s', (english, ids) => {
    expect(feedArticle(OLD, pagesOf(OLD), { english }, []).documents.map(({ id }) => id).sort()).toEqual([...ids].sort());
  });
});

describe('an article from before the restart', () => {
  it('has what exists, and says that text and evidence do not', () => {
    const article = make({ english: 'HD024192 and HD024192', swedish: '## A short summary' }, [], OLD);
    expect(article.languages.en).toEqual({ title: 'Headline en', summary: 'Description en', pageUrl: `${SITE}/news/${OLD}-en.html`, body: null });
    expect(article.languages.sv).toMatchObject({ title: 'Headline sv', body: null });
    expect(article).toMatchObject({ publishedOn: '2026-06-13', covers: null, evidence: { status: 'not-available' } });
    expect(article.documents).toEqual([{ id: 'HD024192', title: null, url: 'https://data.riksdagen.se/dokument/HD024192.html' }]);
  });
});

describe('the id', () => {
  const page = (file: string, datePublished = '2026-02-06T23:00:00+00:00'): PageRecord => ({ ...pagesOf(ID)[0], file, datePublished });

  it.each([
    [`${ID}-en.html`, ID, 'en'],
    [`${ID}-sv.html`, ID, 'sv'],
    ['2026-02-week-ahead-sv.html', '2026-02-week-ahead', 'sv'],
    // One article in two languages. The plain id belongs to another article of that day.
    ['2026-05-04-realtime-pulse.html', '2026-05-04-realtime-pulse-html', 'en'],
    ['2026-05-04-realtime-pulse_sv.html', '2026-05-04-realtime-pulse-html', 'sv'],
  ])('of the page %s', (file, id, language) => {
    expect(readPage(page(file))).toEqual({ id, language });
    expect(id).toMatch(/^\d{4}-\d{2}(?:-\d{2})?-[A-Za-z0-9-]+$/);
  });

  it.each(['week-ahead-en.html', '2026/05-en.html', '2026-05-04-a b-en.html', '2026-02-30-motions-en.html'])('is refused for the page %s', (file) => {
    expect(() => readPage(page(file))).toThrow(file);
  });

  it('keeps the type and the real pages of an odd name', () => {
    const pages = [page('2026-05-04-realtime-pulse.html'), page('2026-05-04-realtime-pulse_sv.html')];
    expect(feedArticle('2026-05-04-realtime-pulse-html', pages, {}, [])).toMatchObject({
      type: 'realtime-pulse',
      publishedOn: '2026-05-04',
      languages: { en: { pageUrl: `${SITE}/news/2026-05-04-realtime-pulse.html` }, sv: { pageUrl: `${SITE}/news/2026-05-04-realtime-pulse_sv.html` } },
    });
  });

  it('without a day takes the Swedish day the page was published', () => {
    expect(feedArticle('2026-02-week-ahead', [page('2026-02-week-ahead-en.html')], {}, [])).toMatchObject({ type: 'week-ahead', publishedOn: '2026-02-07', changedOn: '2026-02-07' });
    expect(() => feedArticle('2026-02-week-ahead', [page('2026-02-week-ahead-en.html', 'soon')], {}, [])).toThrow('2026-02-week-ahead');
  });

  it('without a day and without pages takes the day that was recorded', () => {
    expect(feedArticle('2026-02-week-ahead', [], {}, [{ ...WITHDRAWN, publishedOn: '2026-02-07' }])).toMatchObject({ status: 'withdrawn', publishedOn: '2026-02-07' });
    expect(() => feedArticle('2026-02-week-ahead', [], {}, [WITHDRAWN])).toThrow('publishedOn');
  });
});

describe('the version', () => {
  it('stays the same for the same content, also when it was built at another time', () => {
    expect(make({ ...SOURCE, english: SOURCE.english?.replace('T05:00', 'T06:00') })).toEqual(make());
  });

  it('differs when anything in the file does', () => {
    const [english, swedish] = pagesOf(ID);
    const articles = [
      make(),
      make({ ...SOURCE, swedish: SOURCE.swedish?.replace('bygger', 'vilar') }),
      make({ ...SOURCE, evidence: makeEvidence({ covers: { start: '2026-12-09', end: '2026-12-14' } }) }),
      make({ ...SOURCE, evidence: makeEvidence({ corrections: [] }) }),
      make(SOURCE, [CORRECTED]),
      make(SOURCE, [WITHDRAWN]),
      feedArticle(ID, [{ ...english, headline: 'Another' }, swedish], SOURCE, []),
      feedArticle(ID, [english], SOURCE, []),
    ];
    expect(new Set(articles.map(({ version }) => version)).size).toBe(articles.length);
  });
});

describe('corrections and withdrawals', () => {
  it('are all shown with their reasons, and the last one gives the day', () => {
    const changes: ArticleChange[] = [CORRECTED, { ...CORRECTED, on: '2026-12-18', reason: 'A wrong name.' }];
    expect(make(SOURCE, changes)).toMatchObject({ status: 'published', changedOn: '2026-12-18', changes });
  });

  it('keep the file of a withdrawn article, without text and evidence, also when its pages are gone', () => {
    for (const article of [make(SOURCE, [CORRECTED, WITHDRAWN]), feedArticle(ID, [], {}, [CORRECTED, WITHDRAWN])]) {
      expect(article).toMatchObject({
        id: ID, status: 'withdrawn', type: 'motions', publishedOn: DATE, changedOn: '2026-12-17', covers: null,
        languages: { en: null, sv: null }, documents: [], evidence: { status: 'not-available' }, changes: [CORRECTED, WITHDRAWN],
      });
    }
  });

  it('are read from their file', () => {
    const changes = { [ID]: [CORRECTED, WITHDRAWN] };
    expect(parseChanges(JSON.stringify(changes))).toEqual(changes);
  });

  it.each<[string, unknown]>([
    ['a list', []],
    ['an id that is none', { x: [CORRECTED] }],
    ['an article without changes', { [ID]: [] }],
    ['a day that does not exist', { [ID]: [{ ...CORRECTED, on: '2026-02-30' }] }],
    ['an empty reason', { [ID]: [{ ...CORRECTED, reason: ' ' }] }],
    ['an unknown kind', { [ID]: [{ ...CORRECTED, kind: 'removed' }] }],
    ['an unknown field', { [ID]: [{ ...CORRECTED, by: 'someone' }] }],
    ['the newest first', { [ID]: [WITHDRAWN, CORRECTED] }],
  ])('are refused for %s', (_name, value) => {
    expect(() => parseChanges(JSON.stringify(value))).toThrow('data/article-changes.json');
  });

  it('are refused when they are no JSON', () => {
    expect(() => parseChanges('{')).toThrow('data/article-changes.json');
  });
});

describe('the index', () => {
  it('lists every article, the newest first, with what a reader needs to choose', () => {
    const older = make({}, [], OLD);
    const index = feedIndex([older, make(SOURCE, [CORRECTED])]);
    expect(index).toMatchObject({ schemaVersion: 1, publisher: 'Riksdagsmonitor', site: SITE, aiGenerated: true });
    expect(index.articles).toEqual([
      {
        id: ID, version: make(SOURCE, [CORRECTED]).version, status: 'published', type: 'motions', publishedOn: DATE, changedOn: '2026-12-16',
        title: { en: 'Headline en', sv: 'Rubriken' }, hasBody: { en: true, sv: true }, hasEvidence: true, changes: 1, url: `${SITE}/feed/v1/articles/${ID}.json`,
      },
      {
        id: OLD, version: older.version, status: 'published', type: 'realtime-monitor', publishedOn: '2026-06-13', changedOn: '2026-06-13',
        title: { en: 'Headline en', sv: 'Headline sv' }, hasBody: { en: false, sv: false }, hasEvidence: false, changes: 0, url: `${SITE}/feed/v1/articles/${OLD}.json`,
      },
    ]);
  });
});
