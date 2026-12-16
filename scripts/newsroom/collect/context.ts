/**
 * @module scripts/newsroom/collect/context
 * @description The context sources of a bundle (US-0207, U2: BR3.2, BR3.4,
 * FR1.5): the window's votes, the coming two weeks of the Riksdag calendar,
 * IMF figures for Sweden, SCB tables, the Riksbank's policy rate and what the
 * European Parliament has decided lately (US-0211). Each source that answers becomes a `context/<name>.json` file with a plain-text
 * digest of at most 3,000 characters and the client's response as `raw`. A
 * source that fails is recorded as failed with a short reason, never a
 * response body, and the run goes on.
 */

import { DEFAULT_DATAMAPPER_BASE_URL } from '../../imf/config/defaults.js';
import {
  CONTEXT_FILE_NAMES,
  DIGEST_MAX_CHARS,
  contextFile,
  type ContextFile,
  type ContextFileName,
  type ContextSource,
  type RunWindow,
} from '../bundle/types.js';
import { redactString } from '../run-log/redact.js';
import type { Clock } from '../shared/clock.js';
import { MCP_URL, type CollectClients, type VoteFact } from './clients.js';
import { digestLines, toDigest } from './digest.js';
import { retryOnce } from './documents.js';
import { EUROPE_URL, europeDigest } from './europe.js';
import { addDays } from './run-request.js';
import { SCB_URL } from './scb.js';

/** Days of calendar ahead of the run date. */
export const CALENDAR_DAYS_AHEAD = 14;

/** The sources fetched in the context phase; votes come earlier. */
export const CONTEXT_PHASE_SOURCES = ['calendar', 'imf', 'scb', 'riksbank', 'europe'] as const;
export type ContextPhaseSource = (typeof CONTEXT_PHASE_SOURCES)[number];

/** A source's content before it is written. */
export interface FetchedContext {
  digest: string;
  raw: unknown;
  sourceUrls: string[];
}

/** How one source ended: fetched, failed with a reason, or not run. */
export type ContextResult = { status: 'ok'; value: FetchedContext } | { status: 'failed'; errorType: string } | { status: 'skipped' };

/** A short, safe reason: our own codes as they are, otherwise the error's name. */
export function errorTypeOf(error: unknown): string {
  if (!(error instanceof Error)) return 'non-error';
  return redactString(/^[a-z0-9-]{1,40}$/.test(error.message) ? error.message : error.name);
}

function text(row: Readonly<Record<string, unknown>>, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

/** The votes digest. */
export function votesContext(facts: readonly VoteFact[]): FetchedContext {
  const lines = facts.map((fact) => `${fact.rm}:${fact.beteckning} was voted on${fact.hadReservations ? ', with votes against' : ''}.`);
  return {
    digest: lines.length === 0 ? 'No committee report was voted on in the window.' : digestLines(lines),
    raw: facts,
    sourceUrls: [MCP_URL],
  };
}

const FETCHERS: Readonly<Record<ContextPhaseSource, (clients: CollectClients, window: RunWindow) => Promise<FetchedContext>>> = {
  async calendar(clients, window) {
    const events = await clients.fetchCalendar(window.basisDate, addDays(window.basisDate, CALENDAR_DAYS_AHEAD));
    const lines = events.map((event) => [text(event, 'start'), text(event, 'titel'), text(event, 'beskrivning')].filter((part) => part !== '').join(' '));
    return { digest: lines.length === 0 ? 'Nothing is planned in the coming two weeks.' : digestLines(lines), raw: events, sourceUrls: [MCP_URL] };
  },
  async imf(clients) {
    const figures = await clients.fetchImf();
    const lines = figures.map((figure) => `${figure.indicator} (${figure.code}) ${figure.date}: ${figure.value}${figure.projection ? ' (projection)' : ''}`);
    return { digest: digestLines(lines), raw: figures, sourceUrls: [DEFAULT_DATAMAPPER_BASE_URL] };
  },
  async scb(clients) {
    const figures = await clients.fetchScb();
    const lines = figures.map((figure) => `${figure.label} ${figure.period}: ${figure.value} ${figure.unit}`);
    return { digest: digestLines(lines), raw: figures, sourceUrls: [SCB_URL] };
  },
  async riksbank(clients) {
    const pages = await clients.fetchRiksbank();
    return { digest: toDigest(pages.map((page) => `${page.title}. ${page.text}`).join(' ')), raw: pages, sourceUrls: pages.map((page) => page.url) };
  },
  async europe(clients, window) {
    const news = await clients.fetchEurope(window.basisDate);
    return { digest: digestLines(europeDigest(news, DIGEST_MAX_CHARS).split('\n')), raw: news, sourceUrls: [EUROPE_URL] };
  },
};

/** Fetches every context-phase source at once, each with one retry; each result is stored as it comes. */
export async function fetchContext(clients: CollectClients, window: RunWindow, clock: Clock, results: Map<ContextFileName, ContextResult>): Promise<void> {
  await Promise.all(CONTEXT_PHASE_SOURCES.map(async (name) => {
    try {
      results.set(name, { status: 'ok', value: await retryOnce(() => FETCHERS[name](clients, window), clock) });
    } catch (error) {
      results.set(name, { status: 'failed', errorType: errorTypeOf(error) });
    }
  }));
}

/**
 * The context files and sources of the bundle, in the fixed order. A source
 * with no result was cut by its phase budget and counts as failed.
 */
export function contextOutput(results: ReadonlyMap<ContextFileName, ContextResult>, fetchedAt: string): { files: ContextFile[]; sources: ContextSource[] } {
  const files: ContextFile[] = [];
  const sources: ContextSource[] = [];
  for (const name of CONTEXT_FILE_NAMES) {
    const result = results.get(name) ?? { status: 'failed', errorType: 'phase-budget' };
    if (result.status === 'ok') {
      files.push({ bundleVersion: 1, name, fetchedAt, sourceUrls: result.value.sourceUrls, digest: result.value.digest, raw: result.value.raw });
      sources.push({ name, status: 'ok', file: contextFile(name), fetchedAt });
    } else if (result.status === 'failed') {
      sources.push({ name, status: 'failed', errorType: result.errorType, fetchedAt });
    } else {
      sources.push({ name, status: 'skipped', fetchedAt });
    }
  }
  return { files, sources };
}
