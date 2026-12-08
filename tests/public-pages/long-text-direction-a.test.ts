/**
 * @module Tests/PublicPages/LongTextDirectionA
 * @description The privacy and open data pages in Direction A (US-0405 U8,
 * US1.10 AC1.10.1, FR3.6, ADR-005): privacy keeps its long-text layout and
 * text, with the companies as a ruled table; open data is the board
 * `A-OpenData`: the licence and source credit, and a ruled downloads table
 * whose rows stack on a phone (`A-Tables-Phone`), each dated with the build.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { createHash } from 'node:crypto';

import { describe, it, expect } from 'vitest';

import {
  CIA_SOURCE_CREDIT,
  RIKSDAGEN_OPEN_DATA_TERMS_URL,
  listOpenDataFiles,
  renderOpenDataPage,
} from '../../scripts/generate-content-pages/open-data.js';
import { renderPrivacyPage } from '../../scripts/generate-content-pages/privacy.js';
import hooks from './static-pages-hooks.json' with { type: 'json' };
import { fixturePath } from './fixtures.js';

const BUILD_DATE = '2026-12-06';
const FILES = listOpenDataFiles(fixturePath('cia-data'), { hrefBase: '../cia-data/', buildDate: BUILD_DATE });

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The visible text of <main> as recorded in static-pages-hooks.json (Step 1). */
function visibleTextHash(html: string): string {
  const main = parse(html).querySelector('main')!;
  for (const el of main.querySelectorAll('[aria-hidden="true"], script, style, caption, thead')) el.remove();
  return createHash('sha256').update(text(main)).digest('hex');
}

const PRIVACY = { en: parse(renderPrivacyPage('en')), sv: parse(renderPrivacyPage('sv')) };
const OPEN_DATA_HTML = renderOpenDataPage(FILES);
const OPEN_DATA = parse(OPEN_DATA_HTML);

/** The open data table's columns, in order: the i18n key of each header. */
const COLUMNS = ['openData.dataset', 'openData.format', 'openData.size', 'openData.lastUpdated', 'openData.download'];

describe('privacy page (AC1.10.1)', () => {
  it.each(['en', 'sv'] as const)('%s keeps the lead, the contents list and its sections, with the companies as a ruled table', (lang) => {
    const doc = PRIVACY[lang];
    expect(doc.querySelector('.rm-page.rm-page--long-text > .rm-lead')).not.toBeNull();
    expect([...doc.querySelectorAll('nav.rm-toc a')].map((a) => a.getAttribute('href')))
      .toEqual(['#what', '#why', '#how-long', '#who', '#your-choices']);
    const table = doc.querySelector('#who table.rm-table')!;
    expect(table).not.toBeNull();
    expect(text(table.querySelector('caption'))).not.toBe('');
    expect(table.querySelectorAll('thead th[scope="col"]')).toHaveLength(2);
    expect([...table.querySelectorAll('tbody th[scope="row"]')].map(text)).toEqual(['Supabase', 'Stripe', 'Resend']);
    const header = text(table.querySelectorAll('thead th')[1]!);
    for (const cell of table.querySelectorAll('tbody td')) expect(cell.getAttribute('data-label')).toBe(header);
    expect(doc.querySelector('#who ul')).toBeNull();
  });

  it('keeps the privacy text as recorded before the change, apart from the table labels', () => {
    expect(visibleTextHash(renderPrivacyPage('en'))).toBe(hooks.textHashes['privacy.html']);
    expect(visibleTextHash(renderPrivacyPage('sv'))).toBe(hooks.textHashes['privacy_sv.html']);
  });
});

describe('open data page (AC1.10.1, ADR-005, A-OpenData)', () => {
  it('shows the lead, the licence with its link and the CIA credit with its link', () => {
    expect(text(OPEN_DATA.querySelector('h1'))).toBe('Open data');
    expect(OPEN_DATA.querySelector('.rm-lead[data-i18n="openData.lead"]')).not.toBeNull();
    const licence = OPEN_DATA.querySelector('a[data-testid="open-data-licence-link"]')!;
    expect(licence.getAttribute('href')).toBe(RIKSDAGEN_OPEN_DATA_TERMS_URL);
    expect(licence.closest('p')?.querySelector('[data-i18n="openData.licence"]')).not.toBeNull();
    const credit = OPEN_DATA.querySelector('a[data-testid="open-data-source-credit"]')!;
    expect(credit.getAttribute('href')).toBe(CIA_SOURCE_CREDIT.url);
    expect(text(credit)).toContain(CIA_SOURCE_CREDIT.name);
    expect(credit.closest('p')?.querySelector('[data-i18n="openData.credit"]')).not.toBeNull();
    expect([...OPEN_DATA.querySelectorAll('nav.rm-toc a')].map((a) => a.getAttribute('href'))).toEqual(['#source', '#files', '#use']);
  });

  it('has a ruled downloads table: caption, column headers, a row header per file, and the five columns', () => {
    const table = OPEN_DATA.querySelector('#files table.rm-table')!;
    expect(table).not.toBeNull();
    expect(table.classList.contains('rm-open-data-table')).toBe(false);
    expect(table.querySelector('caption[data-i18n="openData.caption"]')).not.toBeNull();
    const headers = [...table.querySelectorAll('thead th')];
    expect(headers.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
    expect(headers.map((th) => th.querySelector('[data-i18n]')?.getAttribute('data-i18n') ?? th.getAttribute('data-i18n'))).toEqual(COLUMNS);
    const rowHeaders = [...table.querySelectorAll('tbody tr > th[scope="row"]')];
    expect(rowHeaders.map((th) => text(th.querySelector('.rm-open-data-name')))).toEqual(FILES.map((f) => f.title));
    expect(table.querySelectorAll('tbody tr')).toHaveLength(FILES.length);
  });

  it('gives every cell a data-label with its column\'s openData text, so the stacked rows read on a phone', () => {
    const table = OPEN_DATA.querySelector('#files table.rm-table')!;
    const headers = [...table.querySelectorAll('thead th')].map((th) => text(th));
    for (const row of table.querySelectorAll('tbody tr')) {
      const cells = [...row.querySelectorAll('td')];
      expect(cells).toHaveLength(COLUMNS.length - 1);
      cells.forEach((cell, i) => {
        expect(cell.getAttribute('data-label')).toBe(headers[i + 1]);
        expect(cell.getAttribute('data-i18n-attr')).toBe(`data-label:${COLUMNS[i + 1]}`);
      });
    }
  });

  it('dates every file with the build date in a <time datetime>', () => {
    const times = [...OPEN_DATA.querySelectorAll('#files tbody td time')];
    expect(times).toHaveLength(FILES.length);
    for (const time of times) {
      expect(time.getAttribute('datetime')).toBe(BUILD_DATE);
      expect(text(time)).toBe(BUILD_DATE);
    }
  });

  it('names the file in each download link\'s accessible name, with a data-testid', () => {
    const links = [...OPEN_DATA.querySelectorAll('#files tbody a[download]')];
    expect(links).toHaveLength(FILES.length);
    links.forEach((link, i) => {
      expect(link.getAttribute('data-testid')).toBe('open-data-download');
      expect(link.getAttribute('href')).toBe(FILES[i]!.href);
      expect(text(link)).toContain(FILES[i]!.title);
    });
  });
});

describe('privacy and open data styles in the page (FR1.2)', () => {
  it('has no inline style attribute and no <style> element on either page', () => {
    for (const doc of [PRIVACY.en, PRIVACY.sv, OPEN_DATA]) {
      expect(doc.querySelectorAll('[style]')).toHaveLength(0);
      expect(doc.querySelectorAll('style')).toHaveLength(0);
    }
  });
});
