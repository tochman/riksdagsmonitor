/**
 * @module supabase/functions/_shared/http
 * @description Runtime-neutral HTTP helpers shared by the Supabase Edge
 * Functions (unit U1): stable error codes, JSON results, cookie parsing and
 * serialising, the `Origin` check against cross-site requests, the safe
 * return path against open redirects, and the conversion of a plain
 * `HttpResult` into a Web `Response`. No Deno or Node APIs, so Vitest tests
 * it on Node and Deno runs it unchanged.
 *
 * Handlers take an `IncomingRequest` (a Web `Request` satisfies it) and
 * return an `HttpResult`, because the project's happy-dom test environment
 * replaces the Web `Request`/`Response` with browser versions that drop the
 * `Origin`, `Cookie` and `Set-Cookie` headers.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Structured logger. Never pass emails, tokens or other personal data. */
export interface Logger {
  error(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
}

export interface HeaderReader {
  get(name: string): string | null;
}

/** The parts of a Web `Request` the handlers read. */
export interface IncomingRequest {
  method: string;
  url: string;
  headers: HeaderReader;
  json(): Promise<unknown>;
}

/** A response as plain data; `toResponse` turns it into a Web `Response`. */
export interface HttpResult {
  status: number;
  headers: Array<[string, string]>;
  body: string | null;
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'Lax' | 'Strict';
  path: string;
  maxAge: number;
}

/**
 * Stable error codes returned as `{ "error": "<code>" }`. U2 maps each code to
 * a translated message with a next step, so codes never change meaning.
 */
export const ERROR_CODES = {
  invalidEmail: 'invalid_email',
  signinFailed: 'signin_failed',
  linkExpired: 'link_expired',
  signinUnavailable: 'signin_unavailable',
  sessionExpired: 'session_expired',
  forbiddenOrigin: 'forbidden_origin',
  methodNotAllowed: 'method_not_allowed',
  unauthorized: 'unauthorized',
  signalsUnavailable: 'signals_unavailable',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

const DEFAULT_RETURN_PATH = '/members/';
const RETURN_PATH_BASE = 'https://return-path.invalid';

/** Decodes a percent-encoded cookie value, keeping it as-is when malformed. */
function decodeCookieValue(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Parses a `Cookie` request header; pairs without a name are skipped. */
export function parseCookies(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    const name = separator > 0 ? part.slice(0, separator).trim() : '';
    if (name === '') continue;
    cookies.set(name, decodeCookieValue(part.slice(separator + 1).trim()));
  }
  return cookies;
}

/** Serialises one `Set-Cookie` value; the value is percent-encoded. */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Max-Age=${options.maxAge}`, `Path=${options.path}`];
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  parts.push(`SameSite=${options.sameSite}`);
  return parts.join('; ');
}

/**
 * Cross-site request check for state-changing calls: the browser's `Origin`
 * header must equal the site origin exactly. A missing or `null` Origin
 * fails, and an unset site origin never matches.
 */
export function hasAllowedOrigin(request: IncomingRequest, siteOrigin: string): boolean {
  if (siteOrigin === '') return false;
  return request.headers.get('Origin') === siteOrigin;
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Open-redirect guard: returns `raw` only when it is a path on this site
 * (starts with a single `/`, no backslash or control characters, and stays
 * on the same origin once resolved); otherwise the members' area.
 */
export function safeReturnPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return DEFAULT_RETURN_PATH;
  if (raw.includes('\\') || hasControlCharacter(raw)) return DEFAULT_RETURN_PATH;
  try {
    const url = new URL(raw, RETURN_PATH_BASE);
    if (url.origin !== RETURN_PATH_BASE) return DEFAULT_RETURN_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_RETURN_PATH;
  }
}

/** A JSON result that browsers and CloudFront must never cache. */
export function jsonResult(status: number, body: unknown, headers: Array<[string, string]> = []): HttpResult {
  return {
    status,
    headers: [['Content-Type', 'application/json; charset=utf-8'], ['Cache-Control', 'no-store'], ...headers],
    body: JSON.stringify(body),
  };
}

/** A JSON error result carrying one of the stable error codes. */
export function errorResult(status: number, code: ErrorCode, headers: Array<[string, string]> = []): HttpResult {
  return jsonResult(status, { error: code }, headers);
}

/** 405 for any method other than the one the function serves. */
export function methodNotAllowed(allowed: 'GET' | 'POST'): HttpResult {
  return errorResult(405, ERROR_CODES.methodNotAllowed, [['Allow', allowed]]);
}

/** One `Set-Cookie` header pair per cookie. */
export function setCookieHeaders(cookies: string[]): Array<[string, string]> {
  return cookies.map((cookie): [string, string] => ['Set-Cookie', cookie]);
}

/** The message of a caught value, for logs (never contains request data). */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** A logger writing one JSON line per event, tagged with the function name. */
export function createConsoleLogger(fn: string): Logger {
  const line = (level: string, message: string, fields: Record<string, unknown> = {}): string =>
    JSON.stringify({ level, fn, message, ...fields });
  return {
    error: (message, fields) => console.error(line('error', message, fields)),
    info: (message, fields) => console.info(line('info', message, fields)),
  };
}

/** Reads a secret from the environment, failing fast when it is unset or blank. */
export function requireEnv(getEnv: (name: string) => string | undefined, name: string): string {
  const value = getEnv(name);
  if (value === undefined || value.trim() === '') throw new Error(`Missing required secret ${name}`);
  return value;
}

/** Converts a result to a Web `Response`, keeping repeated `Set-Cookie` headers. */
export function toResponse(result: HttpResult): Response {
  const headers = new Headers();
  for (const [name, value] of result.headers) headers.append(name, value);
  return new Response(result.body, { status: result.status, headers });
}
