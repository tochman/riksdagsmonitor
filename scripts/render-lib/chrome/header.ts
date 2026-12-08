/**
 * @module Infrastructure/RenderLib/Chrome/Header
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Direction A frame header builder
 *
 * @description
 * Pure, stateless string builder for the `<body>…<header>…</header>` block
 * of the Direction A page frame (US1.1). In order: the skip link (the first
 * focusable element, to the page's main id), the name written left to right
 * with the tagline under it inside the same link (US-0405 U2, US1.4),
 * the main menu (News, Dashboards, Learn) with the current section marked
 * `aria-current="page"`, the language picker slot (filled by
 * `src/browser/i18n/switcher.ts`), the theme switch (wired by
 * `src/browser/frame/theme-switch.ts`) and the Subscribe link, which
 * `src/browser/frame/session-state.ts` swaps for "Your account" when signed in.
 *
 * Every label comes from the `frame` namespace of the locale files and
 * carries its `data-i18n` key, so the browser shows it in the reader's
 * interface language. The hero banner below the header is kept.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { LANGUAGE_META, escapeHtml } from '../../sitemap-html/index.js';
import type { Language } from '../../types/language.js';
import { FRAME_MENU, sectionForPath, type FrameSection } from '../../../src/browser/frame/current-section.js';
import type { ChromeOptions } from './types.js';
import { depth, frameListLink } from './helpers.js';
import { frameText } from './frame-text.js';

const RESPONSIVE_BANNER_WIDTHS = [480, 768, 1024, 1536] as const;

/** The default id of the page's `<main>`. */
export const DEFAULT_MAIN_ID = 'main';

function imageVariantPath(prefix: string, imagePath: string, width: number, format: 'avif' | 'webp'): string {
  return `${prefix}${imagePath.replace(/\.webp$/u, `-${width}w.${format}`)}`;
}

function responsiveSrcset(prefix: string, imagePath: string, widths: readonly number[], format: 'avif' | 'webp'): string {
  return widths.map((width) => `${imageVariantPath(prefix, imagePath, width, format)} ${width}w`).join(', ');
}

function renderHeroBanner(prefix: string, imagePath: string): string {
  if (!/^images\/riksdagsmonitor(?:news)?-banner\.webp$/u.test(imagePath)) {
    return `<img src="${prefix}${imagePath}" alt="" class="hero-banner-bg" width="1536" height="1024" loading="eager" decoding="async">`;
  }

  return `<picture class="hero-banner-picture">
        <source type="image/avif" srcset="${responsiveSrcset(prefix, imagePath, RESPONSIVE_BANNER_WIDTHS, 'avif')}" sizes="100vw">
        <source type="image/webp" srcset="${responsiveSrcset(prefix, imagePath, RESPONSIVE_BANNER_WIDTHS, 'webp')}" sizes="100vw">
        <img src="${prefix}${imagePath}" alt="" class="hero-banner-bg" width="1536" height="1024" loading="eager" decoding="async" fetchpriority="high">
      </picture>`;
}

/** What the frame header needs to know about a page. */
export interface FrameHeaderOptions {
  readonly lang: Language;
  /** Site-root-relative path of the page, used for relative links and the section. */
  readonly canonicalPath: string;
  /** The id of the page's `<main>`. Defaults to {@link DEFAULT_MAIN_ID}. */
  readonly mainId?: string;
  /** The section to mark as current; `null` marks none; omitted means worked out from the path. */
  readonly currentSection?: FrameSection | null;
}

/** `?lang=sv` for Swedish pages; English pages carry no query. */
export function langQuery(lang: Language): string {
  return lang === 'en' ? '' : `?lang=${lang}`;
}

/**
 * Build the skip link and the frame `<header>`, without the `<body>` and
 * `<main>` tags around them. The static-page pass uses this directly.
 */
export function buildFrameHeader(opts: FrameHeaderOptions): string {
  const text = frameText(opts.lang);
  const meta = LANGUAGE_META[opts.lang];
  const prefix = depth(opts.canonicalPath);
  const query = langQuery(opts.lang);
  const mainId = opts.mainId ?? DEFAULT_MAIN_ID;
  const current = opts.currentSection === undefined ? sectionForPath(opts.canonicalPath) : opts.currentSection;

  const menuItems = FRAME_MENU.map((item) => {
    const label = text.menu[item.section];
    const currentAttr = item.section === current ? ' aria-current="page"' : '';
    return frameListLink(`${prefix}${item.path}${query}`, label, ` data-rm-frame-item="${item.section}"${currentAttr}`, item.key);
  }).join('\n');

  return `    <a class="rm-skip-link" href="#${escapeHtml(mainId)}" data-rm-frame-item="skip" data-i18n="frame.skipLink">${escapeHtml(text.skipLink)}</a>
    <header class="rm-frame-header" data-rm-frame="header" role="banner">
      <div class="rm-frame-header-inner rm-wrap">
        <a class="rm-frame-name" href="${prefix}index.html${query}" data-rm-frame-item="name"><span class="rm-ltr" dir="ltr" lang="sv">Riksdagsmonitor</span><span class="rm-frame-tagline" data-i18n="frame.tagline">${escapeHtml(text.tagline)}</span></a>
        <nav class="rm-frame-menu" aria-label="${escapeHtml(text.menuLabel)}" data-i18n-attr="aria-label:frame.menuLabel">
          <ul class="rm-frame-menu-list" role="list" data-rm-frame-menu data-rm-members-label="${escapeHtml(text.menu.members)}">
${menuItems}
          </ul>
        </nav>
        <div class="rm-frame-tools">
          <span class="rm-frame-language" data-rm-frame-item="language"><span class="rm-lang-picker-slot" data-rm-language-slot><span class="rm-lang-picker-current" aria-hidden="true">${escapeHtml(meta.nativeName)}</span></span></span>
          <button id="theme-toggle" class="rm-theme-switch" type="button" aria-pressed="false" data-rm-theme-switch data-rm-frame-item="theme" data-i18n="frame.theme.label">${escapeHtml(text.theme.label)}</button>
          <a class="rm-frame-account" href="${prefix}subscribe/index.html${query}" data-rm-account-link data-rm-account-label="${escapeHtml(text.account)}" data-rm-frame-item="account" data-i18n="frame.subscribe">${escapeHtml(text.subscribe)}</a>
        </div>
      </div>
    </header>`;
}

/**
 * Build the complete `<body>` opening, the frame header, the hero banner
 * and the `<main>` opening tag.
 */
export function buildHeaderHtml(opts: ChromeOptions): string {
  const prefix = depth(opts.canonicalPath);
  const mainId = opts.mainId ?? DEFAULT_MAIN_ID;
  const heroBannerImage = opts.heroBannerImage ?? 'images/riksdagsmonitor-banner.webp';
  const frame = buildFrameHeader({
    lang: opts.lang,
    canonicalPath: opts.canonicalPath,
    mainId,
    ...(opts.currentSection !== undefined ? { currentSection: opts.currentSection } : {}),
  });

  return `<body class="rm-article-body${opts.bodyClass ? ' ' + escapeHtml(opts.bodyClass) : ''}">
${frame}${(opts.heroBanner ?? false) ? `
    <div class="hero-banner" aria-hidden="true">
      ${renderHeroBanner(prefix, heroBannerImage)}
    </div>` : ''}
${opts.breadcrumbHtml ?? ''}
    <main id="${escapeHtml(mainId)}" class="rm-article-main" tabindex="-1">`;
}
