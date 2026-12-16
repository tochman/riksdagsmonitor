/**
 * @module supabase/functions/_shared/scb-mcp/handler
 * @description `POST /functions/v1/mcp-scb`: the MCP server for Statistics
 * Sweden's open data, over Streamable HTTP. The server in this folder is
 * copied from https://github.com/isakskogstad/SCB-MCP; this file takes the
 * place of its Node web server. Each call gets a fresh server and no session,
 * because a function instance can stop at any time. The statistics are
 * public, and the key only keeps strangers from using up the project's calls.
 */

import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { errorMessage, jsonResult, toResponse, type Logger } from '../http.ts';
import { timingSafeEqual } from '../ops/signals.ts';
import { loadConfig } from './config.ts';
import type { ScbClient } from './scb/client.ts';
import { createServer } from './server.ts';

/** The longest request body taken, in characters. */
export const MAX_BODY_CHARS = 100_000;

export interface ScbMcpDeps {
  /** The key callers send as `Authorization: Bearer <key>`. */
  token: string;
  /** Shared between calls, so that its cache and its limit of calls to SCB are too. */
  client: ScbClient;
  logger: Logger;
}

function refuse(status: number, code: number, message: string, headers: Array<[string, string]> = []): Response {
  return toResponse(jsonResult(status, { jsonrpc: '2.0', error: { code, message }, id: null }, headers));
}

function hasToken(authorization: string | null, token: string): boolean {
  if (token === '' || !authorization?.startsWith('Bearer ')) return false;
  return timingSafeEqual(authorization.slice('Bearer '.length), token);
}

/** Answers one MCP message. */
export async function handleScbMcp(request: Request, { token, client, logger }: ScbMcpDeps): Promise<Response> {
  if (!hasToken(request.headers.get('Authorization'), token)) return refuse(401, -32001, 'Unauthorized', [['WWW-Authenticate', 'Bearer']]);
  if (request.method !== 'POST') return refuse(405, -32000, 'Method not allowed. Use POST.', [['Allow', 'POST']]);
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return refuse(413, -32600, 'Request body too large');
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(text);
    } catch {
      return refuse(400, -32700, 'Parse error: the body must be JSON');
    }
    const server = createServer({ config: loadConfig({}), client });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request, { parsedBody });
    } finally {
      await server.close();
    }
  } catch (error) {
    logger.error('mcp_scb_failed', { reason: errorMessage(error) });
    return refuse(500, -32603, 'Internal server error');
  }
}
