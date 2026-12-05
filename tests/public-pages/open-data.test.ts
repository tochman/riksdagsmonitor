/**
 * @module Tests/PublicPages/OpenData
 * @description The open-data file list (U4, US2.4: AC2.4.1).
 */
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import { OpenDataError, formatFileSize, listOpenDataFiles } from '../../scripts/generate-content-pages/open-data.js';
import { fixturePath } from './fixtures.js';

describe('listOpenDataFiles', () => {
  it('lists every CSV under the folder, subfolders included, with its size and link', () => {
    const files = listOpenDataFiles(fixturePath('cia-data'), { hrefBase: '../cia-data/' });
    expect(files.map((f) => f.path)).toEqual(['party/distribution_party_momentum.csv', 'view_riksdagen_party_summary_sample.csv']);
    expect(files[1]).toMatchObject({ sizeBytes: 18, href: '../cia-data/view_riksdagen_party_summary_sample.csv' });
  });

  it('titles a file from the data manifest, or else from its name', () => {
    const files = listOpenDataFiles(fixturePath('cia-data'), { hrefBase: '/cia-data/' });
    expect(files[0]!.title).toBe('Current party momentum indicators');
    expect(files[1]!.title).toBe('Party summary sample');
  });

  it('fails with the path named when the folder is missing', () => {
    const missing = join(fixturePath('cia-data'), 'nope');
    expect(() => listOpenDataFiles(missing, { hrefBase: '/' })).toThrow(OpenDataError);
    expect(() => listOpenDataFiles(missing, { hrefBase: '/' })).toThrow(missing);
  });
});

describe('formatFileSize', () => {
  it('gives bytes, kB and MB with one decimal at most', () => {
    expect(formatFileSize(18)).toBe('18 B');
    expect(formatFileSize(15_360)).toBe('15 kB');
    expect(formatFileSize(1_572_864)).toBe('1.5 MB');
  });
});
