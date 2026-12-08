/**
 * @file tests/dashboard-framework/texts.test.ts
 * @description The interface texts US-0106 U1 adds (US1.4, NFR2): every new
 * `dashboardFramework.*` key and every `dashboardGate.youGet.*` key exists,
 * non-empty, in all 14 locale files, with the same `{{placeholders}}` as the
 * English text, so no language falls back or drops a value.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES_DIR = join(__dirname, '..', '..', 'src', 'browser', 'i18n', 'locales');
const LANGS = ['ar', 'da', 'de', 'en', 'es', 'fi', 'fr', 'he', 'ja', 'ko', 'nl', 'no', 'sv', 'zh'];

type Tree = { readonly [key: string]: string | Tree };

const NEW_FRAMEWORK_KEYS = [
  'inShort', 'keyFigures',
  'na.value', 'na.reason', 'na.noVotes',
  'asOf.figures', 'asOf.chart',
  'copyText.figure', 'copyText.noDate',
  'cite.line', 'cite.noDate',
  'copy.button', 'copy.done', 'copy.citation', 'copy.label', 'copy.copiedFigure', 'copy.copiedCitation', 'copy.fallback',
  'comparison.value',
  'drill.pick', 'drill.heading', 'drill.close', 'drill.loading',
  'drill.failedTitle', 'drill.failedBody', 'drill.openData', 'drill.emptyTitle', 'drill.emptyWhy',
  'failed.hint', 'failed.openData',
].map((key) => `dashboardFramework.${key}`);

const GATE_KEYS = [
  'lead',
  ...['summary', 'figures', 'comparison', 'drill'].flatMap((part) => [`${part}.title`, `${part}.text`]),
].map((key) => `dashboardGate.youGet.${key}`);

const KEYS = [...NEW_FRAMEWORK_KEYS, ...GATE_KEYS];

function read(lang: string): Tree {
  return JSON.parse(readFileSync(join(LOCALES_DIR, `${lang}.json`), 'utf-8')) as Tree;
}

function lookup(tree: Tree, key: string): string | undefined {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!).sort();
}

describe('US-0106 U1 interface texts', () => {
  it('there are exactly the 14 locale files the site ships', () => {
    expect(readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).sort()).toEqual(LANGS);
  });

  it('every new key is in every locale file, non-empty', () => {
    const missing = LANGS.flatMap((lang) => {
      const tree = read(lang);
      return KEYS.filter((key) => !lookup(tree, key)?.trim()).map((key) => `${lang}: ${key}`);
    });
    expect(missing).toEqual([]);
  });

  it('every translation keeps the English placeholders', () => {
    const en = read('en');
    const drift = LANGS.flatMap((lang) => {
      const tree = read(lang);
      return KEYS.filter((key) => {
        const text = lookup(tree, key);
        return text !== undefined && placeholders(text).join() !== placeholders(lookup(en, key) ?? '').join();
      }).map((key) => `${lang}: ${key}`);
    });
    expect(drift).toEqual([]);
  });
});
