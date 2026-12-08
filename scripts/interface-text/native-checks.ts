/**
 * @module interface-text/native-checks
 * @description Native-speaker checks per non-English language (FR7.3,
 * AC7.2.2, AC7.2.3). Each of the 13 languages needs a record in
 * `i18n/native-checks.json` whose `keysVersion` equals the current version
 * of the checked English keys and texts. A missing record, or one made
 * against an older version, fails and names the language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createHash } from 'node:crypto';
import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import type { NativeCheck } from './records.js';
import { selectKeys, type FlatLocale, type Finding } from './parity.js';

/** `sha256:<hex>` of the checked English keys and texts, independent of key order. */
export function keysVersion(english: FlatLocale, checkedKeys: readonly string[]): string {
  const lines = selectKeys(english, checkedKeys).map(([key, value]) => `${key}\u0000${value.normalize('NFC')}\n`);
  return `sha256:${createHash('sha256').update(lines.join(''), 'utf8').digest('hex')}`;
}

/** Check that every non-English language has a native check at `currentVersion`. */
export function checkNativeChecks(currentVersion: string, checks: readonly NativeCheck[]): Finding[] {
  const findings: Finding[] = [];
  for (const language of SUPPORTED_LANGUAGES) {
    if (language === 'en') continue;
    const records = checks.filter((c) => c.language === language);
    if (records.length === 0) {
      findings.push({ check: 'native-check', language, message: `${language} has no native check recorded (keysVersion ${currentVersion})` });
    } else if (!records.some((c) => c.keysVersion === currentVersion)) {
      findings.push({
        check: 'native-check',
        language,
        message: `${language} was checked against an older keysVersion; check it again and record keysVersion ${currentVersion}`,
      });
    }
  }
  return findings;
}
