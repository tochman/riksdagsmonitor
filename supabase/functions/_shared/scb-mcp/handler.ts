/**
 * @module supabase/functions/_shared/scb-mcp/handler
 * @description `POST /functions/v1/mcp-scb`: the MCP server for Statistics
 * Sweden's open data. The server in this folder is copied from
 * https://github.com/isakskogstad/SCB-MCP; this file takes the place of its
 * Node web server, and `handleMcp` checks the key and answers.
 */

import type { Logger } from '../http.ts';
import { handleMcp } from '../mcp-http.ts';
import { loadConfig } from './config.ts';
import type { ScbClient } from './scb/client.ts';
import { createServer } from './server.ts';

export interface ScbMcpDeps {
  /** The key callers send as `Authorization: Bearer <key>`. */
  token: string;
  /** Shared between calls, so that its cache and its limit of calls to SCB are too. */
  client: ScbClient;
  logger: Logger;
}

/** Answers one MCP message. */
export function handleScbMcp(request: Request, { token, client, logger }: ScbMcpDeps): Promise<Response> {
  return handleMcp(request, { token, logger, failureEvent: 'mcp_scb_failed', createServer: () => createServer({ config: loadConfig({}), client }) });
}
