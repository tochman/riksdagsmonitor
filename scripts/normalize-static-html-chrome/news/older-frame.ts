/**
 * @module normalize-static-html-chrome/news/older-frame
 * @description Give an older news page (February to early May 2026, written
 * before render-lib) the Direction A frame (US-0405 U2, FR2.5, ADR-003).
 *
 * The page keeps its `<head>`, its `<body>` tag, its article body and its
 * closing scripts byte for byte. Only the chrome around the body changes:
 *
 * - the old top chrome after `<body>` goes: the banner `<header>` (or a
 *   `<header>` holding only a `<nav>`), the old language switcher, the old
 *   skip link and the `article-top-nav`, with any comments among them;
 * - the old generic site footers in the body go: a
 *   `<footer role="contentinfo">` holding `footer-content`, or one marked
 *   `data-rm-static-footer`. Authored footers (bylines) stay;
 * - the frame skip link and header come first, then the body, then the
 *   frame footer and, when the page lacks it, the interface-text script;
 * - the skip link targets the page's `<main>`: its own id, or `id="main"`
 *   added to a `<main>` without one, or a new
 *   `<main id="main" class="rm-older-main" tabindex="-1">` around the body
 *   when the page has none.
 *
 * Pages that already carry the frame come back unchanged, so running it
 * twice gives the same bytes. It fails loudly when a page has no `<body>`,
 * no body between its chrome and its scripts, or a file name that names no
 * content language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { Language } from '../../types/language.js';
import { buildFrameFooter } from '../../render-lib/chrome/footer.js';
import { buildFrameHeader, DEFAULT_MAIN_ID } from '../../render-lib/chrome/header.js';
import { langFromNewsFile } from './language-from-file.js';

/** The script that runs the frame and the interface texts in the browser. */
export const I18N_ENTRY_SCRIPT = '    <script type="module" src="/src/browser/i18n-entry.ts"></script>';

/** One piece of old top chrome at the current position; the first is the banner header. */
const TOP_CHROME: readonly RegExp[] = [
  /^<header\b(?![^>]*\barticle-header\b)[^>]*>[\s\S]*?<\/header>/i,
  /^<header>\s*<nav\b[^>]*>[\s\S]*?<\/nav>\s*<\/header>/i,
  /^<nav\b[^>]*class="[^"]*\blanguage-(?:switcher|selector)\b[^"]*"[^>]*>[\s\S]*?<\/nav>/i,
  /^<a\b[^>]*class="[^"]*\bskip-(?:link|to-main)\b[^"]*"[^>]*>[\s\S]*?<\/a>/i,
  /^<(div|nav)\b[^>]*class="[^"]*\barticle-top-nav\b[^"]*"[^>]*>[\s\S]*?<\/\1>/i,
];
const LEADING_COMMENTS = /^(?:<!--[\s\S]*?-->\s*)*/;
const SITE_FOOTER = /\s*<footer\b[^>]*\brole="contentinfo"[^>]*>[\s\S]*?<\/footer>/gi;

/** True when `html` already has the frame. */
export function hasFrame(html: string): boolean {
  return /data-rm-frame="(?:header|footer)"/.test(html);
}

/**
 * The content language of an older news file: the `-en`/`-sv` suffix, else
 * `_sv.html` for Swedish, else English for a name with no language suffix.
 * Throws for a suffix that names another language.
 */
export function olderNewsLang(rel: string): Language {
  const fromSuffix = langFromNewsFile(rel);
  if (fromSuffix) return fromSuffix;
  if (/_sv\.html$/.test(rel)) return 'sv';
  if (/-[a-z]{2}\.html$/.test(rel) || /_[a-z]{2}\.html$/.test(rel)) {
    throw new Error(`${rel}: the file name names no content language (en or sv)`);
  }
  return 'en';
}

/** The page's English and Swedish files that exist, site-root relative. */
export function olderNewsAlternates(rel: string, exists: (rel: string) => boolean): Partial<Record<Language, string>> {
  let en: string;
  let sv: string;
  if (/-(?:en|sv)\.html$/.test(rel)) {
    en = rel.replace(/-(?:en|sv)\.html$/, '-en.html');
    sv = rel.replace(/-(?:en|sv)\.html$/, '-sv.html');
  } else if (/_sv\.html$/.test(rel)) {
    en = rel.replace(/_sv\.html$/, '.html');
    sv = rel;
  } else {
    en = rel;
    sv = rel.replace(/\.html$/, '_sv.html');
  }
  const out: Partial<Record<Language, string>> = {};
  if (en === rel || exists(en)) out.en = en;
  if (sv === rel || exists(sv)) out.sv = sv;
  return out;
}

/** Where the old top chrome ends, from just after `<body>`. */
function topChromeEnd(html: string, from: number): number {
  let at = from;
  let bannerSeen = false;
  for (;;) {
    const ws = html.slice(at).match(/^\s*/)![0].length;
    const rest = html.slice(at + ws);
    const comments = rest.match(LEADING_COMMENTS)![0].length;
    const next = rest.slice(comments);
    const piece = TOP_CHROME.find((re, i) => (i !== 0 || !bannerSeen) && re.test(next));
    if (!piece) return at + ws;
    if (piece === TOP_CHROME[0]) bannerSeen = true;
    at += ws + comments + next.match(piece)![0].length;
  }
}

/** Where the closing scripts, comments, `</body>` and `</html>` begin. */
function tailStart(html: string): number {
  let end = html.length;
  for (;;) {
    const s = html.slice(0, end).replace(/\s+$/u, '');
    if (/<\/(?:html|body)>$/i.test(s)) end = s.length - 7;
    else if (s.endsWith('</script>')) end = s.lastIndexOf('<script');
    else if (s.endsWith('-->')) end = s.lastIndexOf('<!--');
    else return s.length;
  }
}

/** True for the old generic site footer, not an authored byline. */
function isOldSiteFooter(footer: string): boolean {
  const openTag = footer.slice(0, footer.indexOf('>') + 1);
  return openTag.includes('data-rm-static-footer') || footer.includes('class="footer-content"');
}

/** The body inside a `<main>` the skip link can target, and that main's id. */
function withMain(body: string): { readonly block: string; readonly mainId: string } {
  const main = body.match(/<main\b[^>]*>/i);
  if (!main) {
    return { block: `<main id="${DEFAULT_MAIN_ID}" class="rm-older-main" tabindex="-1">\n${body}\n</main>`, mainId: DEFAULT_MAIN_ID };
  }
  const id = main[0].match(/\bid="([^"]+)"/);
  if (id) return { block: body, mainId: id[1]! };
  return { block: body.replace(/<main\b/i, `<main id="${DEFAULT_MAIN_ID}"`), mainId: DEFAULT_MAIN_ID };
}

/**
 * Give one older news page the frame. `rel` is its site-root-relative
 * path; `exists` tells whether a sibling language file exists.
 */
export function normalizeOlderNewsPage(html: string, rel: string, exists: (rel: string) => boolean): string {
  if (hasFrame(html)) return html;
  const open = html.match(/<body\b[^>]*>/i);
  if (!open || open.index === undefined) throw new Error(`${rel}: the page has no <body>`);
  const lang = olderNewsLang(rel);
  const bodyFrom = topChromeEnd(html, open.index + open[0].length);
  const tailFrom = tailStart(html);
  if (tailFrom <= bodyFrom) throw new Error(`${rel}: no article body between the old chrome and the closing scripts`);

  const body = html
    .slice(bodyFrom, tailFrom)
    .replace(SITE_FOOTER, (footer) => (isOldSiteFooter(footer) ? '' : footer))
    .replace(/\s+$/u, '');
  const { block, mainId } = withMain(body);
  const alternates = olderNewsAlternates(rel, exists);
  const tail = html.slice(tailFrom);
  const script = html.includes('/src/browser/i18n-entry.ts') ? '' : `\n${I18N_ENTRY_SCRIPT}`;

  return [
    html.slice(0, open.index + open[0].length),
    '\n',
    buildFrameHeader({ lang, canonicalPath: rel, mainId, currentSection: 'news' }),
    '\n',
    block,
    '\n',
    buildFrameFooter({ lang, canonicalPath: rel, alternates }),
    script,
    tail,
  ].join('');
}
