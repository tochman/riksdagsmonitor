/**
 * @module scripts/newsroom/collect/scb
 * @description Figures from Statistics Sweden (SCB) for the context of an
 * article. They are read through the project's own MCP server for SCB's open
 * data, the Supabase function `mcp-scb`, which holds public statistics only.
 * The key in `SCB_MCP_TOKEN` is for that server alone. Without it the source
 * fails, and the run goes on.
 */

import type { FetchFn } from './guarded-fetch.js';

/** The project's MCP server for SCB's open data. */
export const SCB_MCP_URL = 'https://sgjqjmsrxdpoesejfqea.supabase.co/functions/v1/mcp-scb';
/** SCB's database, for readers. */
export const SCB_URL = 'https://www.statistikdatabasen.scb.se/';

/** Periods kept per table. */
const PERIODS = 3;

interface ScbTable {
  tableId: string;
  label: string;
  unit: string;
  /** The value code of each variable; a variable left out is totalled by the server. */
  selection: Readonly<Record<string, string>>;
}

/** The tables of the context, checked against SCB in December 2026. */
export const SCB_TABLES: readonly ScbTable[] = [
  { tableId: 'TAB6387', label: 'Unemployment rate, 15 to 74 years, seasonally adjusted', unit: 'per cent', selection: { Arbetskraftstillh: 'ALÖSP', TypData: 'SR_DATA', Kon: '1+2', Alder: 'tot15-74' } },
  { tableId: 'TAB6590', label: 'Inflation, CPIF, change in one year', unit: 'per cent', selection: { ContentsCode: '000007ZM' } },
  { tableId: 'TAB4553', label: 'GDP in volume, seasonally adjusted, change from the previous quarter', unit: 'per cent', selection: { Anvandningstyp: 'BNPM', ContentsCode: 'NR0103CF' } },
  { tableId: 'TAB6736', label: 'General government net lending (minus is a deficit), in the quarter', unit: 'SEK million', selection: { Delsektor: 'S13', ContentsCode: '000008E8' } },
  { tableId: 'TAB6378', label: 'Central government debt', unit: 'SEK million', selection: { Marknad: 'SSTot', ContentsCode: '000007J7' } },
  { tableId: 'TAB4572', label: 'Dwellings started in new buildings, in the quarter', unit: 'dwellings', selection: { Region: '00', ContentsCode: 'BO0101A4' } },
];

/** One SCB data point. */
export interface ScbFigure {
  tableId: string;
  label: string;
  value: number;
  unit: string;
  /** As SCB writes it: 2026M10 is October, 2026K3 the third quarter. */
  period: string;
}

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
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

async function readTable(fetchFn: FetchFn, token: string, { tableId, label, unit, selection }: ScbTable): Promise<ScbFigure[]> {
  const chosen = { ...Object.fromEntries(Object.entries(selection).map(([name, code]) => [name, [code]])), Tid: [`TOP(${PERIODS})`] };
  const response = await fetchFn(SCB_MCP_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'scb_get_table_data', arguments: { tableId, language: 'en', selection: chosen } } }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`scb-status-${response.status}`);
  }
  const records = toolAnswer(await response.json())?.records;
  if (!Array.isArray(records)) return [];
  // More rows than periods means that SCB has changed the table, and a row would no longer be the total.
  if (records.length > PERIODS) return [];
  return records.flatMap((record: unknown) => (isRow(record) && typeof record.value === 'number' && typeof record.Tid === 'string'
    ? [{ tableId, label, value: record.value, unit, period: record.Tid }]
    : []));
}

/**
 * The latest figures of every table. A table that cannot be read is left out;
 * with none at all the source fails.
 */
export async function fetchScbFigures(fetchFn: FetchFn, token: string | undefined): Promise<ScbFigure[]> {
  if (token === undefined || token === '') throw new Error('scb-no-key');
  const figures: ScbFigure[] = [];
  let failure: unknown;
  for (const table of SCB_TABLES) {
    try {
      figures.push(...await readTable(fetchFn, token, table));
    } catch (error) {
      failure ??= error;
    }
  }
  if (figures.length === 0) throw failure ?? new Error('scb-no-data');
  return figures;
}
