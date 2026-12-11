/**
 * @file tests/public-pages/dashboard-access-policy.test.ts
 * @description The one dashboard access list (US-0405 U6, ADR-002): 4 free
 * and 10 subscriber dashboards, a lookup that fails loudly on an unknown
 * slug, parity with the CSV contract registry and with the dashboards
 * `main.ts` loads, no data files in the list, and no way to change a tier
 * at runtime.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { CSV_CONTRACTS } from '../../src/browser/cia/csv-contracts.js';
import { DASHBOARD_ACCESS, NON_DASHBOARD_CONTRACT_SLUGS, PROFILE_ACCESS, tierOf } from '../../src/browser/dashboards/access-policy.js';
import { REPO_ROOT } from './fixtures.js';

const FREE = ['attendance', 'close-votes', 'government-alignment', 'committee-workload'];
const SUBSCRIBERS = [
  'parties',
  'coalitions',
  'committees',
  'ministers',
  'politician',
  'election-cycle',
  'pre-election',
  'seasonal-patterns',
  'anomaly-detection',
  'risk',
];

function slugsOf(tier: 'free' | 'subscribers'): string[] {
  return DASHBOARD_ACCESS.filter((entry) => entry.tier === tier).map((entry) => entry.slug);
}

describe('dashboard access list (ADR-002)', () => {
  it('lists exactly 14 dashboards: 4 free and 10 for subscribers', () => {
    expect(DASHBOARD_ACCESS).toHaveLength(14);
    expect(slugsOf('free').sort()).toEqual([...FREE].sort());
    expect(slugsOf('subscribers').sort()).toEqual([...SUBSCRIBERS].sort());
    expect(new Set(DASHBOARD_ACCESS.map((entry) => entry.slug)).size).toBe(14);
  });

  it('tierOf returns the tier, and throws naming an unknown slug', () => {
    expect(tierOf('attendance')).toBe('free');
    expect(tierOf('parties')).toBe('subscribers');
    expect(tierOf('politician')).toBe('subscribers');
    expect(() => tierOf('no-such-dashboard')).toThrow(/no-such-dashboard/);
    expect(() => tierOf('')).toThrow();
  });

  it('every dashboard slug in csv-contracts.ts is in the list, except the named non-dashboard slugs', () => {
    expect(NON_DASHBOARD_CONTRACT_SLUGS).toEqual(['cia-hub']);
    const listed = new Set(DASHBOARD_ACCESS.map((entry) => entry.slug));
    const contractSlugs = new Set(CSV_CONTRACTS.map((contract) => contract.dashboard));
    const missing = [...contractSlugs].filter((slug) => !listed.has(slug) && !NON_DASHBOARD_CONTRACT_SLUGS.includes(slug));
    expect(missing).toEqual([]);
    for (const slug of NON_DASHBOARD_CONTRACT_SLUGS) expect(listed.has(slug), slug).toBe(false);
  });

  it('every dashboard in the list is one main.ts lazy-loads, by its container id', () => {
    const main = readFileSync(join(REPO_ROOT, 'src', 'browser', 'main.ts'), 'utf8');
    const block = main.slice(main.indexOf('const LAZY_DASHBOARDS'), main.indexOf('];', main.indexOf('const LAZY_DASHBOARDS')));
    const containerIds = new Set([...block.matchAll(/containerId:\s*'([^']+)'/g)].map((match) => match[1]));
    expect(containerIds.size).toBeGreaterThan(0);
    expect(DASHBOARD_ACCESS.length).toBeGreaterThan(0);
    for (const entry of DASHBOARD_ACCESS) expect(containerIds.has(entry.containerId), entry.slug).toBe(true);
  });

  // US-0106 U2: the profile kinds sit beside the dashboards, not among them.
  it('lists the profile kinds beside the dashboards, for subscribers, in a container main.ts lazy-loads', () => {
    expect(PROFILE_ACCESS.map((entry) => entry.slug)).toEqual(['profile-member', 'profile-minister']);
    expect(PROFILE_ACCESS.every((entry) => entry.tier === 'subscribers')).toBe(true);
    const dashboards = new Set(DASHBOARD_ACCESS.map((entry) => entry.slug));
    for (const entry of PROFILE_ACCESS) expect(dashboards.has(entry.slug), entry.slug).toBe(false);
    const main = readFileSync(join(REPO_ROOT, 'src', 'browser', 'main.ts'), 'utf8');
    const block = main.slice(main.indexOf('const LAZY_DASHBOARDS'), main.indexOf('];', main.indexOf('const LAZY_DASHBOARDS')));
    for (const entry of PROFILE_ACCESS) expect(block).toContain(`containerId: '${entry.containerId}'`);
    expect(JSON.stringify(PROFILE_ACCESS)).not.toMatch(/\.csv|cia-data|\.json|\//i);
  });

  it('names no data file and no CSV path', () => {
    expect(DASHBOARD_ACCESS.length).toBeGreaterThan(0);
    const text = JSON.stringify(DASHBOARD_ACCESS);
    expect(text).not.toMatch(/\.csv|cia-data|\.json|\//i);
    for (const entry of DASHBOARD_ACCESS) expect(Object.keys(entry).sort()).toEqual(['containerId', 'slug', 'tier']);
  });

  it('is frozen, so no code can change a tier at runtime', () => {
    expect(Object.isFrozen(DASHBOARD_ACCESS)).toBe(true);
    for (const entry of DASHBOARD_ACCESS) expect(Object.isFrozen(entry), entry.slug).toBe(true);
    const parties = DASHBOARD_ACCESS.find((entry) => entry.slug === 'parties') as { tier: string };
    expect(() => {
      parties.tier = 'free';
    }).toThrow(TypeError);
    expect(tierOf('parties')).toBe('subscribers');
  });
});
