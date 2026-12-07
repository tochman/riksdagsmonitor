/**
 * @module Infrastructure/RenderLib/Chrome/FrameText
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Frame interface texts for pages built ahead of time
 *
 * @description
 * Reads the `frame` namespace of the interface-text locale files
 * (`src/browser/i18n/locales/<lang>.json`), so the header and footer written
 * into each page carry the same texts the browser shows after translation.
 * The locale files are the one source of these labels; the builders never
 * hard-code them. A missing or non-string key fails the build loudly.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Language } from '../../types/language.js';
import type { FrameSection } from '../../../src/browser/frame/current-section.js';

/** The `frame` texts the builders write into pages. */
export interface FrameText {
  readonly skipLink: string;
  readonly menuLabel: string;
  /** One label per main-menu section, keyed like `FrameSection`. */
  readonly menu: Readonly<Record<FrameSection, string>>;
  readonly theme: { readonly label: string; readonly on: string; readonly off: string };
  readonly subscribe: string;
  readonly account: string;
  /** "Sweden's parliament, explained. Open source." under the site name (US1.4). */
  readonly tagline: string;
  readonly footer: {
    readonly label: string;
    /** Label of the footer language row (US1.5). */
    readonly languages: string;
    readonly about: string;
    readonly openData: string;
    readonly privacy: string;
    readonly accessibility: string;
    readonly sitemap: string;
    readonly sourceCode: string;
    readonly credit: string;
  };
}

/** Every key of {@link FrameText}, dotted, used to validate a locale file. */
export const FRAME_TEXT_KEYS: readonly string[] = [
  'skipLink', 'menuLabel',
  'menu.news', 'menu.dashboards', 'menu.learn', 'menu.members',
  'theme.label', 'theme.on', 'theme.off',
  'subscribe', 'account', 'tagline',
  'footer.label', 'footer.languages', 'footer.about', 'footer.openData', 'footer.privacy', 'footer.accessibility',
  'footer.sitemap', 'footer.sourceCode', 'footer.credit',
];

// Resolved from this file's own path, not `new URL(…, import.meta.url)`,
// which Vite (and so Vitest) rewrites as an asset reference.
const LOCALES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'browser', 'i18n', 'locales');

const cache = new Map<Language, FrameText>();

function lookup(node: unknown, dotted: string): unknown {
  let current: unknown = node;
  for (const part of dotted.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/**
 * Validate a parsed locale file's `frame` namespace and return it typed.
 * Throws naming the language and every missing key.
 */
export function parseFrameText(locale: unknown, lang: string): FrameText {
  const frame = lookup(locale, 'frame');
  const missing = FRAME_TEXT_KEYS.filter((key) => {
    const value = lookup(frame, key);
    return typeof value !== 'string' || value.trim() === '';
  });
  if (missing.length > 0) {
    throw new Error(`Locale "${lang}" is missing frame texts: ${missing.map((k) => `frame.${k}`).join(', ')}`);
  }
  return frame as FrameText;
}

/** The `frame` texts for `lang`, read once per language. */
export function frameText(lang: Language): FrameText {
  const cached = cache.get(lang);
  if (cached) return cached;
  const file = join(LOCALES_DIR, `${lang}.json`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Cannot read the interface texts in ${file}: ${(err as Error).message}`, { cause: err });
  }
  const text = parseFrameText(parsed, lang);
  cache.set(lang, text);
  return text;
}
