/**
 * @module Tests/PublicPages/CliRunners
 * @description The prebuild runners of the three U4 generators: each
 * returns 0 and writes its pages on good input, and returns 1 with the
 * reason on stderr when an input is missing, so the prebuild stops instead
 * of shipping half-written pages. They write into temporary folders.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runGenerateContentPages } from '../../scripts/generate-content-pages/cli.js';
import { HOME_END, HOME_START } from '../../scripts/generate-homepage/render.js';
import { runGenerateHomepage } from '../../scripts/generate-homepage/cli.js';
import { runGenerateLearn } from '../../scripts/generate-learn/cli.js';
import { fixturePath, tempDir } from './fixtures.js';

let log: ReturnType<typeof vi.spyOn>;
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); });

describe('runGenerateContentPages', () => {
  it('writes the privacy, open-data, Subscribe, account, sign-in, members and profile pages and returns 0', () => {
    const outDir = tempDir('cli-content');
    expect(runGenerateContentPages({ outDir, dataDir: fixturePath('cia-data'), profilesDir: fixturePath('profiles') })).toBe(0);
    expect(existsSync(join(outDir, 'privacy_sv.html'))).toBe(true);
    expect(existsSync(join(outDir, 'open-data', 'index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'subscribe', 'index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'account', 'index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'sign-in', 'index.html'))).toBe(true);
    for (const page of ['', 'voting-history', 'forecasts', 'briefings', 'saved-searches']) {
      expect(existsSync(join(outDir, 'members', page, 'index.html'))).toBe(true);
    }
    // US-0106 U2: the 3 fixture profile pages (2 members, 1 minister) join the 11.
    expect(existsSync(join(outDir, 'profiles', 'members', '0100000000801.html'))).toBe(true);
    expect(existsSync(join(outDir, 'profiles', 'ministers', '0100000000301.html'))).toBe(true);
    expect(log.mock.calls.map((call: readonly unknown[]) => String(call[0]))).toContain('Wrote 3 profile pages (2 members, 1 ministers)');
    expect(String(log.mock.calls.at(-1)?.[0])).toContain('wrote 14 pages');
  });

  it('returns 1 and names the file when the profile index is missing', () => {
    expect(runGenerateContentPages({ outDir: tempDir('cli-content'), dataDir: fixturePath('cia-data'), profilesDir: fixturePath('no-such-profiles') })).toBe(1);
    expect(String(error.mock.calls[0]?.[0])).toContain('profile-index.csv');
  });

  it('returns 1 and names the folder when the data folder is missing', () => {
    expect(runGenerateContentPages({ outDir: tempDir('cli-content'), dataDir: fixturePath('no-such-folder') })).toBe(1);
    expect(String(error.mock.calls[0]?.[0])).toContain('no-such-folder');
  });
});

describe('runGenerateLearn', () => {
  it('writes eleven pages, warns that the export has no votes this term, and returns 0', () => {
    const outDir = tempDir('cli-learn');
    expect(runGenerateLearn('2026-12-05', { contentDir: fixturePath('learn'), ballotCsv: fixturePath('ballot-party-rows.csv'), outDir })).toBe(0);
    expect(existsSync(join(outDir, 'index.html'))).toBe(true);
    expect(String(log.mock.calls[0]?.[0])).toContain('wrote 11 pages');
    expect(String(warn.mock.calls[0]?.[0])).toContain('2025-02-26');
  });

  it('returns 1 when the lesson files cannot be read', () => {
    expect(runGenerateLearn('2026-12-05', { contentDir: fixturePath('no-such-folder'), ballotCsv: fixturePath('ballot-party-rows.csv'), outDir: tempDir('cli-learn') })).toBe(1);
    expect(String(error.mock.calls[0]?.[0])).toMatch(/Cannot read the en lessons/);
  });
});

describe('runGenerateHomepage', () => {
  function indexWithMarkers(): string {
    const file = join(tempDir('cli-home'), 'index.html');
    writeFileSync(file, `<!DOCTYPE html><html><body><header>frame</header>\n${HOME_START}\n<main></main>\n${HOME_END}\n<footer>frame</footer></body></html>`);
    return file;
  }
  const paths = (index: string): Parameters<typeof runGenerateHomepage>[1] => ({
    index,
    partySummary: fixturePath('party-summary.csv'),
    ballots: fixturePath('ballot-party-rows.csv'),
    news: fixturePath('news'),
  });

  it('writes the homepage, labels the term from the newest vote, and returns 0', () => {
    const index = indexWithMarkers();
    expect(runGenerateHomepage('2026-06-12', paths(index))).toBe(0);
    const html = readFileSync(index, 'utf8');
    expect(html).toContain('data-rm-home');
    expect(html).toContain('2022–2026');
    expect(String(log.mock.calls.at(-1)?.[0])).toMatch(/wrote index\.html \(\d+ seats filled/);
  });

  it('warns, names the excess and still writes the homepage when the seat data adds up to more than 349', () => {
    const index = indexWithMarkers();
    const summary = join(tempDir('cli-home-seats'), 'party-summary.csv');
    writeFileSync(summary, 'party,total_active_parliament\nS,200\nM,151\n');
    expect(runGenerateHomepage('2026-06-12', { index, partySummary: summary, ballots: fixturePath('ballot-party-rows.csv'), news: fixturePath('news') })).toBe(0);
    expect(readFileSync(index, 'utf8')).toContain('data-rm-home');
    expect(String(warn.mock.calls.at(-1)?.[0])).toBe('generate-homepage: the seat data adds up to 351 seats, 2 more than the 349 seats of the Riksdag; drawn as given');
  });

  it('returns 1 when the page has no markers', () => {
    const index = indexWithMarkers();
    writeFileSync(index, '<!DOCTYPE html><html><body><main></main></body></html>');
    expect(runGenerateHomepage('2026-06-12', paths(index))).toBe(1);
    expect(String(error.mock.calls[0]?.[0])).toContain('markers');
  });
});
