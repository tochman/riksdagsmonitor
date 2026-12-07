/**
 * @module lighthouse-batch/pages
 * @description The pages of the built site the Lighthouse batch measures
 * (US-0405 U9, US2.3 AC2.3.1, NFR1): every `.html` file under `dist/`,
 * except the 404 page, redirect stubs, data files under `cia-data/` and
 * leftover per-language copies of pages translated in the browser (those
 * are measured once, in English, as the requirements assume).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import { walkHtmlFiles } from '../normalize-static-html-chrome/paths.js';
import { PAGE_KINDS, pageKindOf, STATIC_EN_SV_KINDS, type PageKind, type PageKindOrOther } from './result.js';

/** A page the batch measures. */
export interface BuiltPage {
  /** Path relative to the build folder, with `/` separators. */
  readonly relPath: string;
  /** The page's path on the site (`/privacy.html`). */
  readonly pageUrl: string;
  readonly pageKind: PageKindOrOther;
}

export type SkipReason = 'not-found-page' | 'redirect-stub' | 'data-file' | 'browser-translated';

/** A built `.html` file the batch does not measure, and why. */
export interface SkippedPage {
  readonly relPath: string;
  readonly reason: SkipReason;
}

export interface BuiltPageList {
  readonly pages: readonly BuiltPage[];
  readonly skipped: readonly SkippedPage[];
}

const REDIRECT = /<meta\s[^>]*http-equiv\s*=\s*["']?refresh/i;

/**
 * Whether a file is a leftover per-language copy of a page the browser
 * translates (`index_de.html`, `dashboards/parties_fr.html`,
 * `news/index_sv.html`). Articles keep their published languages, and the
 * static Swedish pages are pages of their own.
 */
function isBrowserTranslatedCopy(rel: string): boolean {
  const match = /^(.*)_([a-z]{2})\.html$/.exec(rel);
  if (!match?.[1] || !match[2]) return false;
  const [, base, code] = match;
  if (code === 'en' || !(SUPPORTED_LANGUAGES as readonly string[]).includes(code)) return false;
  if (rel.startsWith('news/') && !rel.startsWith('news/index_')) return false;
  return !(code === 'sv' && STATIC_EN_SV_KINDS.has(pageKindOf(`${base}.html`)));
}

/** Order by path relative to the build folder (code-unit order, the same on every machine). */
const byRelPath = (a: { readonly relPath: string }, b: { readonly relPath: string }): number =>
  a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0;

function skipReason(rel: string, abs: string): SkipReason | null {
  if (rel === '404.html') return 'not-found-page';
  if (rel.startsWith('cia-data/')) return 'data-file';
  if (isBrowserTranslatedCopy(rel)) return 'browser-translated';
  if (REDIRECT.test(readFileSync(abs, 'utf8').slice(0, 4096))) return 'redirect-stub';
  return null;
}

/** List the pages of the build in `distDir`, sorted by site path; fails when there is no build. */
export function listBuiltPages(distDir: string, olderNews: ReadonlySet<string> = new Set()): BuiltPageList {
  if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
    throw new Error(`No build found at ${distDir}. Run \`npm run build\` first.`);
  }
  const pages: BuiltPage[] = [];
  const skipped: SkippedPage[] = [];
  for (const abs of walkHtmlFiles(distDir)) {
    const relPath = path.relative(distDir, abs).split(path.sep).join('/');
    const reason = skipReason(relPath, abs);
    if (reason) skipped.push({ relPath, reason });
    else pages.push({ relPath, pageUrl: `/${relPath}`, pageKind: pageKindOf(relPath, olderNews) });
  }
  return { pages: pages.sort(byRelPath), skipped: skipped.sort(byRelPath) };
}

/**
 * One page per page kind of AC2.1.1, the same on every run: the first by
 * site path, unless `preferred` names a listed page for that kind.
 */
export function samplePerKind(pages: readonly BuiltPage[], preferred: Partial<Record<PageKind, string>> = {}): BuiltPage[] {
  const sorted = [...pages].sort(byRelPath);
  return PAGE_KINDS.flatMap((kind) => {
    const ofKind = sorted.filter((p) => p.pageKind === kind);
    const chosen = ofKind.find((p) => p.pageUrl === preferred[kind]) ?? ofKind[0];
    return chosen ? [chosen] : [];
  });
}
