/**
 * @module Frame/CurrentSection
 * @description Which main-menu section a page belongs to, worked out from
 * its path, and the menu itself. Shared by the header builder
 * (`scripts/render-lib/chrome/header.ts`) and the browser frame, so both mark
 * the same item with `aria-current="page"` (AC1.1.2).
 *
 * @license Apache-2.0
 */

/** A main-menu section. `members` is only shown when signed in. */
export type FrameSection = 'news' | 'dashboards' | 'learn' | 'members';

/**
 * One main-menu item. Its label is not stored here: it is the locale text
 * `frame.menu.<section>` (the one source of frame labels), read by the
 * header builder at build time and by i18next in the browser.
 */
export interface FrameMenuItem {
  readonly section: FrameSection;
  /** Site-root-relative path of the section's landing page. */
  readonly path: string;
  /** Interface-text key of the label (`frame` namespace). */
  readonly key: `frame.menu.${FrameSection}`;
}

/** The public main menu, in order. */
export const FRAME_MENU: readonly FrameMenuItem[] = [
  { section: 'news', path: 'news/index.html', key: 'frame.menu.news' },
  { section: 'dashboards', path: 'dashboard/index.html', key: 'frame.menu.dashboards' },
  { section: 'learn', path: 'learn/index.html', key: 'frame.menu.learn' },
];

/** The menu item added for signed-in visitors (AC8.3.2). */
export const MEMBERS_MENU_ITEM: FrameMenuItem = {
  section: 'members',
  path: 'members/index.html',
  key: 'frame.menu.members',
};

/** First path segment of each section. */
const SECTION_PREFIXES: ReadonlyArray<readonly [RegExp, FrameSection]> = [
  [/^news(?:\/|$)/, 'news'],
  [/^(?:dashboard|dashboards)(?:\/|$)/, 'dashboards'],
  [/^politician-dashboard(?:_[a-z]{2})?\.html$/, 'dashboards'],
  [/^learn(?:\/|$)/, 'learn'],
  [/^members(?:\/|$)/, 'members'],
];

/**
 * The section of the page at `path` (`news/index.html`, `/dashboards/risk.html?lang=de`, …),
 * or `null` for the homepage and pages outside the menu.
 */
export function sectionForPath(path: string): FrameSection | null {
  const clean = path.replace(/[?#].*$/, '').replace(/^\/+/, '');
  for (const [pattern, section] of SECTION_PREFIXES) {
    if (pattern.test(clean)) return section;
  }
  return null;
}
