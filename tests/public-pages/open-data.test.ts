/**
 * @module Tests/PublicPages/OpenData
 * @description The open-data file list (U4, US2.4: AC2.4.1), and since
 * US-0405 U8 its entries (`OpenDataEntry`: format, build date, licence and
 * source credit, ADR-005, `A-OpenData`).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import {
  CIA_SOURCE_CREDIT,
  OpenDataError,
  RIKSDAGEN_OPEN_DATA_TERMS_URL,
  formatFileSize,
  listOpenDataFiles,
} from '../../scripts/generate-content-pages/open-data.js';
import { CSV_CONTRACTS } from '../../src/browser/cia/csv-contracts.js';
import { tierOf } from '../../src/browser/dashboards/access-policy.js';
import { REPO_ROOT, fixturePath, tempDir } from './fixtures.js';

const BUILD_DATE = '2026-12-06';
const OPTS = { hrefBase: '../cia-data/', buildDate: BUILD_DATE } as const;

describe('listOpenDataFiles', () => {
  it('lists every CSV under the folder, subfolders included, with its size and link', () => {
    const files = listOpenDataFiles(fixturePath('cia-data'), OPTS);
    expect(files.map((f) => f.path)).toEqual(['party/distribution_party_momentum.csv', 'view_riksdagen_party_summary_sample.csv']);
    expect(files[1]).toMatchObject({ sizeBytes: 18, href: '../cia-data/view_riksdagen_party_summary_sample.csv' });
  });

  it('titles a file from the data manifest, or else from its name', () => {
    const files = listOpenDataFiles(fixturePath('cia-data'), { ...OPTS, hrefBase: '/cia-data/' });
    expect(files[0]!.title).toBe('Current party momentum indicators');
    expect(files[1]!.title).toBe('Party summary sample');
  });

  it('fails with the path named when the folder is missing', () => {
    const missing = join(fixturePath('cia-data'), 'nope');
    expect(() => listOpenDataFiles(missing, OPTS)).toThrow(OpenDataError);
    expect(() => listOpenDataFiles(missing, OPTS)).toThrow(missing);
  });
});

describe('OpenDataEntry (US-0405 U8, ADR-005, A-OpenData)', () => {
  it('gives each entry its path, title, format, size and build date', () => {
    const [entry] = listOpenDataFiles(fixturePath('cia-data'), OPTS);
    expect(entry).toMatchObject({
      path: 'party/distribution_party_momentum.csv',
      title: 'Current party momentum indicators',
      format: 'CSV',
      builtAt: BUILD_DATE,
    });
    expect(entry!.sizeBytes).toBeGreaterThan(0);
  });

  it('takes the build date from the caller, so the same input gives the same list', () => {
    const first = listOpenDataFiles(fixturePath('cia-data'), OPTS);
    const again = listOpenDataFiles(fixturePath('cia-data'), OPTS);
    expect(again).toEqual(first);
    const later = listOpenDataFiles(fixturePath('cia-data'), { ...OPTS, buildDate: '2027-01-02' });
    expect(later.every((f) => f.builtAt === '2027-01-02')).toBe(true);
    expect(() => listOpenDataFiles(fixturePath('cia-data'), { ...OPTS, buildDate: '6 Dec 2026' })).toThrow(OpenDataError);
  });

  it('lists every CSV, the subscriber dashboards\' files included (ADR-005)', () => {
    const fixture = listOpenDataFiles(fixturePath('cia-data'), OPTS).map((f) => f.path);
    // party/distribution_party_momentum.csv feeds the Parties dashboard, which is for subscribers.
    expect(tierOf('parties')).toBe('subscribers');
    expect(fixture).toContain('party/distribution_party_momentum.csv');

    const real = new Set(listOpenDataFiles(join(REPO_ROOT, 'cia-data'), OPTS).map((f) => `/cia-data/${f.path}`));
    const subscriberFiles = CSV_CONTRACTS
      .filter((c) => c.dashboard !== 'cia-hub' && tierOf(c.dashboard) === 'subscribers')
      .filter((c) => existsSync(join(REPO_ROOT, c.path.slice(1))))
      .map((c) => c.path);
    expect(subscriberFiles.length).toBeGreaterThan(0);
    expect(subscriberFiles.filter((p) => !real.has(p))).toEqual([]);
  });

  it('gives every entry the Riksdag open data terms as licence and the CIA project as source', () => {
    const files = listOpenDataFiles(fixturePath('cia-data'), OPTS);
    expect(RIKSDAGEN_OPEN_DATA_TERMS_URL).toBe('https://www.riksdagen.se/sv/dokument-och-lagar/riksdagens-oppna-data/');
    expect(CIA_SOURCE_CREDIT.name).toMatch(/Citizen Intelligence Agency/);
    expect(CIA_SOURCE_CREDIT.url).toBe('https://github.com/Hack23/cia');
    for (const f of files) {
      expect(f.licenceUrl).toBe(RIKSDAGEN_OPEN_DATA_TERMS_URL);
      expect(f.sourceCredit).toEqual(CIA_SOURCE_CREDIT);
    }
  });

  it('titles a file missing from the manifest from its file name, as before', () => {
    const entry = listOpenDataFiles(fixturePath('cia-data'), OPTS).find((f) => f.path === 'view_riksdagen_party_summary_sample.csv');
    expect(entry).toMatchObject({ title: 'Party summary sample', format: 'CSV', builtAt: BUILD_DATE });
  });

  it('throws for a folder with no CSV instead of writing an empty table', () => {
    const empty = tempDir('open-data-empty');
    expect(() => listOpenDataFiles(empty, OPTS)).toThrow(OpenDataError);
    expect(() => listOpenDataFiles(empty, OPTS)).toThrow(/no CSV/i);
  });
});

describe('formatFileSize', () => {
  it('gives bytes, kB and MB with one decimal at most', () => {
    expect(formatFileSize(18)).toBe('18 B');
    expect(formatFileSize(15_360)).toBe('15 kB');
    expect(formatFileSize(1_572_864)).toBe('1.5 MB');
  });
});
