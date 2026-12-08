/**
 * @file tests/design-foundation/interface-text-checks.test.ts
 * @description The interface-text checks: key parity across the 14 locales
 * (AC7.2.1), sentence case (AC7.1.1), banned jargon (AC7.1.2), copy
 * approvals for changed English and Swedish texts (AC7.1.3), and native
 * checks per language (AC7.2.2, AC7.2.3), plus loading a locale and record
 * tree from disk.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import {
  checkApprovals,
  checkJargon,
  checkNativeChecks,
  checkParity,
  checkSentenceCase,
  flattenLocale,
  keysVersion,
  loadInterfaceTexts,
  perLanguage,
  runInterfaceTextChecks,
  textHash,
  type FlatLocale,
  type InterfaceTexts,
} from '../../scripts/interface-text/index.js';

const FIXTURE = resolve(__dirname, '..', 'fixtures', 'design-foundation', 'clean');
const ALLOWED = ['Riksdag', 'Riksdagsmonitor', 'Citizen Intelligence Agency'];
const flat = (entries: Record<string, string>): FlatLocale => new Map(Object.entries(entries));

describe('key parity (AC7.2.1)', () => {
  it('reports a key missing in one language with the key and the language', () => {
    const en = flat({ 'frame.subscribe': 'Subscribe', 'frame.account': 'Your account' });
    const locales = perLanguage((l) => (l === 'de' ? flat({ 'frame.subscribe': 'Abonnieren' }) : en));
    const findings = checkParity(locales);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: 'parity', key: 'frame.account', language: 'de' });
    expect(findings[0]!.message).toContain('frame.account');
  });

  it('flattens nested locale objects into dotted keys and ignores non-string leaves', () => {
    expect([...flattenLocale({ frame: { menu: { news: 'News' }, n: 3 } })]).toEqual([['frame.menu.news', 'News']]);
  });
});

describe('sentence case (AC7.1.1)', () => {
  const rules = { sentenceCaseKeys: ['frame.*'], allowed: ALLOWED };

  it('passes "Your account" and fails "Your Account", naming the key and word', () => {
    expect(checkSentenceCase(flat({ 'frame.account': 'Your account' }), 'en', rules)).toEqual([]);
    const findings = checkSentenceCase(flat({ 'frame.account': 'Your Account' }), 'en', rules);
    expect(findings).toEqual([expect.objectContaining({ check: 'sentence-case', key: 'frame.account', language: 'en' })]);
    expect(findings[0]!.message).toContain('"Account"');
  });

  it('lets allowed proper nouns through, also as a phrase or after a full stop', () => {
    const texts = flat({
      'frame.a': 'Riksdag votes',
      'frame.b': 'Riksdagsmonitor is open source. Data from the Riksdag and the Citizen Intelligence Agency.',
      'frame.c': "Members' area",
    });
    expect(checkSentenceCase(texts, 'en', rules)).toEqual([]);
  });

  it('fails a text that starts in lower case, and skips keys outside the rules', () => {
    const texts = flat({ 'frame.skipLink': 'skip to content', 'home.title': 'Political Intelligence Hub' });
    expect(checkSentenceCase(texts, 'sv', rules).map((f) => f.key)).toEqual(['frame.skipLink']);
  });
});

describe('jargon (AC7.1.2)', () => {
  const terms = [{ term: 'political intelligence', reason: 'x' }, { term: 'OSINT', reason: 'y' }];

  it('fails an English or Swedish text with a listed term, naming the key and the term', () => {
    const findings = checkJargon(flat({ 'frame.footer.credit': 'Political Intelligence for everyone', 'frame.x': 'Open osint data' }), 'en', {
      checkedKeys: ['frame.*'],
      terms,
    });
    expect(findings.map((f) => [f.key, f.language])).toEqual([['frame.footer.credit', 'en'], ['frame.x', 'en']]);
    expect(findings[0]!.message).toContain('political intelligence');
    expect(findings[1]!.message).toContain('OSINT');
  });

  it('does not match the term inside a longer word', () => {
    expect(checkJargon(flat({ 'frame.x': 'Cosinta and kosinter are fine' }), 'sv', { checkedKeys: ['frame.*'], terms })).toEqual([]);
  });
});

describe('copy approvals (AC7.1.3)', () => {
  const en = flat({ 'frame.subscribe': 'Subscribe', 'frame.account': 'Your account' });
  const sv = flat({ 'frame.subscribe': 'Prenumerera', 'frame.account': 'Ditt konto' });
  const approveAll = (lang: 'en' | 'sv', texts: FlatLocale) =>
    [...texts].map(([key, value]) => ({ key, language: lang, textHash: textHash(value), approvedOn: '2026-12-01' }));

  it('passes when every checked English and Swedish key is approved at its current text', () => {
    expect(checkApprovals({ en, sv }, ['frame.*'], [...approveAll('en', en), ...approveAll('sv', sv)])).toEqual([]);
  });

  it('fails a changed text whose approval is for an older hash, naming the key', () => {
    const approvals = [...approveAll('en', en), ...approveAll('sv', sv)];
    const changed = flat({ 'frame.subscribe': 'Subscribe now', 'frame.account': 'Your account' });
    const findings = checkApprovals({ en: changed, sv }, ['frame.*'], approvals);
    expect(findings).toEqual([expect.objectContaining({ check: 'approval', key: 'frame.subscribe', language: 'en' })]);
    expect(findings[0]!.message).toContain(textHash('Subscribe now'));
  });
});

describe('native checks (AC7.2.2, AC7.2.3)', () => {
  const en = flat({ 'frame.subscribe': 'Subscribe' });
  const version = keysVersion(en, ['frame.*']);
  const record = (language: string, v = version) => ({ language, checkedBy: 'Reviewer', checkedOn: '2026-12-01', keysVersion: v });

  it('fails a language with no check, or a check against an older keysVersion, naming the language', () => {
    const others = SUPPORTED_LANGUAGES.filter((l) => l !== 'en' && l !== 'ar' && l !== 'fi');
    const checks = [...others.map((l) => record(l)), record('fi', `sha256:${'0'.repeat(64)}`)] as Parameters<typeof checkNativeChecks>[1];
    const findings = checkNativeChecks(version, checks);
    expect(findings.map((f) => f.language).sort()).toEqual(['ar', 'fi']);
    expect(findings.find((f) => f.language === 'ar')!.message).toMatch(/no native check/i);
    expect(findings.find((f) => f.language === 'fi')!.message).toMatch(/older/i);
  });

  it('keysVersion ignores key order and changes when an English text changes', () => {
    const a = keysVersion(flat({ 'frame.a': 'A', 'frame.b': 'B', 'home.x': 'X' }), ['frame.*']);
    const b = keysVersion(flat({ 'frame.b': 'B', 'frame.a': 'A' }), ['frame.*']);
    expect(a).toBe(b);
    expect(a).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(keysVersion(flat({ 'frame.a': 'A2', 'frame.b': 'B' }), ['frame.*'])).not.toBe(a);
  });
});

describe('the tagline in the real locale files (US2.4, AC2.4.1)', () => {
  it('build mode reports a tagline missing in one language as a failure, naming the key and language', () => {
    const real = loadInterfaceTexts({
      localesDir: resolve(__dirname, '..', '..', 'src', 'browser', 'i18n', 'locales'),
      recordsDir: resolve(__dirname, '..', '..', 'i18n'),
    });
    const withoutGerman = new Map(real.locales.de);
    withoutGerman.delete('frame.tagline');
    const findings = runInterfaceTextChecks({ ...real, locales: { ...real.locales, de: withoutGerman } }, 'build');
    expect(findings).toContainEqual(expect.objectContaining({ check: 'parity', key: 'frame.tagline', language: 'de' }));
  });
});

describe('loading and running the checks', () => {
  it('loads the 14 locales and the four record files from a tree on disk', () => {
    const texts: InterfaceTexts = loadInterfaceTexts({ localesDir: resolve(FIXTURE, 'locales'), recordsDir: resolve(FIXTURE, 'i18n') });
    expect(Object.keys(texts.locales).sort()).toEqual([...SUPPORTED_LANGUAGES].sort());
    expect(texts.locales.sv.get('frame.account')).toBe('Ditt konto');
    expect(texts.rules.checkedKeys).toEqual(['frame.*']);
  });

  it('build mode runs parity, sentence case and jargon; release mode adds approvals and native checks', () => {
    const texts = loadInterfaceTexts({ localesDir: resolve(FIXTURE, 'locales'), recordsDir: resolve(FIXTURE, 'i18n') });
    expect(runInterfaceTextChecks(texts, 'build')).toEqual([]);
    const unapproved = { ...texts, approvals: [], nativeChecks: [] };
    expect(runInterfaceTextChecks(unapproved, 'build')).toEqual([]);
    const release = runInterfaceTextChecks(unapproved, 'release');
    expect(new Set(release.map((f) => f.check))).toEqual(new Set(['approval', 'native-check']));
    expect(release.filter((f) => f.check === 'native-check')).toHaveLength(13);
  });
});
