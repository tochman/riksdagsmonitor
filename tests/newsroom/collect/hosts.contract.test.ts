/**
 * @module tests/newsroom/collect/hosts.contract.test
 * @description Every address collect's clients use is on the allow-list
 * (US-0207, U2: NFR4.6, security-design §3): the MCP address, the IMF and SCB
 * defaults, the Riksbank's data service and the val.se addresses. The MCP address is `https:`.
 */

import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import { DEFAULT_DATAMAPPER_BASE_URL, DEFAULT_SDMX_BASE_URL } from '../../../scripts/imf/config/defaults.js';
import { DIRECT_MCP_SERVER_URL } from '../../../scripts/mcp-client/index.js';
import { MCP_URL, RIKSBANK_API_URL } from '../../../scripts/newsroom/collect/clients.js';
import { EUROPE_MCP_URL } from '../../../scripts/newsroom/collect/europe.js';
import { VALSE_URLS } from '../../../scripts/newsroom/collect/election-sources.js';
import { ALLOWED_HOSTS, isAllowedUrl } from '../../../scripts/newsroom/collect/hosts.js';
import { SCB_MCP_URL } from '../../../scripts/newsroom/collect/scb.js';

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

  it('allows the addresses of our own two servers, in the same project as the site uses', () => {
    const project = /https:\/\/([a-z]+\.supabase\.co)\//.exec(fs.readFileSync('netlify.toml', 'utf8'))?.[1];
    for (const url of [SCB_MCP_URL, EUROPE_MCP_URL]) {
      expect(isAllowedUrl(url)).toBe(true);
      expect(new URL(url).host).toBe(project);
    }
  });

  it('allows the data service of the Riksbank, and not its site, which collect does not read', () => {
    expect(isAllowedUrl(RIKSBANK_API_URL)).toBe(true);
    expect(ALLOWED_HOSTS.filter((host) => host.endsWith('riksbank.se'))).toEqual(['api.riksbank.se']);
  });

  it('allows every configured val.se address, and 1 to 3 are configured', () => {
    expect(VALSE_URLS.length).toBeGreaterThan(0);
    expect(VALSE_URLS.length).toBeLessThanOrEqual(3);
    for (const url of VALSE_URLS) expect(isAllowedUrl(url)).toBe(true);
  });

  it('refuses http and hosts that only end with an allowed name', () => {
    expect(isAllowedUrl('http://www.imf.org/')).toBe(false);
    expect(isAllowedUrl('https://www.imf.org.evil.example/')).toBe(false);
    expect(isAllowedUrl('https://evilriksbank.se/')).toBe(false);
  });
});
