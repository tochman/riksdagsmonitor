/**
 * @file tests/dashboard-framework/load.test.ts
 * @description The dashboard data loader (U5, US4.3, US4.4): CSVs load through
 * the shared `loadCSV` (local path first, then the GitHub fallback), an empty
 * file is no rows, a failure is a result naming the file (never a throw) and
 * is logged, several files load together, and the download path is the path
 * the view loaded.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadPath, loadTables } from '../../src/browser/dashboard-framework/load.js';

type FetchStub = (url: string) => Promise<Response>;

function csvResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'text/csv' } });
}

function stubFetch(handler: FetchStub): ReturnType<typeof vi.fn> {
  const fn = vi.fn((input: RequestInfo | URL) => handler(String(input)));
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('loadTables', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads a CSV and parses it into rows keyed by the header', async () => {
    stubFetch(async () => csvResponse('party,seats\nS,107\nSD,72\n'));
    const result = await loadTables({ seats: { path: '/cia-data/seats.csv' } });
    expect(result).toEqual({
      ok: true,
      tables: { seats: [{ party: 'S', seats: '107' }, { party: 'SD', seats: '72' }] },
    });
  });

  it('gives no rows, not an error, for a file with only a header line', async () => {
    stubFetch(async () => csvResponse('party,seats\n'));
    const result = await loadTables({ seats: { path: '/cia-data/seats.csv' } });
    expect(result).toEqual({ ok: true, tables: { seats: [] } });
  });

  it('returns ok:false naming the file and logs a warning when the fetch fails', async () => {
    stubFetch(async () => csvResponse('nope', 500));
    const warn = vi.fn();
    const result = await loadTables({ seats: { path: '/cia-data/seats.csv' } }, { warn });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.file).toBe('/cia-data/seats.csv');
    expect(result.reason).toMatch(/seats\.csv/);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('/cia-data/seats.csv');
  });

  it('never throws when the network rejects, and names the file that failed among several', async () => {
    stubFetch(async (url) => {
      if (url.includes('roles')) throw new TypeError('network down');
      return csvResponse('a\n1\n');
    });
    const result = await loadTables(
      { ballots: { path: '/cia-data/ballots.csv' }, roles: { path: '/cia-data/roles.csv' } },
      { warn: () => undefined },
    );
    expect(result).toMatchObject({ ok: false, file: '/cia-data/roles.csv' });
  });

  it('loads several CSVs and keys each table by its source', async () => {
    const fetchFn = stubFetch(async (url) =>
      csvResponse(url.includes('roles') ? 'party,role_code\nM,Statsråd\n' : 'ballot_id\nB-1\nB-2\n'));
    const result = await loadTables({
      ballots: { path: '/cia-data/ballots.csv' },
      roles: { path: '/cia-data/roles.csv' },
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      ok: true,
      tables: {
        ballots: [{ ballot_id: 'B-1' }, { ballot_id: 'B-2' }],
        roles: [{ party: 'M', role_code: 'Statsråd' }],
      },
    });
  });

  it('falls back to the CIA repository on GitHub when the local file fails', async () => {
    const fetchFn = stubFetch(async (url) =>
      url.startsWith('https://raw.githubusercontent.com/') ? csvResponse('x\n1\n') : csvResponse('', 404));
    const result = await loadTables(
      { main: { path: '/cia-data/x.csv', repoPath: 'service.data.impl/sample-data/x.csv' } },
      { warn: () => undefined },
    );
    expect(result).toEqual({ ok: true, tables: { main: [{ x: '1' }] } });
    expect(fetchFn.mock.calls.map((call) => String(call[0]))).toEqual([
      '/cia-data/x.csv',
      'https://raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/x.csv',
    ]);
  });
});

describe('downloadPath', () => {
  it('is the path of the first CSV the view loads', () => {
    expect(downloadPath({
      ballots: { path: '/cia-data/ballots.csv' },
      roles: { path: '/cia-data/roles.csv' },
    })).toBe('/cia-data/ballots.csv');
  });

  it('is empty for a view with no sources', () => {
    expect(downloadPath({})).toBe('');
  });
});
