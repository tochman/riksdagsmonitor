/**
 * @file tests/design-foundation/interface-text-records.test.ts
 * @description The interface-text record files (`i18n/*.json`) parse, and a
 * malformed entry is rejected with the file and the entry named.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RecordError,
  parseCopyApprovals,
  parseJargonTerms,
  parseNativeChecks,
  parseTextRules,
} from '../../scripts/interface-text/records.js';

const REPO_ROOT = resolve(__dirname, '..', '..');
const readRecord = (name: string): unknown => JSON.parse(readFileSync(resolve(REPO_ROOT, 'i18n', name), 'utf-8')) as unknown;
const HASH = `sha256:${'a'.repeat(64)}`;

describe('interface-text records', () => {
  it('parses the record files shipped in i18n/', () => {
    const jargon = parseJargonTerms(readRecord('jargon-terms.json'), 'i18n/jargon-terms.json');
    expect(jargon.map((t) => t.term)).toEqual(expect.arrayContaining(['political intelligence', 'intelligence products', 'OSINT']));
    const rules = parseTextRules(readRecord('text-rules.json'), 'i18n/text-rules.json');
    expect(rules.sentenceCaseKeys).toContain('frame.*');
    expect(rules.checkedKeys).toContain('frame.*');
    expect(rules.allowedCapitalisedWords).toContain('Riksdagsmonitor');
    expect(parseNativeChecks(readRecord('native-checks.json'), 'i18n/native-checks.json')).toEqual([]);
    expect(parseCopyApprovals(readRecord('copy-approvals.json'), 'i18n/copy-approvals.json')).toEqual([]);
  });

  it('rejects a jargon term without a reason, naming the file and the entry', () => {
    const bad = { terms: [{ term: 'OSINT', reason: 'acronym' }, { term: 'intel', reason: '' }] };
    expect(() => parseJargonTerms(bad, 'i18n/jargon-terms.json')).toThrow(RecordError);
    expect(() => parseJargonTerms(bad, 'i18n/jargon-terms.json')).toThrow(/i18n\/jargon-terms\.json: terms\[1\].*reason/);
  });

  it('rejects text rules with a pattern that is not a dotted key', () => {
    const bad = { sentenceCaseKeys: ['frame.*', 'frame..x'], checkedKeys: [], allowedCapitalisedWords: [] };
    expect(() => parseTextRules(bad, 'i18n/text-rules.json')).toThrow(/i18n\/text-rules\.json: sentenceCaseKeys\[1\]/);
    expect(() => parseTextRules([], 'i18n/text-rules.json')).toThrow(/i18n\/text-rules\.json: must be an object/);
  });

  it('accepts a valid native check and rejects English, a bad date or a bad keysVersion', () => {
    const good = { language: 'ar', checkedBy: 'A. Reviewer', checkedOn: '2026-12-01', keysVersion: HASH };
    expect(parseNativeChecks({ checks: [good] }, 'n.json')).toEqual([good]);
    expect(() => parseNativeChecks({ checks: [{ ...good, language: 'en' }] }, 'n.json')).toThrow(/n\.json: checks\[0\].*language/);
    expect(() => parseNativeChecks({ checks: [{ ...good, checkedOn: '1 Dec' }] }, 'n.json')).toThrow(/n\.json: checks\[0\].*checkedOn/);
    expect(() => parseNativeChecks({ checks: [good, { ...good, keysVersion: 'abc' }] }, 'n.json')).toThrow(/n\.json: checks\[1\].*keysVersion/);
  });

  it('accepts a valid copy approval and rejects a language other than English or Swedish', () => {
    const good = { key: 'frame.subscribe', language: 'sv', textHash: HASH, approvedOn: '2026-12-01' };
    expect(parseCopyApprovals({ approvals: [good] }, 'a.json')).toEqual([good]);
    expect(() => parseCopyApprovals({ approvals: [{ ...good, language: 'de' }] }, 'a.json')).toThrow(/a\.json: approvals\[0\].*language/);
    expect(() => parseCopyApprovals({ approvals: 'none' }, 'a.json')).toThrow(/a\.json: approvals must be an array/);
  });
});
