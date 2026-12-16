/**
 * @module tests/supabase/scb-mcp/handler.test
 * @description The SCB statistics server behind a Supabase Edge Function:
 * only a caller with the key gets in, and a tool call is answered as JSON
 * without a session.
 */

import { describe, expect, it, vi } from 'vitest';

import { MAX_BODY_CHARS } from '../../../supabase/functions/_shared/mcp-http.ts';
import { handleScbMcp } from '../../../supabase/functions/_shared/scb-mcp/handler.ts';
import { ScbClient } from '../../../supabase/functions/_shared/scb-mcp/scb/client.ts';
import { mockFetch } from './fixtures.ts';

const ADDRESS = 'https://example.supabase.co/functions/v1/mcp-scb';
const TOKEN = 'a-long-test-token';
const CALL = { jsonrpc: '2.0', id: 1, method: 'tools/list' };

function setup() {
  const { fetch, requests } = mockFetch();
  const logger = { error: vi.fn(), info: vi.fn() };
  const client = new ScbClient({ baseUrl: 'https://scb.example/api/v2', fetch });
  return { requests, logger, send: (request: Request) => handleScbMcp(request, { token: TOKEN, client, logger }) };
}

const post = (body: string, headers: Record<string, string> = {}): Request => new Request(ADDRESS, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
  body,
});

describe('handleScbMcp', () => {
  it('lists the tools, without a session', async () => {
    const response = await setup().send(post(JSON.stringify(CALL)));
    expect(response.status).toBe(200);
    expect(response.headers.get('mcp-session-id')).toBeNull();
    const { result } = await response.json() as { result: { tools: { name: string }[] } };
    expect(result.tools.map((tool) => tool.name)).toContain('scb_get_table_data');
  });

  it('answers a tool call with the data', async () => {
    const { send, requests } = setup();
    const response = await send(post(JSON.stringify({ ...CALL, method: 'tools/call', params: { name: 'scb_search_tables', arguments: { query: 'befolkning' } } })));
    const { result } = await response.json() as { result: { isError?: boolean; content: { text: string }[] } };
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0].text)).toBeTypeOf('object');
    expect(requests.length).toBeGreaterThan(0);
  });

  it.each([['no key', ''], ['a wrong key', 'Bearer a-long-test-tokem'], ['another scheme', `Basic ${TOKEN}`]])('refuses %s before anything is read', async (_name, value) => {
    const { send, requests } = setup();
    const response = await send(post(JSON.stringify(CALL), { Authorization: value }));
    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect(requests).toHaveLength(0);
  });

  it('lets nobody in when the key is empty', async () => {
    const { fetch } = mockFetch();
    const response = await handleScbMcp(post(JSON.stringify(CALL), { Authorization: 'Bearer ' }), { token: '', client: new ScbClient({ baseUrl: 'https://scb.example', fetch }), logger: { error: vi.fn(), info: vi.fn() } });
    expect(response.status).toBe(401);
  });

  it('takes only POST, JSON and bodies of a sensible size', async () => {
    const { send } = setup();
    expect((await send(new Request(ADDRESS, { headers: { Authorization: `Bearer ${TOKEN}` } }))).status).toBe(405);
    expect((await send(post('{'))).status).toBe(400);
    expect((await send(post('x'.repeat(MAX_BODY_CHARS + 1)))).status).toBe(413);
  });

  it('logs an unexpected failure and tells the caller nothing about it', async () => {
    const { logger, send } = setup();
    const request = post(JSON.stringify(CALL));
    vi.spyOn(request, 'text').mockRejectedValue(new Error('inner detail'));
    const response = await send(request);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('inner detail');
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
