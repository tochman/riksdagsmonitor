/**
 * @module normalize-static-html-chrome/modern/migrate
 * @description Transform a legacy static landing page to modern `rm-site-header`
 * chrome while preserving the page's hero / countdown / stats content.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { ModernTarget } from '../constants.js';
import { modernCanonicalFor } from '../targets.js';
import { buildFrameHeader, DEFAULT_MAIN_ID } from '../../render-lib/chrome/header.js';
import { buildFrameFooter } from '../../render-lib/chrome/footer.js';
import { renderModernChromeBlock } from './chrome-block.js';

/** True when the page already carries the modern header, old or Direction A. */
export function hasModernChrome(html: string): boolean {
  return /class="rm-site-header"/.test(html) || /data-rm-frame="header"/.test(html);
}

/** The modern header element (old `rm-site-header` or the Direction A frame). */
const MODERN_HEADER_RE = /<header\b[^>]*(?:class="rm-site-header"|data-rm-frame="header")[^>]*>[\s\S]*?<\/header>/i;
/** Skip links written by the old chrome, the page itself or the frame. */
const SKIP_LINK_RE = /[ \t]*<a\b[^>]*class="(?:rm-)?skip-link"[^>]*>[\s\S]*?<\/a>[ \t]*\n?/gi;
/** The page footer: the static footer, the old modern footer or the frame footer. */
const PAGE_FOOTER_RE = /<footer\b[^>]*(?:role="contentinfo"|data-rm-frame="footer")[^>]*>[\s\S]*?<\/footer>/i;

/**
 * Give the page's first `<main>` the id `main` when it has none, and return
 * the id the skip link must target (the existing one, if any).
 */
export function ensureMainId(html: string): { readonly html: string; readonly mainId: string } {
  const open = html.match(/<main\b[^>]*>/i);
  if (!open) return { html, mainId: DEFAULT_MAIN_ID };
  const existing = open[0].match(/\bid\s*=\s*"([^"]+)"/i);
  if (existing) return { html, mainId: existing[1]! };
  const withId = open[0].replace(/^<main\b/i, `<main id="${DEFAULT_MAIN_ID}"`);
  return {
    html: html.slice(0, open.index!) + withId + html.slice(open.index! + open[0].length),
    mainId: DEFAULT_MAIN_ID,
  };
}

/**
 * Put the Direction A frame on a page that already carries modern chrome:
 * the skip link (to the page's main id) and frame header replace the old
 * skip link and header, and the frame footer replaces the page footer. The
 * hero banner and everything inside `<main>` are kept. Idempotent.
 */
export function refreshFrame(html: string, target: ModernTarget): string {
  if (!MODERN_HEADER_RE.test(html)) return html;
  const { html: withMain, mainId } = ensureMainId(html);
  const canonicalPath = modernCanonicalFor(target.family, target.slug, target.lang);
  const header = buildFrameHeader({ lang: target.lang, canonicalPath, mainId }).replace(/^\s+/, '');
  let next = withMain.replace(SKIP_LINK_RE, '');
  next = next.replace(MODERN_HEADER_RE, () => header);
  const footer = buildFrameFooter({ lang: target.lang, canonicalPath }).replace(/^\s+/, '');
  next = next.replace(PAGE_FOOTER_RE, () => footer);
  return next;
}

/**
 * Extract the "preserved" content from inside the legacy `<header>` —
 * everything that is NOT site-header-nav, NOT site-language-switcher,
 * NOT the legacy theme-toggle button, and NOT the hero-banner div. This
 * keeps page-specific hero blocks (hero-header-text, election-countdown,
 * hero-stats, politician-dashboard's logo+ul secondary nav) intact and
 * re-inserts them between the modern chrome and the page's `<main>`.
 */
export function extractPreservedHeaderContent(headerInner: string): string {
  let next = headerInner;
  // Strip the three pieces the modern chrome already provides.
  next = next.replace(/<nav\s+class="site-header-nav"[\s\S]*?<\/nav>/gi, '');
  next = next.replace(/<nav\s+class="language-switcher site-language-switcher"[\s\S]*?<\/nav>/gi, '');
  next = next.replace(/<button\s+id="theme-toggle"[\s\S]*?<\/button>/gi, '');
  // Strip the legacy hero banner div — modern chrome emits its own.
  next = next.replace(/<!--\s*Hero Banner\s*-->\s*<div\s+class="hero-banner">[\s\S]*?<\/div>/i, '');
  next = next.replace(/<div\s+class="hero-banner">[\s\S]*?<\/div>/i, '');
  // Strip politician-dashboard's bare `<nav>` containing logo + ul — this is
  // a legacy secondary nav now fully covered by the modern `rm-site-nav`.
  // Only strips bare `<nav>` tags (no class attribute) wrapping a `class="logo"` div.
  next = next.replace(/<nav>\s*<div\s+class="logo">[\s\S]*?<\/nav>/gi, '');
  // Strip vestigial section comments that would otherwise dangle.
  next = next.replace(/<!--\s*Hero Title\s*-->/gi, '');
  return next.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Transform a single legacy page into modern chrome. Idempotent — returns
 * the input unchanged if the page is already modernized.
 */
export function migrateToModernChrome(html: string, target: ModernTarget): string {
  if (hasModernChrome(html)) return html;
  // Must have legacy chrome markers to convert.
  if (!/data-rm-static-primary-nav="true"/.test(html)) return html;

  // Capture the legacy region: from `<body…>` open through the FIRST
  // `</header>`. Everything before the body open stays intact (head),
  // everything after the closing `</header>` (including the page's
  // `<main>`) also stays intact.
  const bodyOpenMatch = html.match(/<body\b[^>]*>/i);
  if (!bodyOpenMatch) return html;
  const bodyOpenIdx = bodyOpenMatch.index!;
  const bodyOpenEnd = bodyOpenIdx + bodyOpenMatch[0].length;
  const headerCloseIdx = html.indexOf('</header>', bodyOpenEnd);
  if (headerCloseIdx < 0) return html;
  const legacyRegion = html.slice(bodyOpenEnd, headerCloseIdx);

  // Locate the legacy `<header>` inside that region so we can keep any
  // page-specific content that lives inside it (hero text, countdown, etc.).
  const headerOpenMatch = legacyRegion.match(/<header\b[^>]*>/i);
  const headerInner = headerOpenMatch
    ? legacyRegion.slice(headerOpenMatch.index! + headerOpenMatch[0].length)
    : '';
  const preserved = extractPreservedHeaderContent(headerInner);

  const modernBlock = renderModernChromeBlock(target, html);
  const replacement = preserved
    ? `${modernBlock}\n${preserved}\n`
    : `${modernBlock}\n`;

  return (
    html.slice(0, bodyOpenIdx) +
    replacement +
    html.slice(headerCloseIdx + '</header>'.length)
  );
}
