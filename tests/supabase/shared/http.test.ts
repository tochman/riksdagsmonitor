/**
 * @module tests/supabase/shared/http
 * @description Unit tests for the runtime-neutral HTTP helpers shared by the
 * Edge Functions: cookies, the `Origin` check, the safe return path and the
 * result-to-Response conversion (NFR5).
 */

import { describe, it, expect, vi } from 'vitest';
import {
  createConsoleLogger,
  hasAllowedOrigin,
  requireEnv,
  jsonResult,
  parseCookies,
  safeReturnPath,
  serializeCookie,
  toResponse,
  type IncomingRequest,
} from '../../../supabase/functions/_shared/http.js';

const SITE_ORIGIN = 'https://riksdagsmonitor.com';

/**
 * Builds a request with plain headers. The project's happy-dom test
 * environment replaces the Web `Request`, which drops the forbidden `Origin`
 * and `Cookie` headers, so the tests use the structural request type.
 */
function requestWith(headers: Record<string, string>): IncomingRequest {
  const lower = new Map(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    method: 'POST',
    url: `${SITE_ORIGIN}/api/auth-sign-in`,
    headers: { get: (name: string) => lower.get(name.toLowerCase()) ?? null },
    json: async () => ({}),
  };
}

describe('cookies', () => {
  it('round-trips a value through serializeCookie and parseCookies', () => {
    const header = serializeCookie('rm_access', 'a.b=c;d', {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 3600,
    });
    expect(header).toBe('rm_access=a.b%3Dc%3Bd; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax');
    const nameValue = header.split('; ')[0];
    expect(parseCookies(nameValue).get('rm_access')).toBe('a.b=c;d');
  });

  it('parses a Cookie header with spaces, a missing header and malformed pairs', () => {
    const cookies = parseCookies(' theme=dark ;rm_access=access-token-1; junk; rm_refresh=refresh-token-1==; =x');
    expect(cookies.get('theme')).toBe('dark');
    expect(cookies.get('rm_access')).toBe('access-token-1');
    expect(cookies.get('rm_refresh')).toBe('refresh-token-1==');
    expect(cookies.has('junk')).toBe(false);
    expect(cookies.has('')).toBe(false);
    expect(parseCookies(null).size).toBe(0);
    expect(parseCookies('bad=%E0%A4%A').get('bad')).toBe('%E0%A4%A');
  });
});

describe('hasAllowedOrigin', () => {
  it('accepts a request whose Origin is the site origin', () => {
    expect(hasAllowedOrigin(requestWith({ Origin: SITE_ORIGIN }), SITE_ORIGIN)).toBe(true);
  });

  it('rejects a foreign, missing, "null" or look-alike Origin', () => {
    expect(hasAllowedOrigin(requestWith({ Origin: 'https://evil.com' }), SITE_ORIGIN)).toBe(false);
    expect(hasAllowedOrigin(requestWith({}), SITE_ORIGIN)).toBe(false);
    expect(hasAllowedOrigin(requestWith({ Origin: 'null' }), SITE_ORIGIN)).toBe(false);
    expect(hasAllowedOrigin(requestWith({ Origin: `${SITE_ORIGIN}.evil.com` }), SITE_ORIGIN)).toBe(false);
    expect(hasAllowedOrigin(requestWith({ Origin: SITE_ORIGIN }), '')).toBe(false);
  });
});

describe('safeReturnPath', () => {
  it('accepts same-site relative paths, keeping the query and fragment', () => {
    expect(safeReturnPath('/members/')).toBe('/members/');
    expect(safeReturnPath('/sv/members/briefing.html?week=49#top')).toBe('/sv/members/briefing.html?week=49#top');
  });

  it('rejects other sites, protocol-relative and backslash paths and empty input', () => {
    for (const unsafe of ['//evil.com', 'https://evil.com', '/\\evil', '', 'members/', '/\tevil', 'javascript:alert(1)']) {
      expect(safeReturnPath(unsafe)).toBe('/members/');
    }
    expect(safeReturnPath(null)).toBe('/members/');
    expect(safeReturnPath(undefined)).toBe('/members/');
  });
});

describe('results', () => {
  it('builds a JSON result that is never cached and converts it to a Response', async () => {
    const result = jsonResult(202, { status: 'sent' }, [['Set-Cookie', 'a=1']]);
    expect(result.status).toBe(202);
    expect(result.body).toBe('{"status":"sent"}');
    expect(result.headers).toEqual([
      ['Content-Type', 'application/json; charset=utf-8'],
      ['Cache-Control', 'no-store'],
      ['Set-Cookie', 'a=1'],
    ]);

    const response = toResponse(result);
    expect(response.status).toBe(202);
    expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(await response.json()).toEqual({ status: 'sent' });

    const empty = toResponse({ status: 204, headers: [], body: null });
    expect(empty.status).toBe(204);
    expect(await empty.text()).toBe('');
  });
});

describe('entry-point helpers', () => {
  it('logs structured JSON lines at error and info level', () => {
    const logger = createConsoleLogger('auth-sign-in');
    logger.error('signal_store_failed', { kind: 'sign_in' });
    logger.info('started');
    expect(JSON.parse(String(vi.mocked(console.error).mock.calls[0][0]))).toEqual({
      level: 'error', fn: 'auth-sign-in', message: 'signal_store_failed', kind: 'sign_in',
    });
    expect(JSON.parse(String(vi.mocked(console.info).mock.calls[0][0]))).toEqual({
      level: 'info', fn: 'auth-sign-in', message: 'started',
    });
  });

  it('reads a required environment value and fails fast when it is missing or blank', () => {
    const env = new Map([['SITE_ORIGIN', 'https://riksdagsmonitor.com'], ['BLANK', '  ']]);
    const getEnv = (name: string) => env.get(name);
    expect(requireEnv(getEnv, 'SITE_ORIGIN')).toBe('https://riksdagsmonitor.com');
    expect(() => requireEnv(getEnv, 'OPS_HEALTH_TOKEN')).toThrow('Missing required secret OPS_HEALTH_TOKEN');
    expect(() => requireEnv(getEnv, 'BLANK')).toThrow('Missing required secret BLANK');
  });
});
