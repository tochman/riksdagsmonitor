/**
 * @module scripts/newsroom/collect/projection
 * @description Builds bundle documents from public Riksdag rows (BR2.3,
 * NFR5.3, NFR5.4). Only a fixed list of fields is copied, the source object
 * is never spread, fetched text is stripped of markup, and a `dokId` must
 * match `^[A-Za-z0-9_-]+$` before it is used anywhere; a row with a bad one
 * is dropped and noted.
 */

import { isDokId } from '../bundle/guards.js';
import type { BundleDocument, DocumentRef } from '../bundle/types.js';
import { cutText, stripMarkup } from './digest.js';
import { cutFullText } from './fill.js';
import type { Score } from './significance.js';

/** A row as the MCP client returns it. */
export type SourceRow = Readonly<Record<string, unknown>>;

/** The only fields a bundle document may hold. */
export const BUNDLE_DOCUMENT_FIELDS = [
  'dokId',
  'title',
  'published',
  'organ',
  'authors',
  'dates',
  'significance',
  'significanceParts',
  'summary',
  'fullTextExcerpt',
  'sourceUrl',
] as const;

/** A summary is cut to this many characters. */
export const SUMMARY_MAX_CHARS = 1_500;

const TITLE_MAX_CHARS = 300;
const FULL_TEXT_KEYS = ['fulltext', 'text', 'html', 'content', 'dokument_text'];
const SUMMARY_KEYS = ['summary', 'notis', 'sammanfattning'];

function text(row: SourceRow | undefined, keys: readonly string[]): string | undefined {
  if (row === undefined) return undefined;
  const key = keys.find((name) => typeof row[name] === 'string' && (row[name] as string).trim() !== '');
  return key === undefined ? undefined : (row[key] as string);
}

/** The row's `dokId` when it is safe to use, else undefined. */
export function readDokId(row: SourceRow): string | undefined {
  const value = row.dok_id ?? row.id;
  return isDokId(value) ? value : undefined;
}

/** The row's published date as YYYY-MM-DD, else undefined. */
export function readPublished(row: SourceRow): string | undefined {
  const value = text(row, ['datum', 'publicerad']);
  const date = value?.slice(0, 10);
  return date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : undefined;
}

function sourceUrlOf(dokId: string): string {
  return `https://data.riksdagen.se/dokument/${dokId}.html`;
}

function titleOf(row: SourceRow): string {
  return cutText(stripMarkup(text(row, ['titel', 'rubrik']) ?? ''), TITLE_MAX_CHARS);
}

function authorsOf(row: SourceRow): string[] | undefined {
  const line = text(row, ['undertitel']);
  if (line === undefined) return undefined;
  const author = cutText(stripMarkup(line).replace(/^av\s+/i, ''), TITLE_MAX_CHARS);
  return author === '' ? undefined : [author];
}

/** Most steps kept; the last ones say what comes next. */
const MAX_DATES = 8;
const STEP_MAX_CHARS = 60;

/** The steps in the details, each with its own date; a planned one says so. */
function datesOf(details: SourceRow | undefined): string[] {
  const steps: unknown = details?.aktiviteter;
  if (!Array.isArray(steps)) return [];
  return steps.flatMap((step: unknown) => {
    if (typeof step !== 'object' || step === null) return [];
    const row = step as SourceRow;
    const name = cutText(stripMarkup(text(row, ['namn']) ?? ''), STEP_MAX_CHARS);
    const date = readPublished(row);
    return name === '' || date === undefined ? [] : [`${name} ${date}${row.status === 'planerat' ? ' (planned)' : ''}`];
  }).slice(-MAX_DATES);
}

/** A left-out reference to a row, or undefined when its `dokId` is unsafe. */
export function toDocumentRef(row: SourceRow): DocumentRef | undefined {
  const dokId = readDokId(row);
  return dokId === undefined ? undefined : { dokId, title: titleOf(row), sourceUrl: sourceUrlOf(dokId) };
}

/** Fetched text shorter than this, once stripped, is a placeholder, not full text. */
export const FULL_TEXT_MIN_CHARS = 200;

const PLACEHOLDER_TEXT = /dokumentet är inte publicerat/i;

/**
 * The details' full text. The live `get_dokument` returns `text` as an object
 * `{ text, total_chars, offset }`; older replies hold a plain string.
 */
function fullTextOf(details: SourceRow | undefined): string | undefined {
  if (details === undefined) return undefined;
  const nested = details.text;
  if (typeof nested === 'object' && nested !== null && !Array.isArray(nested)) {
    const inner = (nested as Record<string, unknown>).text;
    if (typeof inner === 'string' && inner.trim() !== '') return inner;
  }
  return text(details, FULL_TEXT_KEYS);
}

/** True when the details hold real full text, not a short placeholder. */
export function hasFullText(details: SourceRow | undefined): boolean {
  const body = fullTextOf(details);
  if (body === undefined) return false;
  const plain = stripMarkup(body);
  return plain.length >= FULL_TEXT_MIN_CHARS && !PLACEHOLDER_TEXT.test(plain);
}

/**
 * Builds a bundle document from a row, its details (undefined when the
 * details call failed or was not made) and its score. Returns undefined for
 * an unsafe `dokId` or a row with no date.
 */
export function toBundleDocument(row: SourceRow, details: SourceRow | undefined, score: Score): BundleDocument | undefined {
  const dokId = readDokId(row);
  const published = readPublished(row);
  if (dokId === undefined || published === undefined) return undefined;
  const doc: BundleDocument = {
    dokId,
    title: titleOf(row),
    published,
    significance: score.significance,
    significanceParts: [...score.parts],
    summary: cutText(stripMarkup(text(details, SUMMARY_KEYS) ?? text(row, SUMMARY_KEYS) ?? ''), SUMMARY_MAX_CHARS),
    sourceUrl: sourceUrlOf(dokId),
  };
  const organ = text(row, ['organ']);
  if (organ !== undefined) doc.organ = cutText(stripMarkup(organ), TITLE_MAX_CHARS);
  const authors = authorsOf(row);
  if (authors !== undefined) doc.authors = authors;
  const dates = datesOf(details);
  if (dates.length > 0) doc.dates = dates;
  const fullText = fullTextOf(details);
  if (fullText !== undefined && hasFullText(details)) doc.fullTextExcerpt = cutFullText(stripMarkup(fullText));
  return doc;
}

/** A row that passed the checks, with its safe `dokId` and date. */
export interface ProjectedRow {
  dokId: string;
  published: string;
  row: SourceRow;
}

/**
 * Keeps the rows with a safe `dokId` and a date, merged by `dokId`, and
 * returns a note per kind of dropped row (`bad-dokid:<type>`, `no-date:<type>`).
 */
export function projectRows(rows: readonly SourceRow[], label: string): { rows: ProjectedRow[]; notes: string[] } {
  const kept = new Map<string, ProjectedRow>();
  const notes = new Set<string>();
  for (const row of rows) {
    const dokId = readDokId(row);
    const published = readPublished(row);
    if (dokId === undefined) notes.add(`bad-dokid:${label}`);
    else if (published === undefined) notes.add(`no-date:${label}`);
    else if (!kept.has(dokId)) kept.set(dokId, { dokId, published, row });
  }
  return { rows: [...kept.values()], notes: [...notes] };
}
