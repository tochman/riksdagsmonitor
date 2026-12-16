/**
 * @module tests/newsroom/collect/scb.test
 * @description The figures from Statistics Sweden, read through the project's
 * own MCP server. A small fake of that server answers.
 */

import { describe, expect, it } from 'vitest';

import type { FetchFn } from '../../../scripts/newsroom/collect/guarded-fetch.js';
import { fetchScbFigures, SCB_MCP_URL, SCB_TABLES } from '../../../scripts/newsroom/collect/scb.js';

interface Asked {
  url: string;
  authorization: string | null;
  tableId: string;
  selection: Record<string, string[]>;
}

const reply = (text: unknown, isError = false): Response => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { isError, content: [{ type: 'text', text: JSON.stringify(text) }] } }));
const october = { records: [{ Tid: '2026M09', value: 8.5 }, { Tid: '2026M10', value: 8.2 }] };

function server(answer: (tableId: string) => Response): { fetchFn: FetchFn; asked: Asked[] } {
  const asked: Asked[] = [];
  const fetchFn: FetchFn = (input, init) => {
    const { params } = JSON.parse(String(init?.body)) as { params: { arguments: { tableId: string; selection: Record<string, string[]> } } };
    asked.push({ url: String(input), authorization: new Headers(init?.headers).get('Authorization'), ...params.arguments });
    return Promise.resolve(answer(params.arguments.tableId));
  };
  return { fetchFn, asked };
}

describe('fetchScbFigures', () => {
  it('reads the latest periods of every table from our own server, with the key', async () => {
    const { fetchFn, asked } = server(() => reply(october));
    const figures = await fetchScbFigures(fetchFn, 'key-1');
    expect(asked.map(({ tableId }) => tableId)).toEqual(SCB_TABLES.map(({ tableId }) => tableId));
    expect(asked[0]).toMatchObject({ url: SCB_MCP_URL, authorization: 'Bearer key-1', tableId: 'TAB6387', selection: { Arbetskraftstillh: ['ALÖSP'], Tid: ['TOP(3)'] } });
    expect(figures).toHaveLength(2 * SCB_TABLES.length);
    expect(figures[1]).toEqual({ tableId: 'TAB6387', label: SCB_TABLES[0].label, value: 8.2, unit: 'per cent', period: '2026M10' });
  });

  it('asks nothing and fails without a key', async () => {
    const { fetchFn, asked } = server(() => reply(october));
    await expect(fetchScbFigures(fetchFn, undefined)).rejects.toThrow('scb-no-key');
    await expect(fetchScbFigures(fetchFn, '')).rejects.toThrow('scb-no-key');
    expect(asked).toHaveLength(0);
  });

  it('leaves out a table that cannot be read, and keeps the others', async () => {
    const { fetchFn } = server((tableId) => {
      if (tableId === 'TAB6387') return new Response('down', { status: 503 });
      if (tableId === 'TAB6590') return reply({ error: { type: 'not_found' } }, true);
      return reply(october);
    });
    const figures = await fetchScbFigures(fetchFn, 'key-1');
    expect(new Set(figures.map(({ tableId }) => tableId)).size).toBe(SCB_TABLES.length - 2);
  });

  it('leaves out missing values, and a table whose rows are no longer one per period', async () => {
    const { fetchFn } = server((tableId) => (tableId === 'TAB6387'
      ? reply({ records: [{ Tid: '2026M09', value: null }, { Tid: '2026M10', value: 8.2 }] })
      : reply({ records: Array.from({ length: 6 }, () => ({ Tid: '2026M10', value: 1 })) })));
    expect((await fetchScbFigures(fetchFn, 'key-1')).map(({ value }) => value)).toEqual([8.2]);
  });

  it('fails with the reason when no table gave anything', async () => {
    await expect(fetchScbFigures(server(() => new Response('', { status: 401 })).fetchFn, 'key-1')).rejects.toThrow('scb-status-401');
    await expect(fetchScbFigures(server(() => reply({ records: [] })).fetchFn, 'key-1')).rejects.toThrow('scb-no-data');
  });
});
