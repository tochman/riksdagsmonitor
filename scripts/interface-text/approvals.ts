/**
 * @module interface-text/approvals
 * @description Copy-approval check for English and Swedish texts (AC7.1.3).
 * Every checked key needs a maintainer approval in
 * `i18n/copy-approvals.json` whose `textHash` matches the key's current
 * text. A new key, or a text changed after its approval, fails and the
 * finding prints the hash to record.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createHash } from 'node:crypto';
import type { CopyApproval, CopyLanguage } from './records.js';
import { selectKeys, type FlatLocale, type Finding } from './parity.js';

/** `sha256:<hex>` of a text, after Unicode NFC normalisation. */
export function textHash(text: string): string {
  return `sha256:${createHash('sha256').update(text.normalize('NFC'), 'utf8').digest('hex')}`;
}

/** Check that every checked English and Swedish key is approved at its current text. */
export function checkApprovals(
  texts: Readonly<Record<CopyLanguage, FlatLocale>>,
  checkedKeys: readonly string[],
  approvals: readonly CopyApproval[],
): Finding[] {
  const approved = new Set(approvals.map((a) => `${a.language}\u0000${a.key}\u0000${a.textHash}`));
  const findings: Finding[] = [];
  for (const language of ['en', 'sv'] as const) {
    for (const [key, value] of selectKeys(texts[language], checkedKeys)) {
      const hash = textHash(value);
      if (!approved.has(`${language}\u0000${key}\u0000${hash}`)) {
        findings.push({
          check: 'approval',
          language,
          key,
          message: `${key} (${language}) has no maintainer approval for its current text; record textHash ${hash}`,
        });
      }
    }
  }
  return findings;
}
