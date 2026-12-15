/**
 * @module scripts/article-feed/feed
 * @description The article feed for other publications (US-0210: FR1 to FR4):
 * an index and one JSON file per article, at addresses that do not change. An
 * article keeps its id. Its version is a digest of all that its file holds,
 * so it changes when the content does and only then. Pure functions only.
 *
 * Torgny reads this format. Fields may be added; any other change to a name,
 * a type or a meaning must be agreed with Torgny first.
 */

import { createHash } from 'node:crypto';

import { cutOwnSections, readTranslation } from '../render-lib/article-translation.js';
import { isNewsroomDate } from '../render-lib/newsroom-dates.js';
import { day, fields, listOf, oneOf, optional, text, type ArticleEvidence } from './evidence.js';

/** Where the site is. The pages' own `BASE_URL` still names the domain they are to move to. */
const FEED_SITE = 'https://riksdagsmonitor.netlify.app';
export const FEED_PATH = 'feed/v1';

/** Corrections and withdrawals of published articles, written by hand. */
export const CHANGES_FILE = 'data/article-changes.json';

const LANGUAGES = ['en', 'sv'] as const;
type Language = (typeof LANGUAGES)[number];

/** A correction or a withdrawal, and why. */
export interface ArticleChange {
  on: string;
  kind: 'corrected' | 'withdrawn';
  reason: string;
  /** Only for an article whose id has no day and whose pages are gone. */
  publishedOn?: string;
}

/** By article id, the oldest first. */
export type ArticleChanges = Readonly<Record<string, readonly ArticleChange[]>>;

/** One page, as `data/news-articles.json` lists it. */
export interface PageRecord {
  /** The page's file below `news/`. */
  file: string;
  headline: string;
  description: string;
  datePublished: string;
}

/** The texts behind an article. An older one may have none but its pages. */
export interface ArticleSource {
  english?: string;
  swedish?: string;
  /** The text of the pages, read only when there is no article text. */
  pages?: string;
  evidence?: ArticleEvidence;
}

interface FeedText {
  title: string;
  summary: string;
  pageUrl: string;
  /** Markdown, or null for an article from before the restarted newsroom: those are raw analyses, and only the page is offered. */
  body: string | null;
}

type FeedEvidence = {
  status: 'available';
  reviewed: false;
  note: string;
  specialists: ArticleEvidence['specialists'];
  /** The statements that were corrected by hand, as they now stand. */
  corrections: NonNullable<ArticleEvidence['corrections']>;
} | { status: 'not-available' };

/** One article's file. */
export interface FeedArticle {
  schemaVersion: 1;
  id: string;
  version: string;
  status: 'published' | 'withdrawn';
  type: string;
  publishedOn: string;
  /** The day of the last recorded change, or of publication. */
  changedOn: string;
  /** Null when it was not recorded. */
  covers: { start: string; end: string } | null;
  /** The articles are written with AI, and a publication that uses them must be able to say so. */
  aiGenerated: true;
  languages: Record<Language, FeedText | null>;
  /** The documents it was written from and those its text names. A vote is found through its committee report. */
  documents: { id: string; title: string | null; url: string | null }[];
  evidence: FeedEvidence;
  changes: readonly ArticleChange[];
}

type IndexEntry = Pick<FeedArticle, 'id' | 'version' | 'status' | 'type' | 'publishedOn' | 'changedOn'> & {
  title: Record<Language, string | null>;
  hasBody: Record<Language, boolean>;
  hasEvidence: boolean;
  /** How many corrections and withdrawals are recorded. */
  changes: number;
  url: string;
};

export interface FeedIndex {
  schemaVersion: 1;
  publisher: 'Riksdagsmonitor';
  site: string;
  aiGenerated: true;
  /** The newest first. */
  articles: IndexEntry[];
}

const EVIDENCE_NOTE = 'These are the specialists\' working notes, made with AI and not reviewed. If they differ from the article, the article goes first.';

/** A date, or only a month, and the type of article. */
const ID = /^(\d{4}-\d{2})(-\d{2})?-([A-Za-z0-9-]+)$/;

/** Takes an id apart; undefined when it is none. */
function readId(id: string): { date?: string; type: string } | undefined {
  const [, month, dayOfMonth, type] = ID.exec(id) ?? [];
  if (type === undefined || day(`${month}${dayOfMonth ?? '-01'}`, id) !== undefined) return undefined;
  return { ...(dayOfMonth === undefined ? {} : { date: `${month}${dayOfMonth}` }), type: type.replace(/-html$/, '') };
}

/**
 * The article a page belongs to, from the page's name without language and
 * ending. A page named without `-en` or `-sv` is another article than the one
 * with the same name and a language, so its id ends in `-html`.
 */
export function readPage({ file }: Pick<PageRecord, 'file'>): { id: string; language: Language } {
  const usual = /^(.+)-(en|sv)\.html$/.exec(file);
  const id = usual?.[1] ?? file.replace(/(?:_sv)?\.html$/, '-html');
  if (readId(id) === undefined) throw new Error(`the page ${file} gives no article id`);
  return { id, language: usual?.[2] === 'sv' || file.endsWith('_sv.html') ? 'sv' : 'en' };
}

/** Ids such as HE1054, HD03267, HD024192, HE01FiU1 and HDA3EUN37. The second half of a year (H2022) is none. */
const DOCUMENT_ID = /\b(?!H20\d\d\b)H[0-9A-Z](?:01[A-ZÅÄÖ][A-Za-zÅÄÖåäö]{1,4}\d{1,3}|A\d[A-ZÅÄÖ][A-Za-zÅÄÖåäö]{1,4}\d{1,12}|(?:02|03|09|10|11|12)\d{1,5})\b/g;

const changesCheck = listOf(fields({ on: day, kind: oneOf('corrected', 'withdrawn'), reason: text, publishedOn: optional(day) }));

function changesProblem(id: string, value: unknown): string | undefined {
  if (readId(id) === undefined) return `${id} is no article id`;
  const problem = changesCheck(value, id);
  if (problem !== undefined) return problem;
  const changes = value as ArticleChange[];
  if (changes.length === 0) return `${id} has no changes`;
  return changes.some(({ on }, index) => index > 0 && on < changes[index - 1].on) ? `${id} does not have its oldest change first` : undefined;
}

/** Reads the file of corrections and withdrawals; throws when an entry does not fit. */
export function parseChanges(json: string): ArticleChanges {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error(`${CHANGES_FILE} is not JSON`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${CHANGES_FILE} is not an object`);
  for (const [id, changes] of Object.entries(value)) {
    const problem = changesProblem(id, changes);
    if (problem !== undefined) throw new Error(`${CHANGES_FILE}: ${problem}`);
  }
  return value as ArticleChanges;
}

/** The text of the article alone: no front matter, notes on sources, reading guide or list of files. */
function readableBody(english: string, markdown: string, file: string): string {
  const body = (whole: string): string => whole.replace(/^---\n[\s\S]*?\n---\n/, '');
  // The only comments are the aggregator's lines that name a source; the newsroom's check refuses any other.
  const lines = cutOwnSections(body(english), body(markdown), file).split('\n').filter((line) => !line.startsWith('<!--'));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function textOf(page: PageRecord, language: Language, date: string, { english, swedish }: ArticleSource): FeedText {
  const base: FeedText = { title: page.headline, summary: page.description, pageUrl: `${FEED_SITE}/news/${page.file}`, body: null };
  if (english === undefined || !isNewsroomDate(date)) return base;
  if (language === 'en') return { ...base, body: readableBody(english, english, page.file) };
  if (swedish === undefined) return base;
  const { title, description } = readTranslation(swedish, page.file);
  return { ...base, title, summary: description, body: readableBody(english, swedish, page.file) };
}

const documentUrl = (id: string): string => encodeURI(`https://data.riksdagen.se/dokument/${id}.html`);

function documentsOf({ english = '', swedish = '', pages = '', evidence }: ArticleSource): FeedArticle['documents'] {
  const used = (evidence?.documents ?? []).map(({ id, title, url }) => ({ id, title, url: url ?? documentUrl(id) }));
  const known = new Set(used.map(({ id }) => id));
  const named = new Set([english, swedish, pages].flatMap((source) => source.match(DOCUMENT_ID) ?? []).filter((id) => !known.has(id)));
  return [...used, ...[...named].sort().map((id) => ({ id, title: null, url: documentUrl(id) }))];
}

/** The day in the id, or else the Swedish day its page was published. */
function publicationDay(id: string, date: string | undefined, pages: readonly PageRecord[], changes: readonly ArticleChange[]): string {
  if (date !== undefined) return date;
  const recorded = changes.find(({ publishedOn }) => publishedOn !== undefined)?.publishedOn;
  if (recorded !== undefined) return recorded;
  if (pages.length === 0) throw new Error(`${CHANGES_FILE}: ${id} has no day and no page, so an entry must hold publishedOn`);
  const time = Date.parse(pages[0].datePublished);
  if (Number.isNaN(time)) throw new Error(`${pages[0].file} has no publication date`);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' }).format(time);
}

/** Gives the article the version that follows from everything else in it. */
function withVersion(article: Omit<FeedArticle, 'version'>): FeedArticle {
  const { schemaVersion, id, ...rest } = article;
  return { schemaVersion, id, version: createHash('sha256').update(JSON.stringify(article)).digest('hex').slice(0, 16), ...rest };
}

function evidenceOf(evidence: ArticleEvidence | undefined): FeedEvidence {
  if (evidence === undefined) return { status: 'not-available' };
  return { status: 'available', reviewed: false, note: EVIDENCE_NOTE, specialists: evidence.specialists, corrections: evidence.corrections ?? [] };
}

/** One article's file. A withdrawn article keeps its file, without its text and evidence. */
export function feedArticle(id: string, pages: readonly PageRecord[], source: ArticleSource, changes: readonly ArticleChange[]): FeedArticle {
  const parts = readId(id);
  if (parts === undefined) throw new Error(`${id} is no article id`);
  const publishedOn = publicationDay(id, parts.date, pages, changes);
  const withdrawn = changes.at(-1)?.kind === 'withdrawn';
  const shown = withdrawn ? {} : source;
  const textIn = (language: Language): FeedText | null => {
    const page = pages.find((item) => readPage(item).language === language);
    return withdrawn || page === undefined ? null : textOf(page, language, publishedOn, source);
  };
  return withVersion({
    schemaVersion: 1,
    id,
    status: withdrawn ? 'withdrawn' : 'published',
    type: parts.type,
    publishedOn,
    changedOn: changes.at(-1)?.on ?? publishedOn,
    covers: shown.evidence?.covers ?? null,
    aiGenerated: true,
    languages: { en: textIn('en'), sv: textIn('sv') },
    documents: documentsOf(shown),
    evidence: evidenceOf(shown.evidence),
    changes,
  });
}

/** The index of all articles. */
export function feedIndex(articles: readonly FeedArticle[]): FeedIndex {
  const entries = articles.map(({ id, version, status, type, publishedOn, changedOn, languages: { en, sv }, evidence, changes }): IndexEntry => ({
    id,
    version,
    status,
    type,
    publishedOn,
    changedOn,
    title: { en: en?.title ?? null, sv: sv?.title ?? null },
    hasBody: { en: typeof en?.body === 'string', sv: typeof sv?.body === 'string' },
    hasEvidence: evidence.status === 'available',
    changes: changes.length,
    url: `${FEED_SITE}/${FEED_PATH}/articles/${id}.json`,
  }));
  entries.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.id.localeCompare(b.id));
  return { schemaVersion: 1, publisher: 'Riksdagsmonitor', site: FEED_SITE, aiGenerated: true, articles: entries };
}
