/**
 * @module scripts/newsroom/tools/record-search-fixtures
 * @description Records the `search_dokument` reply once per doktyp for a fixed
 * past window, trimmed to 10 rows each, into
 * `tests/fixtures/newsroom/search-dokument-<doktyp>.json` (US-0207, U2:
 * NFR3.6, NFR7.4). The maintainer runs it by hand with
 * `npx tsx scripts/newsroom/tools/record-search-fixtures.ts`; it reads public
 * data only and is never run in CI. It sends the same arguments as collect's
 * real client (`collect/clients.ts`), so the contract test
 * `tests/newsroom/collect/search.contract.test.ts` checks the fields the
 * collector reads in the reply the server gives today.
 */

import fs from 'node:fs';
import path from 'node:path';

import { MCPClient } from '../../mcp-client/index.js';
import { MCP_URL, searchArguments } from '../collect/clients.js';
import { SEARCH_LIMIT } from '../collect/documents.js';

/** A fixed past window, so a re-recording is comparable. */
const FROM_DATE = '2026-12-01';
const TO_DATE = '2026-12-11';
const DOKTYPS = ['prop', 'mot', 'bet', 'ip'] as const;
const KEEP_ROWS = 10;
const OUT_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'newsroom');

async function recordOne(client: MCPClient, doktyp: string): Promise<void> {
  const query = searchArguments({ doktyp, from_date: FROM_DATE, to_date: TO_DATE, limit: SEARCH_LIMIT }, 1);
  const reply = await client.request('search_dokument', query);
  const rows = Array.isArray(reply.dokument) ? reply.dokument : [];
  const fixture = {
    recordedAt: new Date().toISOString(),
    tool: 'search_dokument',
    query,
    traffar: reply.traffar,
    rows: rows.slice(0, KEEP_ROWS),
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, `search-dokument-${doktyp}.json`), `${JSON.stringify(fixture, null, 2)}\n`);
  console.log(`${doktyp}: ${String(reply.traffar)} hits, kept ${fixture.rows.length}`);
}

async function main(): Promise<void> {
  const client = new MCPClient({ baseURL: MCP_URL });
  for (const doktyp of DOKTYPS) await recordOne(client, doktyp);
}

main().catch((error: unknown) => {
  console.error(`record-search-fixtures failed: ${error instanceof Error ? error.message : 'unknown error'}`);
  process.exit(1);
});
