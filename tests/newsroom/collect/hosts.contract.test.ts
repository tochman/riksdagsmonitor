/**
 * @module tests/newsroom/collect/hosts.contract.test
 * @description Every address collect's clients use is on the allow-list
 * (US-0207, U2: NFR4.6, security-design §3): the MCP address, the IMF and SCB
 * defaults, the Riksbank page, which also passes the Riksbank target check,
 * and the val.se addresses. The MCP address is `https:`.
 */

import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DEFAULT_DATAMAPPER_BASE_URL, DEFAULT_SDMX_BASE_URL } from '../../../scripts/imf/config/defaults.js';
import { DIRECT_MCP_SERVER_URL } from '../../../scripts/mcp-client/index.js';
import { assertRiksbankFetchTarget } from '../../../scripts/riksbank-fetch.js';
import { MCP_URL, RIKSBANK_URL, SCB_MCP_URL } from '../../../scripts/newsroom/collect/clients.js';
import { VALSE_URLS } from '../../../scripts/newsroom/collect/election-sources.js';
import { ALLOWED_HOSTS, isAllowedUrl } from '../../../scripts/newsroom/collect/hosts.js';

describe('client addresses (NFR4.6)', () => {
  it('builds the MCP client with the fixed https address, never the gateway', () => {
    expect(MCP_URL).toBe(DIRECT_MCP_SERVER_URL);
    expect(new URL(MCP_URL).protocol).toBe('https:');
    expect(isAllowedUrl(MCP_URL)).toBe(true);
  });

  it('allows the IMF default addresses', () => {
    expect(isAllowedUrl(DEFAULT_DATAMAPPER_BASE_URL)).toBe(true);
    expect(isAllowedUrl(DEFAULT_SDMX_BASE_URL)).toBe(true);
  });

  it('allows the SCB direct address, which is the one the SCB client falls back to', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'scripts/scb-client.ts'), 'utf8');
    const direct = /const DIRECT_SCB_SERVER_URL = '([^']+)'/.exec(source)?.[1];
    expect(direct).toBe(SCB_MCP_URL);
    expect(isAllowedUrl(SCB_MCP_URL)).toBe(true);
  });

  it('allows the Riksbank page, which also passes the Riksbank target check', () => {
    expect(() => assertRiksbankFetchTarget(RIKSBANK_URL)).not.toThrow();
    expect(isAllowedUrl(RIKSBANK_URL)).toBe(true);
    expect(ALLOWED_HOSTS).toEqual(expect.arrayContaining(['www.riksbank.se', 'riksbank.se']));
  });

  it('allows every configured val.se address, and at most 3 are configured', () => {
    expect(VALSE_URLS.length).toBeLessThanOrEqual(3);
    for (const url of VALSE_URLS) expect(isAllowedUrl(url)).toBe(true);
  });

  it('refuses http and hosts that only end with an allowed name', () => {
    expect(isAllowedUrl('http://www.imf.org/')).toBe(false);
    expect(isAllowedUrl('https://www.imf.org.evil.example/')).toBe(false);
    expect(isAllowedUrl('https://evilriksbank.se/')).toBe(false);
  });
});
