/**
 * @module scripts/newsroom/collect/hosts
 * @description The hosts collect may reach (US-0207, U2: NFR4.6,
 * security-design §3): the Riksdag MCP server, the project's own
 * servers for the open data of SCB and the European Parliament (no other function of
 * the project is called), the IMF APIs, the Riksbank's data service and val.se. Every request of the collect process
 * goes through the guarded fetch, which refuses any other host and any
 * address that is not `https:`.
 */

/** The only hosts collect may reach. */
export const ALLOWED_HOSTS = [
  'riksdag-regering-ai.onrender.com',
  'sgjqjmsrxdpoesejfqea.supabase.co',
  'www.imf.org',
  'api.imf.org',
  'api.riksbank.se',
  'www.val.se',
  'resultat.val.se',
] as const;

/**
 * A request to an address that is not on the allow-list. The message is
 * fixed and holds no address; the host is kept in a property for the log.
 */
export class HostNotAllowed extends Error {
  override name = 'HostNotAllowed';
  readonly host: string;

  constructor(host: string) {
    super('host not allowed');
    this.host = host;
  }
}

/** True when `host` is exactly one of the allowed hosts. */
export function isAllowedHost(host: string, allowList: readonly string[] = ALLOWED_HOSTS): boolean {
  return allowList.includes(host);
}

function parse(url: string | URL): URL | undefined {
  if (url instanceof URL) return url;
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

/** True for an `https:` address on an allowed host. */
export function isAllowedUrl(url: string | URL, allowList: readonly string[] = ALLOWED_HOSTS): boolean {
  const parsed = parse(url);
  return parsed !== undefined && parsed.protocol === 'https:' && isAllowedHost(parsed.hostname, allowList);
}

/** Returns the parsed address, or throws {@link HostNotAllowed}. */
export function checkUrlAllowed(url: string | URL, allowList: readonly string[] = ALLOWED_HOSTS): URL {
  const parsed = parse(url);
  if (parsed === undefined) throw new HostNotAllowed('');
  if (parsed.protocol !== 'https:' || !isAllowedHost(parsed.hostname, allowList)) throw new HostNotAllowed(parsed.hostname);
  return parsed;
}
