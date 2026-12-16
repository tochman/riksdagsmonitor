/**
 * @module supabase/functions/_shared/mcp-http
 * @description The web front that the project's MCP servers share: one POST
 * carries one MCP message over Streamable HTTP, for callers with the key. Each
 * call gets a fresh server and no session, because a function instance can
 * stop at any time. The data behind these servers is public, and the key only
 * keeps strangers from using up the project's calls.
 */

import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { errorMessage, jsonResult, toResponse, type Logger } from './http.ts';
import { timingSafeEqual } from './ops/signals.ts';

/** The longest request body taken, in characters. */
export const MAX_BODY_CHARS = 100_000;

/** What the front needs of an MCP server: both of the SDK's server classes fit. */
export interface ConnectableServer {
  connect(transport: WebStandardStreamableHTTPServerTransport): Promise<void>;
  close(): Promise<void>;
}

export interface McpHttpDeps {
  /** The key callers send as `Authorization: Bearer <key>`. */
  token: string;
  createServer: () => ConnectableServer;
  logger: Logger;
  /** The name of the log line when a call fails unexpectedly. */
  failureEvent: string;
}

function refuse(status: number, code: number, message: string, headers: Array<[string, string]> = []): Response {
  return toResponse(jsonResult(status, { jsonrpc: '2.0', error: { code, message }, id: null }, headers));
}

function hasToken(authorization: string | null, token: string): boolean {
  if (token === '' || !authorization?.startsWith('Bearer ')) return false;
  return timingSafeEqual(authorization.slice('Bearer '.length), token);
}

/** Answers one MCP message. */
export async function handleMcp(request: Request, { token, createServer, logger, failureEvent }: McpHttpDeps): Promise<Response> {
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
    const server = createServer();
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request, { parsedBody });
    } finally {
      await server.close();
    }
  } catch (error) {
    logger.error(failureEvent, { reason: errorMessage(error) });
    return refuse(500, -32603, 'Internal server error');
  }
}
