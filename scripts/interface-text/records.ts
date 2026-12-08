/**
 * @module interface-text/records
 * @description Parsers for the interface-text record files under `i18n/`
 * (data, not code):
 *
 * - `jargon-terms.json`: banned terms with a reason (AC7.1.2)
 * - `text-rules.json`: which keys the checks cover, and the capitalised
 *   words allowed inside a sentence (AC7.1.1)
 * - `native-checks.json`: one native-speaker check per non-English
 *   language (AC7.2.2, AC7.2.3)
 * - `copy-approvals.json`: maintainer approvals of English and Swedish
 *   texts (AC7.1.3)
 *
 * Every parser validates its input and throws a {@link RecordError} that
 * names the file and the entry, so a broken record fails loudly.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_LANGUAGES, type UiLanguage } from '../../src/browser/i18n/languages.js';
import { flattenLocale, perLanguage, type FlatLocale } from './parity.js';

export interface JargonTerm {
  readonly term: string;
  readonly reason: string;
}

export interface TextRules {
  /** Key patterns that are headings or menu items (sentence case). */
  readonly sentenceCaseKeys: readonly string[];
  /** Key patterns covered by the jargon, approval and native checks. */
  readonly checkedKeys: readonly string[];
  /** Proper nouns and abbreviations allowed to start with a capital mid-sentence. */
  readonly allowedCapitalisedWords: readonly string[];
}

/** Languages whose texts the maintainer approves directly. */
export type CopyLanguage = 'en' | 'sv';

export interface NativeCheck {
  readonly language: Exclude<UiLanguage, 'en'>;
  readonly checkedBy: string;
  readonly checkedOn: string;
  readonly keysVersion: string;
}

export interface CopyApproval {
  readonly key: string;
  readonly language: CopyLanguage;
  readonly textHash: string;
  readonly approvedOn: string;
}

/** A record file or entry that does not have the expected shape. */
export class RecordError extends Error {
  constructor(readonly file: string, readonly entry: string, detail: string) {
    super(`${file}: ${entry ? `${entry} ` : ''}${detail}`);
    this.name = 'RecordError';
  }
}

const HASH_RE = /^sha256:[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** A dotted key such as `frame.menu.news`, optionally ending in `.*`. */
const KEY_PATTERN_RE = /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*(?:\.\*)?$/;

type Fields = Record<string, unknown>;

function asObject(value: unknown, file: string, entry: string): Fields {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new RecordError(file, entry, 'must be an object');
  }
  return value as Fields;
}

function asArray(container: Fields, field: string, file: string): unknown[] {
  const value = container[field];
  if (!Array.isArray(value)) throw new RecordError(file, '', `${field} must be an array`);
  return value;
}

function text(fields: Fields, name: string, file: string, entry: string): string {
  const value = fields[name];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new RecordError(file, entry, `"${name}" must be a non-empty string`);
  }
  return value;
}

function matching(fields: Fields, name: string, pattern: RegExp, file: string, entry: string, hint: string): string {
  const value = text(fields, name, file, entry);
  if (!pattern.test(value)) throw new RecordError(file, entry, `"${name}" must be ${hint}, got "${value}"`);
  return value;
}

function stringList(container: Fields, field: string, file: string, pattern?: RegExp): string[] {
  return asArray(container, field, file).map((value, i) => {
    if (typeof value !== 'string' || value.trim() === '' || (pattern && !pattern.test(value))) {
      throw new RecordError(file, `${field}[${i}]`, `must be ${pattern ? 'a dotted key pattern' : 'a non-empty string'}, got ${JSON.stringify(value)}`);
    }
    return value;
  });
}

/** Parse `jargon-terms.json`. */
export function parseJargonTerms(json: unknown, file: string): JargonTerm[] {
  const root = asObject(json, file, '');
  return asArray(root, 'terms', file).map((item, i) => {
    const entry = `terms[${i}]`;
    const fields = asObject(item, file, entry);
    return { term: text(fields, 'term', file, entry), reason: text(fields, 'reason', file, entry) };
  });
}

/** Parse `text-rules.json`. */
export function parseTextRules(json: unknown, file: string): TextRules {
  const root = asObject(json, file, '');
  return {
    sentenceCaseKeys: stringList(root, 'sentenceCaseKeys', file, KEY_PATTERN_RE),
    checkedKeys: stringList(root, 'checkedKeys', file, KEY_PATTERN_RE),
    allowedCapitalisedWords: stringList(root, 'allowedCapitalisedWords', file),
  };
}

const NON_ENGLISH = SUPPORTED_LANGUAGES.filter((l) => l !== 'en');

/** Parse `native-checks.json`. */
export function parseNativeChecks(json: unknown, file: string): NativeCheck[] {
  const root = asObject(json, file, '');
  return asArray(root, 'checks', file).map((item, i) => {
    const entry = `checks[${i}]`;
    const fields = asObject(item, file, entry);
    const language = text(fields, 'language', file, entry);
    if (!(NON_ENGLISH as readonly string[]).includes(language)) {
      throw new RecordError(file, entry, `"language" must be one of ${NON_ENGLISH.join(', ')}, got "${language}"`);
    }
    return {
      language: language as NativeCheck['language'],
      checkedBy: text(fields, 'checkedBy', file, entry),
      checkedOn: matching(fields, 'checkedOn', DATE_RE, file, entry, 'a YYYY-MM-DD date'),
      keysVersion: matching(fields, 'keysVersion', HASH_RE, file, entry, 'sha256:<64 hex digits>'),
    };
  });
}

/** Everything the checks read: the 14 flattened locales and the four records. */
export interface InterfaceTexts {
  readonly locales: Readonly<Record<UiLanguage, FlatLocale>>;
  readonly rules: TextRules;
  readonly jargon: readonly JargonTerm[];
  readonly nativeChecks: readonly NativeCheck[];
  readonly approvals: readonly CopyApproval[];
}

export interface InterfaceTextPaths {
  /** Folder with one `<lang>.json` per interface language. */
  readonly localesDir: string;
  /** Folder with the four record files. */
  readonly recordsDir: string;
}

function readJson(path: string): unknown {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf-8');
  } catch (error: unknown) {
    throw new RecordError(path, '', `cannot be read: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch (error: unknown) {
    throw new RecordError(path, '', `is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Load the locales and records from disk. Throws a {@link RecordError} naming the file on any problem. */
export function loadInterfaceTexts(paths: InterfaceTextPaths): InterfaceTexts {
  const locales = perLanguage<FlatLocale>((lang) => {
    const file = join(paths.localesDir, `${lang}.json`);
    return flattenLocale(asObject(readJson(file), file, ''));
  });
  const record = (name: string): [unknown, string] => {
    const file = join(paths.recordsDir, name);
    return [readJson(file), file];
  };
  return {
    locales,
    rules: parseTextRules(...record('text-rules.json')),
    jargon: parseJargonTerms(...record('jargon-terms.json')),
    nativeChecks: parseNativeChecks(...record('native-checks.json')),
    approvals: parseCopyApprovals(...record('copy-approvals.json')),
  };
}

/** Parse `copy-approvals.json`. */
export function parseCopyApprovals(json: unknown, file: string): CopyApproval[] {
  const root = asObject(json, file, '');
  return asArray(root, 'approvals', file).map((item, i) => {
    const entry = `approvals[${i}]`;
    const fields = asObject(item, file, entry);
    const language = text(fields, 'language', file, entry);
    if (language !== 'en' && language !== 'sv') {
      throw new RecordError(file, entry, `"language" must be en or sv, got "${language}"`);
    }
    return {
      key: matching(fields, 'key', KEY_PATTERN_RE, file, entry, 'a dotted key'),
      language,
      textHash: matching(fields, 'textHash', HASH_RE, file, entry, 'sha256:<64 hex digits>'),
      approvedOn: matching(fields, 'approvedOn', DATE_RE, file, entry, 'a YYYY-MM-DD date'),
    };
  });
}
