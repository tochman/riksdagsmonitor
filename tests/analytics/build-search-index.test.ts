/**
 * @module Tests/Analytics/BuildSearchIndex
 * @description The build step that writes `data/search-index.json` from the CIA CSV files
 * (U3, US2.4). Each test copies hand-built fixtures into its own temporary CIA directory.
 */
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  SEARCH_INDEX_SOURCES,
  main,
} from '../../scripts/build-search-index.js';
import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';
import { FIXTURE_DIR } from './fixture-loader.js';

let ciaDir: string;
let outFile: string;
let errors: string[];
let infos: string[];

const log = {
  info: (message: string): void => { infos.push(message); },
  error: (message: string): void => { errors.push(message); },
};

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'search-index-test-'));
  outFile = join(ciaDir, 'out', 'search-index.json');
  errors = [];
  infos = [];
  copyFileSync(join(FIXTURE_DIR, 'politicians.csv'), join(ciaDir, SEARCH_INDEX_SOURCES.members));
  copyFileSync(join(FIXTURE_DIR, 'ballots.csv'), join(ciaDir, SEARCH_INDEX_SOURCES.votes));
  copyFileSync(join(FIXTURE_DIR, 'committee-decisions.csv'), join(ciaDir, SEARCH_INDEX_SOURCES.documents));
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

function readIndex(): SearchIndexFile {
  return JSON.parse(readFileSync(outFile, 'utf8')) as SearchIndexFile;
}

describe('build-search-index', () => {
  it('reads the sources and writes the index with the expected entry counts', () => {
    expect(main({ ciaDir, outFile, log })).toBe(0);
    const index = readIndex();
    expect(index.version).toBe(1);
    expect(index.startDate).toBe('2018-09-24');
    expect(index.counts).toEqual({ member: 3, vote: 6, document: 3 });
    expect(index.entries).toHaveLength(12);
    expect(infos.join('\n')).toMatch(/3 members, 6 votes, 3 documents/);
    expect(errors).toEqual([]);
  });

  it('writes entries in the shared shape, with the member id keeping its leading zero', () => {
    main({ ciaDir, outFile, log });
    const { entries } = readIndex();
    expect(entries.find(e => e.id === 'member:0100000000002')).toEqual({
      id: 'member:0100000000002',
      kind: 'member',
      title: 'Bo Ågren (M)',
      url: 'https://data.riksdagen.se/personlista/?iid=0100000000002&utformat=html',
      terms: ['bo', 'ågren', 'm'],
      publishedOn: '2026-09-28',
    });
    expect(entries.find(e => e.id === 'document:HC01FiU23')).toEqual({
      id: 'document:HC01FiU23',
      kind: 'document',
      title: 'Riksbankens verksamhet och förvaltning 2024 (2024/25:FiU23)',
      url: 'https://data.riksdagen.se/dokument/HC01FiU23.html',
      terms: ['riksbankens', 'verksamhet', 'och', 'förvaltning', '2024', 'fiu23', '2024/25:fiu23'],
      publishedOn: '2025-03-10',
    });
    const vote = entries.find(e => e.id === 'vote:B-0005');
    expect(vote).toMatchObject({
      kind: 'vote',
      title: 'Riksbankens förvaltning (2024/25:FiU23)',
      url: 'https://data.riksdagen.se/votering/B-0005/html',
      publishedOn: '2025-03-12',
    });
    expect(vote?.terms).toEqual(expect.arrayContaining(['riksbankens', 'förvaltning', 'fiu23', '2024/25:fiu23']));
  });

  it('leaves out entries before the index start date', () => {
    main({ ciaDir, outFile, log });
    const ids = readIndex().entries.map(e => e.id);
    expect(ids).not.toContain('vote:B-0000');
    expect(ids).not.toContain('document:GY01UbU11');
    expect(ids).not.toContain('member:0100000000003');
    expect(ids).toContain('member:0100000000004');
  });

  it('exits non-zero, names the file and writes nothing when a source file is missing', () => {
    unlinkSync(join(ciaDir, SEARCH_INDEX_SOURCES.documents));
    expect(main({ ciaDir, outFile, log })).toBe(1);
    expect(errors.join('\n')).toContain(SEARCH_INDEX_SOURCES.documents);
    expect(existsSync(outFile)).toBe(false);
  });

  it('exits non-zero, names the file and writes nothing when a source yields zero valid rows', () => {
    writeFileSync(
      join(ciaDir, SEARCH_INDEX_SOURCES.members),
      'person_id,first_name,last_name,party,last_assignment_date,active\n,No,Id,C,2022-09-26,f\n',
      'utf8',
    );
    expect(main({ ciaDir, outFile, log })).toBe(1);
    expect(errors.join('\n')).toContain(SEARCH_INDEX_SOURCES.members);
    expect(errors.join('\n')).toMatch(/no valid rows/);
    expect(existsSync(outFile)).toBe(false);
  });

  it('exits non-zero and names the file when a source cannot be parsed as CSV', () => {
    writeFileSync(join(ciaDir, SEARCH_INDEX_SOURCES.votes), 'ballot_id,title\n"B-1,unclosed quote\nB-2,x\n', 'utf8');
    expect(main({ ciaDir, outFile, log })).toBe(1);
    expect(errors.join('\n')).toMatch(new RegExp(`${SEARCH_INDEX_SOURCES.votes}: could not be read`));
    expect(existsSync(outFile)).toBe(false);
  });

  it('reports to the console when no logger is given', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    unlinkSync(join(ciaDir, SEARCH_INDEX_SOURCES.members));
    expect(main({ ciaDir, outFile })).toBe(1);
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining(SEARCH_INDEX_SOURCES.members));
  });

  it('exits non-zero when every row is older than the start date, rather than publish an empty kind', () => {
    writeFileSync(
      join(ciaDir, SEARCH_INDEX_SOURCES.documents),
      readFileSync(join(FIXTURE_DIR, 'committee-decisions.csv'), 'utf8')
        .split('\n')
        .filter(line => !line.includes(',2024/25,'))
        .join('\n'),
      'utf8',
    );
    expect(main({ ciaDir, outFile, log })).toBe(1);
    expect(errors.join('\n')).toContain(SEARCH_INDEX_SOURCES.documents);
    expect(existsSync(outFile)).toBe(false);
  });
});
