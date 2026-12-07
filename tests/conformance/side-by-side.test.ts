/**
 * @file tests/conformance/side-by-side.test.ts
 * @description The side-by-side checklist (US-0405 U9, US2.2 AC2.2.1,
 * FR3.7): each page kind of AC2.1.1 next to its Direction A board, with its
 * remaining differences to agree or reject, rendered as one HTML page
 * outside the site. Also the copy rules for the text groups the overhaul
 * added or changed (`i18n/text-rules.json` `checkedKeys`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { runCli as runInterfaceTextCli } from '../../scripts/interface-text/cli.js';
import { PAGE_KINDS } from '../../scripts/lighthouse-batch/result.js';
import {
  CHECKLIST_PATH,
  loadSideBySide,
  renderChecklist,
  writeChecklist,
  type SideBySideData,
} from '../../scripts/side-by-side-checklist/index.js';

const ROOT = path.resolve(__dirname, '../..');
const data = (): SideBySideData => loadSideBySide(ROOT);

interface CanvasFile {
  readonly boards: Record<string, { readonly title: string }>;
}
const canvas = (d: SideBySideData): CanvasFile => JSON.parse(readFileSync(path.join(ROOT, d.canvas), 'utf8')) as CanvasFile;
const directionABoards = (c: CanvasFile): string[] => Object.entries(c.boards).filter(([, b]) => b.title.startsWith('A · ')).map(([name]) => name);

/** The part of HTMLHint's API the test uses (the package ships no type declarations). */
interface HtmlHintApi {
  verify(html: string, rules: Record<string, unknown>): readonly { readonly rule: { readonly id: string }; readonly message: string }[];
}
const { HTMLHint } = createRequire(import.meta.url)('htmlhint') as { HTMLHint: HtmlHintApi };

const htmlhintRules = JSON.parse(readFileSync(path.join(ROOT, '.htmlhintrc'), 'utf8')) as Record<string, unknown>;

describe('side-by-side checklist (US2.2, AC2.2.1)', () => {
  it('side-by-side.json gives each page kind its boards (or no board, FR3.7), a sample page and its differences with unit and decision', () => {
    const d = data();
    for (const entry of d.pageKinds) {
      expect(entry.samplePage, entry.pageKind).toMatch(/^\/[a-z0-9/_.-]+\.html$/);
      if (entry.boards.length === 0) expect(entry.noBoard, entry.pageKind).toMatch(/FR3\.7/);
      else expect(entry.noBoard, entry.pageKind).toBeUndefined();
      for (const diff of entry.differences) {
        expect(diff.unit, diff.id).toMatch(/^u[1-9]-[a-z-]+$/);
        expect(['agree', 'reject', 'open'], diff.id).toContain(diff.decision);
        expect(diff.text.length, diff.id).toBeGreaterThan(10);
      }
    }
    const ids = d.pageKinds.flatMap((e) => e.differences.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(10);
    expect(d.pageKinds.filter((e) => e.boards.length === 0).map((e) => e.pageKind).sort()).toEqual(['political-intelligence', 'politician-dashboard', 'sitemap']);
  });

  it('every board named exists in canvas.json, and every Direction A board is used at least once', () => {
    const d = data();
    const c = canvas(d);
    const named = new Set(d.pageKinds.flatMap((e) => e.boards));
    for (const board of named) expect(Object.keys(c.boards), board).toContain(board);
    for (const board of directionABoards(c)) expect([...named], board).toContain(board);
    for (const board of named) expect(c.boards[board]?.title, board).toMatch(/^A · /);
  });

  it('has exactly one entry for every page kind of AC2.1.1', () => {
    expect(data().pageKinds.map((e) => e.pageKind)).toEqual([...PAGE_KINDS]);
  });

  it('renderChecklist gives one HTML page: each page kind, its board and live page links, its differences with a decision each, no inline style, valid HTMLHint', () => {
    const d = data();
    const html = renderChecklist(d, { generatedAt: '2026-12-07', liveSite: 'http://localhost:4173', boardHref: (board) => `boards/${board}` });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sections = doc.querySelectorAll('section[data-page-kind]');
    expect(sections).toHaveLength(16);
    const hub = doc.querySelector('section[data-page-kind="dashboard-hub"]');
    expect(hub?.querySelector('a[href="boards/A-Dashboards-Hub.dc.html"]')).not.toBeNull();
    expect(hub?.querySelector('a[href="http://localhost:4173/dashboard/index.html"]')).not.toBeNull();
    const sitemap = doc.querySelector('section[data-page-kind="sitemap"]');
    expect(sitemap?.textContent).toMatch(/No board/);
    const items = doc.querySelectorAll('li[data-difference]');
    expect(items).toHaveLength(d.pageKinds.reduce((n, e) => n + e.differences.length, 0));
    items.forEach((li) => expect(li.querySelector('[data-decision]')?.textContent).toMatch(/^(agree|reject|open)$/));
    expect(html).not.toMatch(/\sstyle=/i);
    expect(HTMLHint.verify(html, htmlhintRules)).toEqual([]);
  });

  it('writes the page to builds/side-by-side/index.html, never into the site', () => {
    const writes: string[] = [];
    const out = writeChecklist(ROOT, { write: (file) => writes.push(file), now: () => new Date('2026-12-07T22:00:00Z') });
    expect(CHECKLIST_PATH).toBe('builds/side-by-side/index.html');
    expect(out).toBe(path.join(ROOT, CHECKLIST_PATH));
    expect(writes).toEqual([out]);
  });

  it('i18n/text-rules.json checks the text groups the overhaul added or changed', () => {
    const rules = JSON.parse(readFileSync(path.join(ROOT, 'i18n/text-rules.json'), 'utf8')) as { checkedKeys: string[] };
    expect(rules.checkedKeys).toEqual(expect.arrayContaining(['openData.*', 'dashboardGate.*', 'dashboardHub.*', 'learn.*', 'home.*', 'news.*']));
  });

  it('the interface-text build checks pass with those groups checked', () => {
    const lines: string[] = [];
    const errors: string[] = [];
    const code = runInterfaceTextCli([], { out: (l) => lines.push(l), err: (l) => errors.push(l) });
    expect(errors).toEqual([]);
    expect(code).toBe(0);
  });
});
