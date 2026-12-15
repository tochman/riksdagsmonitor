/**
 * @module tests/newsroom/collect/projection.test
 * @description Public fields only (US-0207, U2: BR2.3, NFR5.3, NFR5.4): a
 * source row with extra fields is reduced to the BundleDocument fields, and a
 * row with a bad `dokId` is dropped and noted.
 */

import { describe, expect, it } from 'vitest';

import { isBundleDocument } from '../../../scripts/newsroom/bundle/guards.js';
import { FULL_TEXT_MAX_CHARS } from '../../../scripts/newsroom/collect/fill.js';
import {
  BUNDLE_DOCUMENT_FIELDS,
  hasFullText,
  projectRows,
  readPublished,
  toBundleDocument,
  toDocumentRef,
} from '../../../scripts/newsroom/collect/projection.js';

const SCORE = { significance: 2, parts: ['committee motion +2'] };

function makeRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dok_id: 'HD02123',
    titel: 'med anledning av prop. 2026/27:1 Budgetpropositionen',
    datum: '2026-10-05 00:00:00',
    organ: 'FiU',
    doktyp: 'mot',
    subtyp: 'Kommittémotion',
    undertitel: 'av Magdalena Andersson m.fl. (S)',
    summary: '<p>Motionen <b>avslår</b> regeringens förslag.</p>',
    ...overrides,
  };
}

describe('toBundleDocument', () => {
  it('reduces a row with extra fields to the BundleDocument fields', () => {
    const row = makeRow({ intressent_id: '0123', email: 'someone@example.org', rawHtml: '<html/>', _provenance: { endpoint: 'x' } });
    const doc = toBundleDocument(row, { fulltext: '<div>Text</div>', reader: 'secret' }, SCORE);
    expect(doc).toBeDefined();
    expect(Object.keys(doc ?? {}).every((key) => (BUNDLE_DOCUMENT_FIELDS as readonly string[]).includes(key))).toBe(true);
    expect(JSON.stringify(doc)).not.toMatch(/someone@example|0123|secret|endpoint/);
    expect(isBundleDocument(doc)).toBe(true);
  });

  it('builds plain fields from the row and the details', () => {
    const doc = toBundleDocument(makeRow(), { fulltext: `<div>${'y'.repeat(9_000)}</div>` }, SCORE);
    expect(doc).toMatchObject({
      dokId: 'HD02123',
      title: 'med anledning av prop. 2026/27:1 Budgetpropositionen',
      published: '2026-10-05',
      organ: 'FiU',
      authors: ['Magdalena Andersson m.fl. (S)'],
      significance: 2,
      significanceParts: ['committee motion +2'],
      summary: 'Motionen avslår regeringens förslag.',
      sourceUrl: 'https://data.riksdagen.se/dokument/HD02123.html',
    });
    expect(doc?.fullTextExcerpt).toHaveLength(FULL_TEXT_MAX_CHARS);
  });

  it('keeps a document with metadata only when its details failed', () => {
    const doc = toBundleDocument(makeRow(), undefined, SCORE);
    expect(doc?.fullTextExcerpt).toBeUndefined();
    expect(doc?.summary).toBe('Motionen avslår regeringens förslag.');
  });

  it('reads the live get_dokument text object and the row sammanfattning', () => {
    const row = makeRow({ summary: undefined, sammanfattning: 'Motion till riksdagen 2026/27:2990' });
    const doc = toBundleDocument(row, { dok_id: 'HD02123', text: { text: `Förslag ${'z'.repeat(300)}`, total_chars: 308, offset: 0 } }, SCORE);
    expect(doc?.summary).toBe('Motion till riksdagen 2026/27:2990');
    expect(doc?.fullTextExcerpt?.startsWith('Förslag')).toBe(true);
    expect(hasFullText({ text: { text: 'Riksrevisionens rapport\n\nDokumentet är inte publicerat', total_chars: 60 } })).toBe(false);
    expect(hasFullText({ text: { text: `Utskottets förslag ${'a'.repeat(300)}` } })).toBe(true);
  });

  it('takes over the steps with their own dates, and says which are only planned', () => {
    const aktiviteter = [
      { namn: 'Inlämnad', datum: '2026-12-11', status: 'inträffat' },
      { namn: '<b>Svarsdatum</b>', datum: '2026-12-21 00:00:00', status: 'planerat', intern: 'x' },
      { namn: 'Sista svarsdatum', datum: '2027-01-12', status: 'planerat' },
    ];
    const doc = toBundleDocument(makeRow(), { aktiviteter }, SCORE);
    expect(doc?.dates).toEqual(['Inlämnad 2026-12-11', 'Svarsdatum 2026-12-21 (planned)', 'Sista svarsdatum 2027-01-12 (planned)']);
    expect(isBundleDocument(doc)).toBe(true);
  });

  it('leaves out a step without a name or a date, and the field when no step is left', () => {
    const aktiviteter = [{ namn: 'Svarsdatum', datum: 'senare' }, { datum: '2026-12-21' }, null, 'text'];
    expect(toBundleDocument(makeRow(), { aktiviteter }, SCORE)).not.toHaveProperty('dates');
    expect(toBundleDocument(makeRow(), { aktiviteter: 'okänt' }, SCORE)).not.toHaveProperty('dates');
    expect(toBundleDocument(makeRow(), undefined, SCORE)).not.toHaveProperty('dates');
  });

  it('keeps the last steps when there are very many', () => {
    const aktiviteter = Array.from({ length: 50 }, (_value, index) => ({ namn: `Steg ${index}`, datum: '2026-12-11', status: 'inträffat' }));
    const dates = toBundleDocument(makeRow(), { aktiviteter }, SCORE)?.dates;
    expect(dates).toHaveLength(8);
    expect(dates?.at(-1)).toBe('Steg 49 2026-12-11');
  });

  it('returns nothing for a bad dokId or a row with no date', () => {
    expect(toBundleDocument(makeRow({ dok_id: '../../etc/passwd' }), undefined, SCORE)).toBeUndefined();
    expect(toBundleDocument(makeRow({ datum: undefined }), undefined, SCORE)).toBeUndefined();
  });
});

describe('projectRows', () => {
  it('drops a row with a bad dokId and notes it, keeping the rest', () => {
    const { rows, notes } = projectRows([makeRow(), makeRow({ dok_id: 'bad id;' }), makeRow({ dok_id: undefined, id: 'HD02124' })], 'motions');
    expect(rows.map((row) => row.dokId)).toEqual(['HD02123', 'HD02124']);
    expect(notes).toEqual(['bad-dokid:motions']);
  });

  it('merges duplicate rows by dokId', () => {
    expect(projectRows([makeRow(), makeRow()], 'motions').rows).toHaveLength(1);
  });

  it('drops and notes a row with no published date', () => {
    expect(projectRows([makeRow({ datum: 'unknown' })], 'motions')).toEqual({ rows: [], notes: ['no-date:motions'] });
  });
});

describe('toDocumentRef and readPublished', () => {
  it('builds a left-out reference from the row', () => {
    expect(toDocumentRef(makeRow())).toEqual({
      dokId: 'HD02123',
      title: 'med anledning av prop. 2026/27:1 Budgetpropositionen',
      sourceUrl: 'https://data.riksdagen.se/dokument/HD02123.html',
    });
  });

  it('reads the date from datum or publicerad', () => {
    expect(readPublished({ datum: '2026-10-05' })).toBe('2026-10-05');
    expect(readPublished({ publicerad: '2026-10-04 12:00:00' })).toBe('2026-10-04');
    expect(readPublished({ datum: 'igår' })).toBeUndefined();
  });
});
