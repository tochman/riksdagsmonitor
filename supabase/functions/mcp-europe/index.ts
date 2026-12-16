/**
 * @module supabase/functions/mcp-europe
 * @description Deno entry point for `POST /functions/v1/mcp-europe`: the MCP
 * server for the European Parliament's open data, for callers holding the
 * `EP_MCP_TOKEN` bearer token. Glue only: reads the secret and calls
 * `handleEuropeMcp`. It reads no table and no file of the project.
 */

import { createEuropeClient } from '../_shared/europe-mcp/client.ts';
import { handleEuropeMcp } from '../_shared/europe-mcp/server.ts';
import { createConsoleLogger, requireEnv } from '../_shared/http.ts';

const token = requireEnv((name) => Deno.env.get(name), 'EP_MCP_TOKEN');
const client = createEuropeClient({ fetchFn: (url, init) => fetch(url, init) });
const logger = createConsoleLogger('mcp-europe');

Deno.serve((request: Request): Promise<Response> => handleEuropeMcp(request, { token, client, logger }));
