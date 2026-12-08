/**
 * @module side-by-side-checklist
 * @description The side-by-side checklist (US-0405 U9, US2.2 AC2.2.1,
 * FR3.7): each page kind of AC2.1.1 next to its Direction A boards, with a
 * link to its sample page and its remaining differences, each to agree or
 * reject. The data is `tests/design-foundation/side-by-side.json`; the page
 * is written to `builds/side-by-side/index.html`, outside the site, and is
 * never committed (the project keeps no new Markdown files).
 *
 * Options: `--site <origin>` (where the sample pages are opened; default
 * the file's `liveSite`, the local `vite preview`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PAGE_KINDS, type PageKind } from '../lighthouse-batch/result.js';

export const SIDE_BY_SIDE_PATH = 'tests/design-foundation/side-by-side.json';
export const CHECKLIST_PATH = 'builds/side-by-side/index.html';

export type Decision = 'agree' | 'reject' | 'open';

/** One remaining difference from the board. */
export interface Difference {
  readonly id: string;
  readonly text: string;
  /** The unit that left it, for example `u3-homepage`. */
  readonly unit: string;
  readonly decision: Decision;
}

/** One page kind with its boards (none for FR3.7 pages), a sample page and its differences. */
export interface PageKindEntry {
  readonly pageKind: PageKind;
  readonly boards: readonly string[];
  readonly noBoard?: string;
  readonly samplePage: string;
  readonly differences: readonly Difference[];
}

export interface SideBySideData {
  readonly description: string;
  /** The Direction A canvas, relative to the project root. */
  readonly canvas: string;
  /** Folders that hold the board files, searched in order. */
  readonly boardFolders: readonly string[];
  readonly liveSite: string;
  readonly pageKinds: readonly PageKindEntry[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

function isDifference(v: unknown): v is Difference {
  return isRecord(v) && isString(v.id) && isString(v.text) && isString(v.unit) && (v.decision === 'agree' || v.decision === 'reject' || v.decision === 'open');
}

function isEntry(v: unknown): v is PageKindEntry {
  return (
    isRecord(v) &&
    (PAGE_KINDS as readonly unknown[]).includes(v.pageKind) &&
    isStringList(v.boards) &&
    (v.noBoard === undefined || isString(v.noBoard)) &&
    isString(v.samplePage) &&
    Array.isArray(v.differences) &&
    v.differences.every(isDifference)
  );
}

/** Type guard for the side-by-side data file. */
export function isSideBySideData(v: unknown): v is SideBySideData {
  return (
    isRecord(v) &&
    isString(v.description) &&
    isString(v.canvas) &&
    isStringList(v.boardFolders) &&
    isString(v.liveSite) &&
    Array.isArray(v.pageKinds) &&
    v.pageKinds.every(isEntry)
  );
}

/**
 * The sample page per page kind from (possibly partial) side-by-side data,
 * the one list of sample pages the Cypress conformance spec and the
 * Lighthouse sample share. Entries without a kind or a sample are ignored.
 */
export function samplePagesOf(value: unknown): Partial<Record<PageKind, string>> {
  const entries = isRecord(value) && Array.isArray(value.pageKinds) ? value.pageKinds : [];
  const pages: Partial<Record<PageKind, string>> = {};
  for (const entry of entries) {
    if (!isRecord(entry) || !isString(entry.samplePage)) continue;
    const kind = PAGE_KINDS.find((k) => k === entry.pageKind);
    if (kind) pages[kind] = entry.samplePage;
  }
  return pages;
}

/** Read and check `side-by-side.json`; a malformed file throws, naming it. */
export function loadSideBySide(root: string): SideBySideData {
  const file = path.join(root, SIDE_BY_SIDE_PATH);
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isSideBySideData(parsed)) throw new Error(`${file} does not match the side-by-side schema`);
  return parsed;
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export interface RenderOptions {
  readonly generatedAt: string;
  readonly liveSite: string;
  /** The link to a board file, or null when the file is not found. */
  readonly boardHref: (board: string) => string | null;
}

function renderBoards(entry: PageKindEntry, options: RenderOptions): string {
  if (entry.boards.length === 0) return `<p>${escapeHtml(entry.noBoard ?? 'No board.')}</p>`;
  const items = entry.boards.map((board) => {
    const href = options.boardHref(board);
    return href ? `<li><a href="${escapeHtml(href)}">${escapeHtml(board)}</a></li>` : `<li>${escapeHtml(board)} (board file not found)</li>`;
  });
  return `<p>Boards:</p>\n<ul>\n${items.join('\n')}\n</ul>`;
}

function renderDifferences(entry: PageKindEntry): string {
  if (entry.differences.length === 0) return '<p>No remaining differences recorded.</p>';
  const items = entry.differences.map(
    (d) =>
      `<li data-difference="${escapeHtml(d.id)}">${escapeHtml(d.text)} <small>(${escapeHtml(d.unit)})</small> ` +
      `Decision: <strong data-decision>${d.decision}</strong></li>`,
  );
  return `<ol>\n${items.join('\n')}\n</ol>`;
}

function renderEntry(entry: PageKindEntry, options: RenderOptions): string {
  const live = `${options.liveSite.replace(/\/$/, '')}${entry.samplePage}`;
  return [
    `<section data-page-kind="${entry.pageKind}" aria-labelledby="kind-${entry.pageKind}">`,
    `<h2 id="kind-${entry.pageKind}">${escapeHtml(entry.pageKind)}</h2>`,
    `<p>Sample page: <a href="${escapeHtml(live)}">${escapeHtml(entry.samplePage)}</a></p>`,
    renderBoards(entry, options),
    `<h3>Remaining differences (${entry.differences.length})</h3>`,
    renderDifferences(entry),
    '</section>',
  ].join('\n');
}

/** Render the checklist as one HTML page. */
export function renderChecklist(data: SideBySideData, options: RenderOptions): string {
  const open = data.pageKinds.reduce((n, e) => n + e.differences.filter((d) => d.decision === 'open').length, 0);
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Side-by-side checklist: Direction A</title>',
    '</head>',
    '<body>',
    '<main>',
    '<h1>Side-by-side checklist: Direction A</h1>',
    `<p>Each page kind next to its board, with its remaining differences. Mark each one agree or reject in ${escapeHtml(SIDE_BY_SIDE_PATH)}. Generated ${escapeHtml(options.generatedAt)}; ${open} open.</p>`,
    ...data.pageKinds.map((entry) => renderEntry(entry, options)),
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/** The link from the checklist page to a board file, searching the board folders in order. */
function boardHrefFrom(root: string, data: SideBySideData): (board: string) => string | null {
  const pageDir = path.dirname(path.join(root, CHECKLIST_PATH));
  return (board) => {
    const folder = data.boardFolders.find((f) => existsSync(path.join(root, f, board)));
    return folder ? path.relative(pageDir, path.join(root, folder, board)).split(path.sep).join('/') : null;
  };
}

export interface WriteDeps {
  write(file: string, text: string): void;
  now(): Date;
}

/** Render the checklist and write it to `builds/side-by-side/index.html`; returns the path. */
export function writeChecklist(root: string, deps: WriteDeps, liveSite?: string): string {
  const data = loadSideBySide(root);
  const html = renderChecklist(data, {
    generatedAt: deps.now().toISOString().slice(0, 10),
    liveSite: liveSite ?? data.liveSite,
    boardHref: boardHrefFrom(root, data),
  });
  const out = path.join(root, CHECKLIST_PATH);
  deps.write(out, html);
  return out;
}

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Build the checklist page; returns the exit code. */
export function runCli(argv: readonly string[]): number {
  const siteIndex = argv.indexOf('--site');
  const site = siteIndex >= 0 ? argv[siteIndex + 1] : undefined;
  const out = writeChecklist(
    PROJECT_ROOT,
    {
      write: (file, text) => {
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, text);
      },
      now: () => new Date(),
    },
    site,
  );
  console.log(`Wrote ${out}`);
  return 0;
}
