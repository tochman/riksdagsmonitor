/**
 * @module tests/newsroom/collect/search.contract.test
 * @description Pins the shape of the live `search_dokument` reply (US-0207,
 * U2: NFR3.6, NFR7.4). The fixtures were recorded once by
 * `scripts/newsroom/tools/record-search-fixtures.ts` against the live server;
 * this test checks they hold the fields the collector reads, for each
 * doktyp, and that collect's real client sends the arguments recorded.
 */

import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DOKTYP_BY_TYPE, DOCUMENT_TYPES } from '../../../scripts/newsroom/bundle/types.js';
import { searchArguments } from '../../../scripts/newsroom/collect/clients.js';
import { projectRows } from '../../../scripts/newsroom/collect/projection.js';

interface SearchFixture {
  query: Record<string, unknown>;
  traffar: number;
  rows: Record<string, unknown>[];
}

function readFixture(doktyp: string): SearchFixture {
  const file = path.join(process.cwd(), 'tests/fixtures/newsroom', `search-dokument-${doktyp}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8')) as SearchFixture;
}

/** Fields every row must hold, and the extra ones the score reads per type. */
const COMMON_FIELDS = ['dok_id', 'titel', 'datum', 'doktyp', 'rm', 'beteckning', 'organ'];
const EXTRA_FIELDS: Readonly<Record<string, readonly string[]>> = {
  prop: ['sammanfattning'],
  mot: ['subtyp', 'undertitel', 'sammanfattning'],
  bet: [],
  ip: ['undertitel', 'sammanfattning'],
};

describe.each(DOCUMENT_TYPES.map((type) => [type, DOKTYP_BY_TYPE[type]] as const))('search_dokument fixture for %s (%s)', (_type, doktyp) => {
  const fixture = readFixture(doktyp);

  it('holds recorded rows of its doktyp', () => {
    expect(fixture.rows.length).toBeGreaterThan(0);
    expect(fixture.rows.length).toBeLessThanOrEqual(10);
    expect(fixture.traffar).toBeGreaterThanOrEqual(fixture.rows.length);
    for (const row of fixture.rows) expect(row.doktyp).toBe(doktyp);
  });

  it('holds the fields the collector reads', () => {
    for (const row of fixture.rows) {
      for (const field of [...COMMON_FIELDS, ...EXTRA_FIELDS[doktyp]]) expect(typeof row[field], `${doktyp}.${field}`).toBe('string');
    }
  });

  it('was recorded with the arguments collect sends: doktyp list, from, tom and a page', () => {
    const { from, tom } = fixture.query as { from: string; tom: string };
    expect(fixture.query).toEqual(searchArguments({ doktyp, from_date: from, to_date: tom, limit: 500 }, 1));
  });

  it('honours the date filter and projects with no dropped rows', () => {
    const { from, tom } = fixture.query as { from: string; tom: string };
    const { rows, notes } = projectRows(fixture.rows, doktyp);
    expect(notes).toEqual([]);
    expect(rows).toHaveLength(fixture.rows.length);
    for (const row of rows) expect(row.published >= from && row.published <= tom).toBe(true);
  });
});
