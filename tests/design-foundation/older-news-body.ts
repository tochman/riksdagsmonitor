/**
 * @file tests/design-foundation/older-news-body.ts
 * @description Test-side oracle for the article body of the older news
 * pages (February to early April 2026), used by the baseline in
 * `older-news-baseline.json` and by `normalize-older-news.test.ts`
 * (US-0405 U2, FR2.5, ADR-003).
 *
 * It is written independently of the normaliser on purpose, so the hash
 * check does not trust the code it checks.
 *
 * - {@link olderNewsBody} reads a page that still has its old chrome:
 *   - the body starts at the first element after `<body>` that is not old
 *     top chrome: the banner `<header>`, a `<header>` holding only a
 *     `<nav>`, the old language switcher or selector, a skip link, the
 *     `article-top-nav`, or a comment followed by one of these;
 *   - it ends where the trailing scripts, comments, `</body>` and
 *     `</html>` begin;
 *   - the old generic site footers inside it are left out: a
 *     `<footer role="contentinfo">` holding `footer-content`, or one marked
 *     `data-rm-static-footer`. Authored footers (bylines, article footers)
 *     are part of the body.
 * - {@link framedNewsBody} reads a page that carries the frame: the body is
 *   between the frame header and the frame footer, without the `<main>`
 *   wrapper or the `id="main"` the normaliser adds for the skip link.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createHash } from 'node:crypto';

/** One piece of old top chrome, matched at the current position. The first is the banner header. */
const TOP_CHROME: readonly RegExp[] = [
  /^<header\b(?![^>]*\barticle-header\b)[^>]*>[\s\S]*?<\/header>/i,
  /^<header>\s*<nav\b[^>]*>[\s\S]*?<\/nav>\s*<\/header>/i,
  /^<nav\b[^>]*class="[^"]*\blanguage-(?:switcher|selector)\b[^"]*"[^>]*>[\s\S]*?<\/nav>/i,
  /^<a\b[^>]*class="[^"]*\bskip-(?:link|to-main)\b[^"]*"[^>]*>[\s\S]*?<\/a>/i,
  /^<(div|nav)\b[^>]*class="[^"]*\barticle-top-nav\b[^"]*"[^>]*>[\s\S]*?<\/\1>/i,
];

const COMMENTS_RE = /^(?:<!--[\s\S]*?-->\s*)*/;
const CONTENTINFO_RE = /\s*<footer\b[^>]*\brole="contentinfo"[^>]*>[\s\S]*?<\/footer>/gi;

/** Where the old top chrome ends, measured from just after `<body>`. */
function topChromeEnd(html: string, from: number): number {
  let start = from;
  let bannerSeen = false;
  for (;;) {
    const ws = html.slice(start).match(/^\s*/)![0].length;
    const rest = html.slice(start + ws);
    const comments = rest.match(COMMENTS_RE)![0].length;
    const after = rest.slice(comments);
    const re = TOP_CHROME.find((r, i) => (i !== 0 || !bannerSeen) && r.test(after));
    if (!re) return start + ws;
    if (re === TOP_CHROME[0]) bannerSeen = true;
    start += ws + comments + after.match(re)![0].length;
  }
}

/** Where the trailing scripts, comments, `</body>` and `</html>` begin. */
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

/** True for the old generic site footer (not an authored byline). */
export function isOldSiteFooter(footer: string): boolean {
  return /data-rm-static-footer/.test(footer.slice(0, footer.indexOf('>') + 1)) || /class="footer-content"/.test(footer);
}

/** The body of a page that still has its old chrome. Throws when the page has no `<body>`. */
export function olderNewsBody(html: string): string {
  const open = html.match(/<body\b[^>]*>/i);
  if (!open || open.index === undefined) throw new Error('page has no <body>');
  const start = topChromeEnd(html, open.index + open[0].length);
  const end = tailStart(html);
  if (end <= start) throw new Error('page has no body between its chrome and its scripts');
  const region = html.slice(start, end).replace(CONTENTINFO_RE, (footer) => (isOldSiteFooter(footer) ? '' : footer));
  return region.replace(/\s+$/u, '');
}

/** The body of a page that carries the frame, as the normaliser left it. */
export function framedNewsBody(html: string): string {
  const header = html.match(/<header\b[^>]*data-rm-frame="header"[^>]*>[\s\S]*?<\/header>/i);
  const footer = html.search(/<footer\b[^>]*data-rm-frame="footer"/i);
  if (!header || header.index === undefined || footer < 0) throw new Error('page has no frame header or footer');
  let body = html.slice(header.index + header[0].length, footer).trim();
  const wrapper = body.match(/^<main id="main" class="rm-older-main" tabindex="-1">\n([\s\S]*)\n<\/main>$/);
  if (wrapper) body = wrapper[1]!;
  else body = body.replace(/<main id="main"(?=[\s>])/, '<main');
  return body;
}

/** SHA-256 of a body, hex. */
export function bodyHash(body: string): string {
  return createHash('sha256').update(body, 'utf8').digest('hex');
}
