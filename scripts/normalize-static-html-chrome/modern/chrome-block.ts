/**
 * @module normalize-static-html-chrome/modern/chrome-block
 * @description Build the Direction A frame block (skip link, frame header,
 * hero banner) for a legacy static page being migrated, with the skip link
 * pointing at the page's own `<main>` id and the hreflang alternates set.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { buildHeaderHtml, DEFAULT_MAIN_ID } from '../../render-lib/chrome/header.js';
import type { ModernTarget } from '../constants.js';
import {
  modernAlternatesFor,
  modernCanonicalFor,
} from '../targets.js';

/**
 * Extract the existing `<title>…</title>` text, trimmed, for the page title.
 */
export function extractTitle(html: string): string {
  const m = html.match(/<title>([\s\S]*?)<\/title>/i);
  if (!m) return 'Riksdagsmonitor';
  return m[1]!.replace(/\s+/g, ' ').trim();
}

/**
 * Read the existing body class list (excluding `rm-article-body`, which the
 * modern chrome adds itself).
 */
export function extractBodyClass(html: string): string {
  const m = html.match(/<body\b([^>]*)>/i);
  if (!m) return '';
  const attrs = m[1]!;
  const cm = attrs.match(/\bclass\s*=\s*"([^"]*)"/i);
  if (!cm) return '';
  return cm[1]!
    .split(/\s+/)
    .filter((c) => c && c !== 'rm-article-body')
    .join(' ')
    .trim();
}

/**
 * Read the id of the page's `<main>` element, which the skip link targets.
 * Defaults to `main` when the page's `<main>` has no id.
 */
export function extractMainId(html: string): string {
  const m = html.match(/<main\b[^>]*\bid\s*=\s*"([^"]+)"/i);
  return m ? m[1]! : DEFAULT_MAIN_ID;
}

/**
 * Render the frame block (everything from `<body…>` up through `</header>`
 * and the hero banner) for a single page. The trailing `<main …>` produced
 * by `buildHeaderHtml` is stripped: pages keep their existing `<main>`.
 */
export function renderModernChromeBlock(target: ModernTarget, html: string): string {
  const pageTitle = extractTitle(html);
  const bodyClass = extractBodyClass(html);
  const canonicalPath = modernCanonicalFor(target.family, target.slug, target.lang);
  const built = buildHeaderHtml({
    lang: target.lang,
    title: pageTitle,
    description: '',
    canonicalPath,
    hreflangAlternates: modernAlternatesFor(target.family, target.slug),
    mainId: extractMainId(html),
    bodyClass: bodyClass || undefined,
    heroBanner: true,
  });
  return built.replace(/\n?\s*<main\b[^>]*>\s*$/i, '\n');
}
