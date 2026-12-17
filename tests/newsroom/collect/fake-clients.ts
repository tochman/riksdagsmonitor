/**
 * @module tests/newsroom/collect/fake-clients
 * @description A fake `CollectClients` for the collector tests (US-0207, U2).
 * Each method can return scripted rows, throw a given error, return a full
 * page of 500 rows, or never resolve, for budget tests. Every call is
 * recorded in order, so tests can check what was asked and when.
 */

import type {
  CollectClients,
  ImfFigure,
  RiksbankPage,
  SearchParams,
  SearchResult,
  TextPage,
} from '../../../scripts/newsroom/collect/clients.js';
import type { SourceRow } from '../../../scripts/newsroom/collect/projection.js';
import type { EuropeNews } from '../../../scripts/newsroom/collect/europe.js';
import type { ScbFigure } from '../../../scripts/newsroom/collect/scb.js';
import type { VoteFact } from '../../../scripts/newsroom/collect/votes.js';
import type { WakeResult } from '../../../scripts/newsroom/collect/wake.js';

/** What a fake method does: give a value, throw, or never answer. */
export type Scripted<T> = T | Error | 'never';

/** Options of {@link FakeClients}. */
export interface FakeOptions {
  wake?: Scripted<WakeResult>;
  /** Rows by doktyp for the run window, unless `search` is given. */
  rows?: Partial<Record<string, SourceRow[]>>;
  /** Full control over each search; `attempt` counts calls with the same arguments. */
  search?: (params: SearchParams, attempt: number) => Scripted<SearchResult>;
  details?: (dokId: string) => Scripted<SourceRow>;
  text?: (dokId: string, offset: number) => Scripted<TextPage>;
  votes?: (attempt: number) => Scripted<VoteFact[]>;
  calendar?: Scripted<SourceRow[]>;
  imf?: Scripted<ImfFigure[]>;
  scb?: Scripted<ScbFigure[]>;
  riksbank?: Scripted<RiksbankPage[]>;
  europe?: Scripted<EuropeNews>;
  valse?: (url: string) => Scripted<Uint8Array>;
}

function settle<T>(value: Scripted<T>): Promise<T> {
  if (value === 'never') return new Promise<T>(() => undefined);
  if (value instanceof Error) return Promise.reject(value);
  return Promise.resolve(value);
}

/** Rows of one doktyp dated `date`, with ids `<DOKTYP><n>`. */
export function makeRows(doktyp: string, count: number, date = '2026-10-05', extra: Record<string, unknown> = {}): SourceRow[] {
  return Array.from({ length: count }, (_, index) => ({
    dok_id: `${doktyp.toUpperCase()}${index + 1}`,
    titel: `${doktyp} ${index + 1}`,
    datum: date,
    doktyp,
    rm: '2026/27',
    beteckning: String(index + 1),
    organ: 'FiU',
    sammanfattning: `Sammanfattning ${index + 1}`,
    ...extra,
  }));
}

/** Details with a full text of `chars` characters. */
export function makeDetails(dokId: string, chars = 400): SourceRow {
  return { dok_id: dokId, text: { text: 't'.repeat(chars), total_chars: chars, offset: 0 } };
}

/** A fake of every outside service collect uses. */
export class FakeClients implements CollectClients {
  /** Every call, in order, e.g. `search:mot`, `details:MOT1`, `votes`. */
  readonly calls: string[] = [];
  readonly searches: SearchParams[] = [];
  private readonly attempts = new Map<string, number>();
  private voteAttempts = 0;

  constructor(private readonly options: FakeOptions = {}) {}

  wake(): Promise<WakeResult> {
    this.calls.push('wake');
    return settle(this.options.wake ?? { ok: true, tries: 1 });
  }

  searchDocuments(params: SearchParams): Promise<SearchResult> {
    this.calls.push(`search:${params.doktyp}${params.sok === undefined ? '' : `:${params.sok}`}`);
    this.searches.push(params);
    const key = JSON.stringify(params);
    const attempt = (this.attempts.get(key) ?? 0) + 1;
    this.attempts.set(key, attempt);
    if (this.options.search !== undefined) return settle(this.options.search(params, attempt));
    const rows = params.sok === undefined && params.from_date !== '2026-09-13' ? this.options.rows?.[params.doktyp] ?? [] : [];
    return settle({ rows, resultCount: rows.length });
  }

  fetchDetails(dokId: string): Promise<SourceRow> {
    this.calls.push(`details:${dokId}`);
    return settle(this.options.details?.(dokId) ?? makeDetails(dokId));
  }

  fetchText(dokId: string, offset: number): Promise<TextPage> {
    this.calls.push(`text:${dokId}`);
    return settle(this.options.text?.(dokId, offset) ?? { text: '' });
  }

  searchVotes(): Promise<VoteFact[]> {
    this.calls.push('votes');
    this.voteAttempts += 1;
    return settle(this.options.votes?.(this.voteAttempts) ?? []);
  }

  fetchCalendar(): Promise<SourceRow[]> {
    this.calls.push('calendar');
    return settle(this.options.calendar ?? [{ start: '2026-10-07 09:00', titel: 'Debatt om förslag', beskrivning: '2026/27:FiU1 Statens budget' }]);
  }

  fetchImf(): Promise<ImfFigure[]> {
    this.calls.push('imf');
    return settle(this.options.imf ?? [{ indicator: 'gdpGrowth', code: 'NGDP_RPCH', date: '2026', value: 1.9, projection: true }]);
  }

  fetchScb(): Promise<ScbFigure[]> {
    this.calls.push('scb');
    return settle(this.options.scb ?? [{ tableId: 'TAB5765', label: 'Arbetslöshet', value: 8.4, unit: 'procent', period: '2026M09' }]);
  }

  fetchRiksbank(): Promise<RiksbankPage[]> {
    this.calls.push('riksbank');
    return settle(this.options.riksbank ?? [{ kind: 'policy-rate', url: 'https://www.riksbank.se/en-gb/statistics/interest-rates-and-exchange-rates/policy-rate-deposit-and-lending-rate/', title: 'Riksbank policy rate', text: 'The policy rate is 1.75 per cent.' }]);
  }

  fetchEurope(to: string): Promise<EuropeNews> {
    this.calls.push(`europe:${to}`);
    return settle(this.options.europe ?? { from: '2026-09-15', to, total: 1, texts: [{ id: 'TA-10-2026-0300', date: '2026-09-24', title: 'Batteries' }], votes: [] });
  }

  fetchValse(url: string): Promise<Uint8Array> {
    this.calls.push(`valse:${url}`);
    return settle(this.options.valse?.(url) ?? new Error('not found'));
  }

  /** The details calls made for one doktyp. */
  detailsCallsFor(doktyp: string): number {
    const prefix = `details:${doktyp.toUpperCase()}`;
    return this.calls.filter((call) => call.startsWith(prefix) && /\d$/.test(call)).length;
  }
}
