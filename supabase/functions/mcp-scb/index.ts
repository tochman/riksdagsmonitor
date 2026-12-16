/**
 * @module supabase/functions/mcp-scb
 * @description Deno entry point for `POST /functions/v1/mcp-scb`: the MCP
 * server for Statistics Sweden's open data, for callers holding the
 * `SCB_MCP_TOKEN` bearer token. Glue only: reads the secret and calls
 * `handleScbMcp`. It reads no table and no file of the project.
 */

import { createConsoleLogger, requireEnv } from '../_shared/http.ts';
import { loadConfig } from '../_shared/scb-mcp/config.ts';
import { handleScbMcp } from '../_shared/scb-mcp/handler.ts';
import { getSharedClient } from '../_shared/scb-mcp/server.ts';

const token = requireEnv((name) => Deno.env.get(name), 'SCB_MCP_TOKEN');
const client = getSharedClient(loadConfig({}));
const logger = createConsoleLogger('mcp-scb');

Deno.serve((request: Request): Promise<Response> => handleScbMcp(request, { token, client, logger }));
