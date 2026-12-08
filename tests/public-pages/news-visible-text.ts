/**
 * @file tests/public-pages/news-visible-text.ts
 * @description Test-side oracle for the visible text of a generated news
 * article, used by `news-baseline.json` and the article tests (US-0405 U4,
 * US1.7 AC1.7.2, FR5.1).
 *
 * The visible text is the text of `article.rm-article` without its
 * scripts, styles and decorative parts (elements with `aria-hidden="true"`),
 * read as the sequence of its words and numbers (Unicode letters and
 * digits). Spacing, punctuation, separators and emoji are left out, so
 * moving a separator or dropping a decorative icon does not count as a text
 * change, while any word that is added, removed or moved does.
 *
 * A small tokenizer, not a DOM: the 486 generated pages total about 120 MB,
 * which a DOM parser reads too slowly. It is written independently of the
 * renderer, so the check does not trust the code it checks.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createHash } from 'node:crypto';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW_TEXT = new Set(['script', 'style']);
const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (_whole, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : ' ';
    }
    return NAMED[ref.toLowerCase()] ?? ' ';
  });
}

/** Where `<article class="rm-article …">` starts. Throws when there is none. */
function articleStart(html: string): number {
  const start = html.search(/<article\b[^>]*\bclass="rm-article\b/);
  if (start < 0) throw new Error('page has no article.rm-article');
  return start;
}

/** The text of the article element, without scripts, styles and `aria-hidden` subtrees. */
function articleText(html: string): string {
  const token = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g;
  token.lastIndex = articleStart(html);
  const stack: Array<{ readonly name: string; readonly hidden: boolean }> = [];
  let hiddenDepth = 0;
  let out = '';
  let pos = token.lastIndex;
  for (let m = token.exec(html); m; m = token.exec(html)) {
    if (hiddenDepth === 0 && stack.length > 0) out += ` ${html.slice(pos, m.index)} `;
    pos = m.index + m[0].length;
    if (!m[2]) continue; // a comment
    const name = m[2].toLowerCase();
    if (m[1]) {
      const at = stack.map((e) => e.name).lastIndexOf(name);
      if (at < 0) continue;
      for (const e of stack.splice(at)) if (e.hidden) hiddenDepth -= 1;
      if (stack.length === 0) return out;
      continue;
    }
    if (VOID.has(name) || m[3]!.trimEnd().endsWith('/')) continue;
    const hidden = /\baria-hidden\s*=\s*["']?true\b/i.test(m[3]!);
    if (RAW_TEXT.has(name)) {
      const closeRe = new RegExp(`</${name}`, 'ig');
      closeRe.lastIndex = pos;
      const close = closeRe.exec(html)?.index ?? -1;
      token.lastIndex = close < 0 ? html.length : close;
      pos = token.lastIndex;
      stack.push({ name, hidden: true });
      hiddenDepth += 1;
      continue;
    }
    stack.push({ name, hidden });
    if (hidden) hiddenDepth += 1;
  }
  throw new Error('article.rm-article is not closed');
}

/** The words and numbers of the article's visible text, joined by single spaces. */
export function articleVisibleText(html: string): string {
  return decodeEntities(articleText(html)).match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? '';
}

/** SHA-256 (hex) of {@link articleVisibleText}. */
export function articleVisibleTextHash(html: string): string {
  return createHash('sha256').update(articleVisibleText(html), 'utf8').digest('hex');
}
