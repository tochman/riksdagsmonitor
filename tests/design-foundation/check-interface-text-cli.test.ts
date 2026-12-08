/**
 * @file tests/design-foundation/check-interface-text-cli.test.ts
 * @description The interface-text command line (`npm run
 * check:interface-text`). Build mode exits 0 on clean texts and 1 naming
 * each failing key; `--release` also fails on a missing copy approval or a
 * missing or stale native check, naming the key or language (AC7.1.3,
 * AC7.2.3). Unreadable records and unknown options exit 2.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import { runCli, type CliIo } from '../../scripts/interface-text/cli.js';

const FIXTURES = resolve(__dirname, '..', 'fixtures', 'design-foundation');
const CLEAN_LOCALES = resolve(FIXTURES, 'clean', 'locales');

interface Captured extends CliIo {
  readonly lines: string[];
  readonly errors: string[];
}

function io(): Captured {
  const lines: string[] = [];
  const errors: string[] = [];
  return { lines, errors, out: (l) => lines.push(l), err: (l) => errors.push(l) };
}

const args = (records: string, ...extra: string[]): string[] =>
  ['--locales', CLEAN_LOCALES, '--records', resolve(FIXTURES, records, 'i18n'), ...extra];

describe('check-interface-text CLI', () => {
  it('build mode exits 0 on clean texts and says so', () => {
    const c = io();
    expect(runCli(args('clean'), c)).toBe(0);
    expect(c.errors).toEqual([]);
    expect(c.lines.join('\n')).toMatch(/build.*passed/i);
  });

  it('release mode exits 0 when every approval and native check is recorded', () => {
    const c = io();
    expect(runCli(args('clean', '--release'), c)).toBe(0);
    expect(c.errors).toEqual([]);
  });

  it('build mode exits 1 and names the key that uses a banned term', () => {
    const c = io();
    expect(runCli(args('jargon'), c)).toBe(1);
    const report = c.errors.join('\n');
    expect(report).toContain('frame.account');
    expect(report).toContain('jargon');
  });

  it('build mode ignores missing approvals and native checks', () => {
    expect(runCli(args('unreviewed'), io())).toBe(0);
  });

  it('release mode exits 1 naming each missing approval and each missing or stale native check', () => {
    const c = io();
    expect(runCli(args('unreviewed', '--release'), c)).toBe(1);
    const report = c.errors.join('\n');
    expect(report).toMatch(/frame\.account.*\(en\)|en.*frame\.account/);
    expect(report).toMatch(/frame\.subscribe.*\(sv\)|sv.*frame\.subscribe/);
    expect(report).not.toMatch(/frame\.subscribe \(en\)/);
    for (const language of ['da', 'de', 'zh']) expect(report).toContain(language);
    expect(report).toMatch(/da was checked against an older keysVersion/);
  });

  it('exits 2 on an unknown option or an unreadable record folder', () => {
    const unknown = io();
    expect(runCli(['--nope'], unknown)).toBe(2);
    expect(unknown.errors.join('\n')).toContain('--nope');
    const missing = io();
    expect(runCli(['--locales', CLEAN_LOCALES, '--records', resolve(FIXTURES, 'does-not-exist')], missing)).toBe(2);
    expect(missing.errors.join('\n')).toMatch(/does-not-exist/);
  });

  it('checks the real locale files and records by default: build passes, release names the unchecked languages', () => {
    expect(runCli([], io())).toBe(0);
    const c = io();
    expect(runCli(['--release'], c)).toBe(1);
    const report = c.errors.join('\n');
    for (const language of ['da', 'no', 'fi', 'de', 'fr', 'es', 'nl', 'ar', 'he', 'ja', 'ko', 'zh', 'sv']) {
      expect(report, language).toMatch(new RegExp(`\\b${language}\\b`));
    }
  });
});
