/**
 * @file tests/dashboard-summaries/build-script.test.ts
 * @description The prebuild step that writes `cia-data/summaries/*.csv` (U5,
 * Step 17a). Each test copies U3's fixtures into its own temporary CIA
 * directory. A missing or unreadable source fails the step with the file
 * named, and nothing is written, so a broken data refresh never publishes an
 * empty or partial summary.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES,
  SUMMARY_OUTPUTS,
  main,
} from '../../scripts/build-dashboard-summaries.js';

const FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'analytics');

let ciaDir: string;
let outDir: string;
let infos: string[];
let errors: string[];
const log = {
  info: (message: string): void => { infos.push(message); },
  error: (message: string): void => { errors.push(message); },
};

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'dashboard-summaries-test-'));
  outDir = join(ciaDir, 'summaries');
  infos = [];
  errors = [];
  copyFileSync(join(FIXTURES, 'ballots.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots));
  copyFileSync(join(FIXTURES, 'government-roles.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles));
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('build-dashboard-summaries', () => {
  it('writes one summary per view, each with a header and rows, and reports their sizes', () => {
    expect(main({ ciaDir, outDir, log })).toBe(0);
    expect(Object.values(SUMMARY_OUTPUTS).sort()).toEqual(['attendance.csv', 'close-votes.csv', 'government-alignment.csv']);
    for (const file of Object.values(SUMMARY_OUTPUTS)) {
      const csv = readFileSync(join(outDir, file), 'utf8');
      expect(csv.split('\n').filter(Boolean).length, file).toBeGreaterThan(1);
      expect(infos.join('\n')).toContain(file);
    }
    expect(errors).toEqual([]);
  });

  it('fails with the file named and writes nothing when a source is missing', () => {
    unlinkSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles));
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES.roles);
    expect(existsSync(outDir)).toBe(false);
  });

  it('fails with the file named when a source has no readable rows', () => {
    writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots), 'embedded_id_party,ballot_id\n,\n', 'utf8');
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES.ballots);
    expect(existsSync(outDir)).toBe(false);
  });

  it('fails with the file named when a source cannot be read', () => {
    const roles = join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles);
    unlinkSync(roles);
    mkdirSync(roles);
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toMatch(new RegExp(`${DASHBOARD_SUMMARY_SOURCES.roles}: could not be read`));
    expect(existsSync(outDir)).toBe(false);
  });

  it('fails, writing nothing, when the votes fall in no session a summary can use', () => {
    const header = readFileSync(join(FIXTURES, 'ballots.csv'), 'utf8').split('\n')[0];
    writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots),
      `${header}\nS,KU5,unknown,Grundlagsfrågor,B-0000,SAKFRÅGAN,2010-03-03,190,130,40,0,20,100,50,40,0,10\n`, 'utf8');
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toMatch(/no rows from view_riksdagen_committee_ballot_decision_party_summary\.csv/);
    expect(existsSync(outDir)).toBe(false);
  });

  it('lets an unexpected error through rather than reporting it as a data problem', () => {
    writeFileSync(outDir, 'not a folder', 'utf8');
    expect(() => main({ ciaDir, outDir, log })).toThrow();
    expect(errors).toEqual([]);
  });

  it('logs to the console when no log is given', () => {
    const info = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(main({ ciaDir, outDir })).toBe(0);
    expect(info).toHaveBeenCalledTimes(3);
    info.mockRestore();
  });

  it('is part of the prebuild chain, before vite build', () => {
    const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts.prebuild).toContain('npx tsx scripts/build-dashboard-summaries.ts');
  });
});
