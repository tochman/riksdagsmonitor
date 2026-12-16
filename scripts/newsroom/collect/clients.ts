/**
 * @module scripts/newsroom/collect/clients
 * @description The outside services collect reads, behind one interface
 * (US-0207, U2: BR2.1, BR3.3, BR3.4, BR4.1, NFR3.3, NFR4.6). The collector
 * only sees {@link CollectClients}, so its tests use a fake; the real
 * implementation, {@link createCollectClients}, uses the existing clients
 * unchanged: `MCPClient.request` for the Riksdag MCP server, `ImfClient` and
 * `SCBClient`. The policy rate comes from the Riksbank's data service.
 *
 * The MCP tools are called with the arguments the live server takes today
 * (recorded in `tests/fixtures/newsroom/`): `search_dokument` takes the
 * doktyp as a list, `from`/`tom`, pages of at most 100 (`antal`, `sida`), and
 * ignores the older `from_date`, `to_date` and `limit`. The existing domain
 * wrappers still send the older names, so they are not used here. The server
 * returns a tool validation error as an ordinary reply, so a reply without
 * its expected list throws {@link McpReplyError}: an empty day is never
 * invented from a failed call (BR2.4).
 */

import { ImfClient } from '../../imf/client.js';
import { IMF_WEO_INDICATORS } from '../../imf/indicators/weo.js';
import { DIRECT_MCP_SERVER_URL, MCPClient } from '../../mcp-client/index.js';
import { SCBClient } from '../../scb-client.js';
import { systemClock, type Clock } from '../shared/clock.js';
import type { FetchFn } from './guarded-fetch.js';
import type { SourceRow } from './projection.js';
import { wakeMcp, type WakeResult } from './wake.js';

/** The Riksdag MCP server, always the direct `https:` address, never a gateway. */
export const MCP_URL = DIRECT_MCP_SERVER_URL;
/** The SCB MCP server's direct address, the one `SCBClient` falls back to. */
export const SCB_MCP_URL = 'https://scb-mcp.onrender.com/mcp';
/** The Riksbank's policy rate by day, as data. Its web pages start with menus, so they are not read. */
export const RIKSBANK_API_URL = 'https://api.riksbank.se/swea/v1/Observations/SECBREPOEFF';
/** The Riksbank page with the same figures, for readers. */
export const RIKSBANK_URL = 'https://www.riksbank.se/en-gb/statistics/interest-rates-and-exchange-rates/policy-rate-deposit-and-lending-rate/';

/** Rows per `search_dokument` page; the server's maximum. */
export const SEARCH_PAGE_SIZE = 100;
/** Committee reports looked up for votes per run, at most. */
export const VOTE_REPORTS_MAX = 30;
/** Full text asked of `get_dokument`, in characters. */
export const DETAILS_MAX_CHARS = 4_000;
/** One page of a long text, in characters; the server's maximum. */
export const TEXT_PAGE_CHARS = 50_000;

/** The IMF indicators of the context, for Sweden. */
const IMF_INDICATORS: readonly (keyof typeof IMF_WEO_INDICATORS)[] = ['gdpGrowth', 'inflationCpi', 'unemployment', 'generalGovGrossDebt'];
/** SCB tables of the context: unemployment, government finances, housing. */
const SCB_TABLES: readonly string[] = ['TAB5765', 'TAB1291', 'TAB2052'];
/** Points kept per SCB table, newest last as SCB returns them. */
const SCB_POINTS_PER_TABLE = 6;

/** One document search, in the collector's terms. */
export interface SearchParams {
  doktyp: string;
  from_date: string;
  to_date: string;
  limit: number;
  /** Free text, for the election formation search. */
  sok?: string;
}

/** The rows of a search and the server's total hit count. */
export interface SearchResult {
  rows: SourceRow[];
  resultCount: number;
}

/** A committee report voted on in the window. */
export interface VoteFact {
  rm: string;
  beteckning: string;
  hadReservations: boolean;
}

/** One IMF figure for Sweden. */
export interface ImfFigure {
  indicator: string;
  code: string;
  date: string;
  value: number;
  projection: boolean;
}

/** One SCB data point. */
export interface ScbFigure {
  tableId: string;
  label: string;
  value: number;
  unit: string;
  period: string;
}

/** What the Riksbank says, as text, with the page a reader can open. */
export interface RiksbankPage {
  kind: string;
  url: string;
  title: string;
  text: string;
}

/** A page of a document's text. */
export interface TextPage {
  text: string;
  /** Where the next page starts; absent on the last one. */
  nextOffset?: number;
}

/** Every outside service collect uses. */
export interface CollectClients {
  wake(): Promise<WakeResult>;
  searchDocuments(params: SearchParams): Promise<SearchResult>;
  fetchDetails(dokId: string): Promise<SourceRow>;
  /** One page of a document's text from `offset`, with its line breaks. */
  fetchText(dokId: string, offset: number): Promise<TextPage>;
  searchVotes(window: { from_date: string; to_date: string }): Promise<VoteFact[]>;
  fetchCalendar(from: string, tom: string): Promise<SourceRow[]>;
  fetchImf(): Promise<ImfFigure[]>;
  fetchScb(): Promise<ScbFigure[]>;
  fetchRiksbank(): Promise<RiksbankPage[]>;
  fetchValse(url: string): Promise<Uint8Array>;
}

/** An MCP reply without the list or field the tool must return. */
export class McpReplyError extends Error {
  override name = 'McpReplyError';
  constructor(tool: string) {
    super(`unexpected reply from ${tool}`);
  }
}

/** The parts of the existing clients the real implementation uses. */
export interface RealClientDeps {
  mcp: { request(tool: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> };
  imf: { getLatestWeoIndicator(iso3: string, code: string): Promise<{ date: string; value: number; projection: boolean } | null> };
  scb: { getTableData(tableId: string): Promise<readonly ScbFigure[]> };
  fetchFn: FetchFn;
  clock: Clock;
}

/** The `search_dokument` arguments for one page of a search. */
export function searchArguments(params: SearchParams, page: number): Record<string, unknown> {
  const args: Record<string, unknown> = {
    doktyp: [params.doktyp],
    from: params.from_date,
    tom: params.to_date,
    antal: Math.min(SEARCH_PAGE_SIZE, params.limit),
    sida: page,
    sortering: 'datum',
  };
  if (params.sok !== undefined) args.sok = params.sok;
  return args;
}

function isRow(value: unknown): value is SourceRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function listOf(reply: Record<string, unknown>, key: string, tool: string): SourceRow[] {
  const list = reply[key];
  if (!Array.isArray(list)) throw new McpReplyError(tool);
  return list.filter(isRow);
}

/** The committee reports named in calendar text, as `2026/27:FiU1`. */
export function reportRefsIn(text: string): { rm: string; beteckning: string }[] {
  return [...text.matchAll(/(\d{4}\/\d{2}):([A-ZÅÄÖ][A-Za-zÅÄÖåäö]*\d+)/g)].map((match) => ({ rm: match[1], beteckning: match[2] }));
}

function stringField(row: SourceRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

interface RateObservation {
  date: string;
  value: number;
}

/** The days in a reply of the Riksbank, oldest first; anything else in it is dropped. */
function rateObservations(reply: unknown): RateObservation[] {
  if (!Array.isArray(reply)) return [];
  return reply
    .filter((item: unknown): item is RateObservation => isRow(item) && typeof item.value === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(stringField(item, 'date')))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** The latest policy rate and when it last changed, in words. */
function policyRateText(days: readonly RateObservation[]): string {
  const latest = days.at(-1);
  if (latest === undefined) throw new Error('riksbank-no-data');
  const before = days.findLastIndex(({ value }) => value !== latest.value);
  const rate = `The policy rate was ${latest.value} per cent on ${latest.date}.`;
  return before === -1
    ? `${rate} It has not changed since ${days[0].date} or earlier.`
    : `${rate} It changed from ${days[before].value} per cent on ${days[before + 1].date}.`;
}

/** Builds the real clients; each dependency can be replaced, for tests. */
export function createCollectClients(overrides: Partial<RealClientDeps> = {}): CollectClients {
  const deps: RealClientDeps = {
    mcp: overrides.mcp ?? new MCPClient({ baseURL: MCP_URL }),
    imf: overrides.imf ?? new ImfClient(),
    scb: overrides.scb ?? new SCBClient({ serverUrl: SCB_MCP_URL }),
    fetchFn: overrides.fetchFn ?? ((input, init) => globalThis.fetch(input, init)),
    clock: overrides.clock ?? systemClock,
  };
  const { mcp } = deps;

  async function searchDocuments(params: SearchParams): Promise<SearchResult> {
    const rows: SourceRow[] = [];
    let resultCount = 0;
    for (let page = 1; rows.length < params.limit; page += 1) {
      const reply = await mcp.request('search_dokument', searchArguments(params, page));
      const list = listOf(reply, 'dokument', 'search_dokument');
      resultCount = typeof reply.traffar === 'number' ? reply.traffar : rows.length + list.length;
      rows.push(...list);
      if (list.length < Math.min(SEARCH_PAGE_SIZE, params.limit) || rows.length >= resultCount) break;
    }
    return { rows: rows.slice(0, params.limit), resultCount: Math.max(resultCount, Math.min(rows.length, params.limit)) };
  }

  async function fetchDetails(dokId: string): Promise<SourceRow> {
    const reply = await mcp.request('get_dokument', { dok_id: dokId, inkludera_text: true, max_tecken: DETAILS_MAX_CHARS });
    if (typeof reply.dok_id !== 'string') throw new McpReplyError('get_dokument');
    return reply;
  }

  async function fetchText(dokId: string, offset: number): Promise<TextPage> {
    const reply = await mcp.request('get_dokument', { dok_id: dokId, inkludera_text: true, max_tecken: TEXT_PAGE_CHARS, offset });
    const page = reply.text;
    if (!isRow(page) || typeof page.text !== 'string') throw new McpReplyError('get_dokument');
    const next = page.next_offset;
    return { text: page.text, ...(typeof next === 'number' && next > offset ? { nextOffset: next } : {}) };
  }

  async function searchVotes(window: { from_date: string; to_date: string }): Promise<VoteFact[]> {
    const calendar = await mcp.request('get_kalender', { from: window.from_date, tom: window.to_date, aktivitet: ['vo'], antal: 300 });
    const refs = new Map<string, { rm: string; beteckning: string }>();
    for (const event of listOf(calendar, 'handelser', 'get_kalender')) {
      for (const ref of reportRefsIn(`${stringField(event, 'titel')} ${stringField(event, 'beskrivning')}`)) refs.set(`${ref.rm}:${ref.beteckning}`, ref);
    }
    const facts: VoteFact[] = [];
    for (const ref of [...refs.values()].slice(0, VOTE_REPORTS_MAX)) {
      const reply = await mcp.request('search_voteringar', { rm: ref.rm, beteckning: ref.beteckning, gruppering: 'votering_id', antal: 500 });
      const groups = listOf(reply, 'grupper', 'search_voteringar');
      if (groups.length > 0) facts.push({ ...ref, hadReservations: groups.some((group) => Number(group.nej) > 0) });
    }
    return facts;
  }

  async function fetchCalendar(from: string, tom: string): Promise<SourceRow[]> {
    return listOf(await mcp.request('get_kalender', { from, tom, antal: 100 }), 'handelser', 'get_kalender');
  }

  async function fetchImf(): Promise<ImfFigure[]> {
    const figures: ImfFigure[] = [];
    for (const indicator of IMF_INDICATORS) {
      const code = IMF_WEO_INDICATORS[indicator];
      try {
        const point = await deps.imf.getLatestWeoIndicator('SWE', code);
        if (point !== null) figures.push({ indicator, code, date: point.date, value: point.value, projection: point.projection });
      } catch {
        // One missing indicator does not fail the source; none at all does.
      }
    }
    if (figures.length === 0) throw new Error('imf-no-data');
    return figures;
  }

  async function fetchScb(): Promise<ScbFigure[]> {
    const figures: ScbFigure[] = [];
    for (const tableId of SCB_TABLES) {
      const points = await deps.scb.getTableData(tableId);
      figures.push(...points.slice(-SCB_POINTS_PER_TABLE).map(({ label, value, unit, period }) => ({ tableId, label, value, unit, period })));
    }
    if (figures.length === 0) throw new Error('scb-no-data');
    return figures;
  }

  async function fetchRiksbank(): Promise<RiksbankPage[]> {
    const today = new Date(deps.clock.now());
    const yearAgo = new Date(today);
    yearAgo.setUTCFullYear(today.getUTCFullYear() - 1);
    const response = await deps.fetchFn(`${RIKSBANK_API_URL}/${yearAgo.toISOString().slice(0, 10)}/${today.toISOString().slice(0, 10)}`);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`riksbank-status-${response.status}`);
    }
    return [{ kind: 'policy-rate', url: RIKSBANK_URL, title: 'Riksbank policy rate', text: policyRateText(rateObservations(await response.json())) }];
  }

  async function fetchValse(url: string): Promise<Uint8Array> {
    const response = await deps.fetchFn(url);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`valse-status-${response.status}`);
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  return {
    wake: () => wakeMcp(deps.fetchFn, MCP_URL, deps.clock),
    searchDocuments,
    fetchDetails,
    fetchText,
    searchVotes,
    fetchCalendar,
    fetchImf,
    fetchScb,
    fetchRiksbank,
    fetchValse,
  };
}

/** Says that the clients reach the real sources; only then may the articles be published. */
createCollectClients.origin = 'live' as const;
