/**
 * @module scripts/newsroom/collect/mcp-tool
 * @description One call to a tool of the project's own MCP servers, the
 * Supabase functions `mcp-scb` and `mcp-europe`. They keep no session, so a
 * call is a single request. An error names the source and never holds the
 * address, the key or what the server said.
 */

import type { FetchFn } from './guarded-fetch.js';

export type Row = Readonly<Record<string, unknown>>;

/** A server of ours, and the key that is for it alone. */
export interface OwnServer {
  /** The source's short name, which its errors start with. */
  name: string;
  url: string;
  token: string | undefined;
}

export function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The JSON a tool answered with, or undefined for an error or another shape. */
function toolAnswer(reply: unknown): Row | undefined {
  const result = isRow(reply) ? reply.result : undefined;
  if (!isRow(result) || result.isError === true || !Array.isArray(result.content)) return undefined;
  const first: unknown = result.content[0];
  if (!isRow(first) || typeof first.text !== 'string') return undefined;
  const answer: unknown = JSON.parse(first.text);
  return isRow(answer) ? answer : undefined;
}

/**
 * Calls a tool. Gives undefined when the tool could not answer, and throws
 * without a key or when the server refuses the request.
 */
export async function callOwnServer(fetchFn: FetchFn, { name, url, token }: OwnServer, tool: string, args: Row): Promise<Row | undefined> {
  if (token === undefined || token === '') throw new Error(`${name}-no-key`);
  const response = await fetchFn(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${name}-status-${response.status}`);
  }
  return toolAnswer(await response.json());
}
