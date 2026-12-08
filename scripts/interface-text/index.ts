/**
 * @module interface-text
 * @description Interface-text checks (InterfaceI18n, ADR-008).
 *
 * - **build** mode (prebuild): key parity across the 14 locales, sentence
 *   case for headings and menu items, banned jargon in English and Swedish.
 * - **release** mode (`release.yml`): adds maintainer copy approvals for
 *   English and Swedish and a native-speaker check per non-English language.
 *
 * Each check returns {@link Finding}s naming the key and/or language; an
 * empty list means the texts pass.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { checkApprovals } from './approvals.js';
import { checkJargon } from './jargon.js';
import { checkNativeChecks, keysVersion } from './native-checks.js';
import { checkParity, type Finding } from './parity.js';
import type { InterfaceTexts } from './records.js';
import { checkSentenceCase } from './sentence-case.js';

export type CheckMode = 'build' | 'release';

/** Run the checks for `mode` and return every finding. */
export function runInterfaceTextChecks(texts: InterfaceTexts, mode: CheckMode): Finding[] {
  const { locales, rules } = texts;
  const sentence = { sentenceCaseKeys: rules.sentenceCaseKeys, allowed: rules.allowedCapitalisedWords };
  const jargon = { checkedKeys: rules.checkedKeys, terms: texts.jargon };
  const findings: Finding[] = [
    ...checkParity(locales),
    ...(['en', 'sv'] as const).flatMap((lang) => [
      ...checkSentenceCase(locales[lang], lang, sentence),
      ...checkJargon(locales[lang], lang, jargon),
    ]),
  ];
  if (mode === 'release') {
    findings.push(
      ...checkApprovals({ en: locales.en, sv: locales.sv }, rules.checkedKeys, texts.approvals),
      ...checkNativeChecks(keysVersion(locales.en, rules.checkedKeys), texts.nativeChecks),
    );
  }
  return findings;
}

export { checkApprovals, textHash } from './approvals.js';
export { checkJargon, findJargon, type JargonRules } from './jargon.js';
export { checkNativeChecks, keysVersion } from './native-checks.js';
export {
  checkParity,
  flattenLocale,
  matchesKeyPattern,
  perLanguage,
  selectKeys,
  type CheckName,
  type Finding,
  type FlatLocale,
} from './parity.js';
export {
  RecordError,
  loadInterfaceTexts,
  parseCopyApprovals,
  parseJargonTerms,
  parseNativeChecks,
  parseTextRules,
  type CopyApproval,
  type InterfaceTextPaths,
  type InterfaceTexts,
  type JargonTerm,
  type NativeCheck,
  type TextRules,
} from './records.js';
export { checkSentenceCase, sentenceCaseViolation, type SentenceCaseRules } from './sentence-case.js';
