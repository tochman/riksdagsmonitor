/**
 * @module supabase/functions/_shared/europe-mcp/client
 * @description Reads the European Parliament's open data
 * (https://data.europarl.europa.eu/api/v2/, no key needed) and the few shapes
 * its answers are made of. The service takes 500 requests in five minutes.
 */

export const EUROPE_API_URL = 'https://data.europarl.europa.eu/api/v2';
/** How long one request may take. The service often needs 5 to 25 seconds. */
export const REQUEST_TIMEOUT_MS = 50_000;
/** The wait before the one new try after a failure in the service. */
const RETRY_DELAY_MS = 1_000;

/** One record as the service sends it. */
export type Entry = Readonly<Record<string, unknown>>;
/** A text in Swedish and English; `null` where the service has none. */
export interface Title { sv: string | null; en: string | null }
export interface Page { entries: readonly Entry[]; total: number | null }

export interface EuropeClient {
  /** The records at a path. Empty when the service has none (204 or 404). */
  read(path: string, query?: Readonly<Record<string, string>>): Promise<Page>;
}

export interface EuropeClientDeps {
  fetchFn: (url: string, init: RequestInit) => Promise<Response>;
  wait?: (ms: number) => Promise<void>;
}

const isEntry = (value: unknown): value is Entry => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A text field, or `null`. */
export const text = (entry: Entry, key: string): string | null => {
  const value = entry[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
};
/** A number field, or `null`. A missing number is never 0. */
export const count = (entry: Entry, key: string): number | null => (typeof entry[key] === 'number' ? entry[key] : null);
/** A field with one id or a list of ids. */
export const ids = (entry: Entry, key: string): readonly string[] => [entry[key]].flat().filter((id): id is string => typeof id === 'string');
/** The last part of an id, such as `ADOPTED` in `def/ep-statuses/ADOPTED`. */
export const lastPart = (id: string | null): string | null => id?.split('/').at(-1) ?? null;
/** The Swedish and English text of a field that holds one text per language. */
export function title(entry: Entry, key: string): Title {
  const value = entry[key];
  return isEntry(value) ? { sv: text(value, 'sv'), en: text(value, 'en') } : { sv: null, en: null };
}
/** The text of a field in any language, for what was never translated. */
export function anyTitle(entry: Entry, key: string): string | null {
  const value = entry[key];
  return isEntry(value) ? Object.keys(value).map((language) => text(value, language)).find((found) => found !== null) ?? null : null;
}

export function createEuropeClient({ fetchFn, wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }) }: EuropeClientDeps): EuropeClient {
  const get = (url: string): Promise<Response> => fetchFn(url, { headers: { Accept: 'application/ld+json' }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  return {
    async read(path, query = {}) {
      const url = `${EUROPE_API_URL}/${path}?${new URLSearchParams({ ...query, format: 'application/ld+json' }).toString()}`;
      let response = await get(url);
      if (response.status >= 500) {
        await response.body?.cancel();
        await wait(RETRY_DELAY_MS);
        response = await get(url);
      }
      if (response.status === 204 || response.status === 404) {
        await response.body?.cancel();
        return { entries: [], total: 0 };
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(response.status === 429
          ? 'The European Parliament\'s service has had too many requests. Try again in five minutes.'
          : `The European Parliament's service answered with an error (${response.status}).`);
      }
      const body: unknown = await response.json();
      if (!isEntry(body) || !Array.isArray(body.data)) throw new Error('The European Parliament\'s service gave an answer of an unknown kind.');
      return { entries: body.data.filter(isEntry), total: isEntry(body.meta) ? count(body.meta, 'total') : null };
    },
  };
}
