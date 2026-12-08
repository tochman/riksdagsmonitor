/**
 * @module tests/supabase/members/paths
 * @description The members' file allow-list (unit U8, AC8.4.1): only the
 * forecasts file, the voting-history index and one history per numeric
 * member id can be asked for. Traversal (`..`, encoded or not), absolute
 * paths, other prefixes, per-account files and the empty path are refused.
 */

import { describe, expect, it } from 'vitest';

import { MEMBERS_PATHS, historyPath, parseMembersPath } from '../../../supabase/functions/_shared/members/paths.js';

describe('parseMembersPath', () => {
  it('accepts the forecasts file and the voting-history index', () => {
    expect(parseMembersPath('forecasts.json')).toBe(MEMBERS_PATHS.forecasts);
    expect(parseMembersPath('voting-history/index.json')).toBe(MEMBERS_PATHS.historyIndex);
  });

  it("accepts one member's history by numeric id", () => {
    expect(parseMembersPath('voting-history/0999000000001.json')).toBe('voting-history/0999000000001.json');
    expect(historyPath('0999000000001')).toBe('voting-history/0999000000001.json');
  });

  it('refuses traversal, encoded or not', () => {
    for (const raw of ['..', '../forecasts.json', 'voting-history/../forecasts.json', 'voting-history/..%2findex.json', '%2e%2e/forecasts.json', 'voting-history/%2e%2e.json']) {
      expect(parseMembersPath(raw), raw).toBeNull();
    }
  });

  it('refuses absolute paths and backslashes', () => {
    for (const raw of ['/forecasts.json', '//forecasts.json', 'voting-history\\1.json', 'https://example.org/forecasts.json']) {
      expect(parseMembersPath(raw), raw).toBeNull();
    }
  });

  it('refuses other prefixes, names and per-account files', () => {
    for (const raw of ['accounts/acct-1/data.json', 'other/forecasts.json', 'voting-history/abc.json', 'voting-history/1.json/x', 'forecasts.json.bak', 'Forecasts.json', 'voting-history/123456789012345678901.json']) {
      expect(parseMembersPath(raw), raw).toBeNull();
    }
  });

  it('refuses the empty or missing path', () => {
    expect(parseMembersPath('')).toBeNull();
    expect(parseMembersPath(null)).toBeNull();
    expect(() => historyPath('../1')).toThrow();
  });
});
