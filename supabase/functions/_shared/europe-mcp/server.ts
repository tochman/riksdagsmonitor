/**
 * @module supabase/functions/_shared/europe-mcp/server
 * @description The MCP server for the European Parliament's open data: five
 * tools that read and change nothing. `handleEuropeMcp` answers
 * `POST /functions/v1/mcp-europe`; `handleMcp` checks the key.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { errorMessage, type Logger } from '../http.ts';
import { handleMcp } from '../mcp-http.ts';
import type { EuropeClient } from './client.ts';
import { describeSitting, findAdoptedTexts, findMembers, findQuestions, findVotes, listSittings } from './tools.ts';

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: true } as const;

const date = z.iso.date().describe('A date, YYYY-MM-DD');
const country = z.string().regex(/^[A-Z]{2}$/).describe('Two-letter country code, such as SE. Greece is GR.');
const limit = (most: number, usual: number) => z.number().int().min(1).max(most).default(usual).describe(`How many to show, at most ${most}`);
const year = z.number().int().min(1979).max(2100);
const words = z.string().trim().min(2).max(200);

const membersInput = { country: country.default('SE'), date: date.optional().describe('The members on this day (YYYY-MM-DD). Today when left out.') };
const votesInput = { date, about: words.optional().describe('Words from the subject\'s title in Swedish or English, or its id. Leave out to list the subjects.'), country: country.default('SE').describe('Show by name how the members from this country voted'), limit: limit(50, 10) };
const textsInput = { from: date, to: date, title: words.optional().describe('Swedish words the title must hold'), limit: limit(200, 50) };
const sittingsInput = { date: date.optional().describe('What this sitting debated and voted on'), year: year.optional().describe('List the sittings of this year. Used when there is no date.') };
const questionsInput = { year, country: country.optional().describe('Only questions by members from this country, among the 100 newest'), limit: limit(50, 20) };

/** Runs a lookup and answers with its result as JSON, or with why it failed. */
async function answer(lookup: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return { content: [{ type: 'text', text: JSON.stringify(await lookup()) }] };
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: errorMessage(error) }] };
  }
}

export function createEuropeServer(client: EuropeClient, today: () => Date = () => new Date()): McpServer {
  const server = new McpServer({ name: 'european-parliament', version: '1.0.0' });
  server.registerTool('europe_members', {
    description: 'Members of the European Parliament from one country, with their political group, today or on a given day.',
    inputSchema: membersInput,
    annotations: READ_ONLY,
  }, (args: z.infer<z.ZodObject<typeof membersInput>>) => answer(() => findMembers(client, args)));
  server.registerTool('europe_votes', {
    description: 'Votes at one plenary sitting. First call it with only a date to list the subjects, then with `about` for the results, the counts and how each member from one country voted. Counts are null when hands were raised and nobody counted.',
    inputSchema: votesInput,
    annotations: READ_ONLY,
  }, (args: z.infer<z.ZodObject<typeof votesInput>>) => answer(() => findVotes(client, args)));
  server.registerTool('europe_adopted_texts', {
    description: 'Texts the European Parliament adopted in a period, the newest first, with Swedish and English titles and a link.',
    inputSchema: textsInput,
    annotations: READ_ONLY,
  }, (args: z.infer<z.ZodObject<typeof textsInput>>) => answer(() => findAdoptedTexts(client, args)));
  server.registerTool('europe_sittings', {
    description: 'Plenary sittings: the dates in a year, or the debates and votes of one day. For a day whose minutes are not out yet it gives the agenda and says so.',
    inputSchema: sittingsInput,
    annotations: READ_ONLY,
  }, (args: z.infer<z.ZodObject<typeof sittingsInput>>) => answer(() => (args.date ? describeSitting(client, args.date) : listSittings(client, args.year ?? today().getUTCFullYear()))));
  server.registerTool('europe_questions', {
    description: 'The newest written questions from members to the Commission and others, with title, date, authors and a link. The text of the question is not included.',
    inputSchema: questionsInput,
    annotations: READ_ONLY,
  }, (args: z.infer<z.ZodObject<typeof questionsInput>>) => answer(() => findQuestions(client, args)));
  return server;
}

export interface EuropeMcpDeps {
  /** The key callers send as `Authorization: Bearer <key>`. */
  token: string;
  client: EuropeClient;
  logger: Logger;
}

/** Answers one MCP message. */
export function handleEuropeMcp(request: Request, { token, client, logger }: EuropeMcpDeps): Promise<Response> {
  return handleMcp(request, { token, logger, failureEvent: 'mcp_europe_failed', createServer: () => createEuropeServer(client) });
}
