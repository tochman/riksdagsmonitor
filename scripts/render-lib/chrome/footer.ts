/**
 * @module Infrastructure/RenderLib/Chrome/Footer
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Direction A frame footer builder
 *
 * @description
 * Pure, stateless string builder for the `</main>…<footer>…</footer>
 * </body></html>` block of the Direction A page frame. The footer is the
 * same on every page type (AC1.1.3): About, Open data, Privacy,
 * Accessibility, Site map and Source code, then the language row (the 14
 * interface languages by their own names, linking to this page's own
 * English or Swedish file where it has one, else to the English page with
 * `?lang=`; US-0405 U2, US1.5), then one line of credit. Open
 * data and Privacy are the site's own pages (U4, AC2.4.1, AC8.10.1). Labels come from the
 * `frame.footer` locale texts with their `data-i18n` keys.
 *
 * The closing script injects the unhashed Mermaid and back-to-top runtimes.
 * The old `/js/theme-toggle.js` is gone: the theme switch is wired by
 * `src/browser/frame/theme-switch.ts`.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { escapeHtml } from '../../sitemap-html/index.js';
import type { Language } from '../../types/language.js';
import { LANGUAGE_INFO, SUPPORTED_LANGUAGES, type UiLanguage } from '../../../src/browser/i18n/languages.js';
import { GITHUB_BLOB } from '../constants.js';
import type { ChromeOptions } from './types.js';
import { depth, frameListLink } from './helpers.js';
import { frameText } from './frame-text.js';

/** The source repository. */
export const SOURCE_CODE_URL = 'https://github.com/Hack23/riksdagsmonitor';
/** Hack23's page about Riksdagsmonitor. */
export const ABOUT_URL = 'https://www.hack23.com/riksdagsmonitor.html';
/** The site's open-data page (U4): every CSV with its size and a download link. */
export const OPEN_DATA_PATH = 'open-data/index.html';
/**
 * Where the accessibility statement lives until a page of its own exists.
 * Open question for U4: the statement is today a section of CONTRIBUTING.md.
 */
export const ACCESSIBILITY_URL = `${GITHUB_BLOB}/CONTRIBUTING.md`;

/** What the frame footer needs to know about a page. */
export interface FrameFooterOptions {
  readonly lang: Language;
  readonly canonicalPath: string;
  /**
   * Site-root-relative paths of this page in the content languages, when the
   * generator knows them (an article's `-en`/`-sv` files, `privacy_sv.html`).
   * Without them every other language is a `?lang=` link to this page.
   */
  readonly alternates?: Partial<Record<Language, string>>;
}

/**
 * Where the footer link for `code` goes, site-root relative (AC1.5.2):
 * English to the English page with no query, Swedish to the page's own
 * Swedish file where one exists, and every other language to the English
 * page with `?lang=<code>`, which the browser i18n layer translates.
 */
export function languageHref(code: UiLanguage, opts: FrameFooterOptions): string {
  if (code === opts.lang) return opts.canonicalPath;
  const own = (opts.alternates as Partial<Record<string, string>> | undefined)?.[code];
  if (own) return own;
  const english = opts.alternates?.en;
  if (code === 'en') return english ?? `${opts.canonicalPath}?lang=en`;
  return `${english ?? opts.canonicalPath}?lang=${code}`;
}

/** The footer language row: the 14 languages by their own names (US1.5, FR2.3). */
function languageRow(opts: FrameFooterOptions, label: string, prefix: string): string {
  const items = SUPPORTED_LANGUAGES.map((code) => {
    const info = LANGUAGE_INFO[code];
    const dir = info.dir === 'rtl' ? ' dir="rtl"' : '';
    const current = code === opts.lang ? ' aria-current="true"' : '';
    const attrs = ` lang="${info.hreflang}" hreflang="${info.hreflang}"${dir}${current} data-rm-frame-language="${code}"`;
    return frameListLink(`${prefix}${languageHref(code, opts)}`, info.nativeName, attrs);
  }).join('\n');
  return `        <nav class="rm-frame-languages" aria-label="${escapeHtml(label)}" data-i18n-attr="aria-label:frame.footer.languages">
          <ul class="rm-frame-languages-list" role="list">
${items}
          </ul>
        </nav>`;
}

/** Build the frame `<footer>` element on its own. */
export function buildFrameFooter(opts: FrameFooterOptions): string {
  const text = frameText(opts.lang).footer;
  const prefix = depth(opts.canonicalPath);
  const sitemapFile = opts.lang === 'en' ? 'sitemap.html' : `sitemap_${opts.lang}.html`;
  const privacyFile = opts.lang === 'sv' ? 'privacy_sv.html' : 'privacy.html';
  const external = ' rel="noopener noreferrer"';
  const links: ReadonlyArray<readonly [string, string, string, boolean]> = [
    [ABOUT_URL, 'about', text.about, true],
    [`${prefix}${OPEN_DATA_PATH}`, 'openData', text.openData, false],
    [`${prefix}${privacyFile}`, 'privacy', text.privacy, false],
    [ACCESSIBILITY_URL, 'accessibility', text.accessibility, true],
    [`${prefix}${sitemapFile}`, 'sitemap', text.sitemap, false],
    [SOURCE_CODE_URL, 'sourceCode', text.sourceCode, true],
  ];
  const items = links
    .map(([href, key, label, isExternal]) => frameListLink(href, label, isExternal ? external : '', `frame.footer.${key}`))
    .join('\n');

  return `    <footer class="rm-frame-footer" data-rm-frame="footer" role="contentinfo">
      <div class="rm-frame-footer-inner rm-wrap">
        <nav class="rm-frame-footer-nav" aria-label="${escapeHtml(text.label)}" data-i18n-attr="aria-label:frame.footer.label">
          <ul class="rm-frame-footer-list" role="list">
${items}
          </ul>
        </nav>
${languageRow(opts, text.languages, prefix)}
        <p class="rm-frame-credit" data-i18n="frame.footer.credit">${escapeHtml(text.credit)}</p>
      </div>
    </footer>`;
}

/**
 * Build the complete `</main>…<footer>…</footer></body></html>` block.
 */
export function buildFooterHtml(opts: ChromeOptions): string {
  return `    </main>
${buildFrameFooter({
    lang: opts.lang,
    canonicalPath: opts.canonicalPath,
    ...(opts.hreflangAlternates ? { alternates: opts.hreflangAlternates } : {}),
  })}
    <!-- Mermaid + back-to-top bootstrap.
         The src strings below are imperatively assembled at runtime so that
         Vite's HTML/script-tag transformer does NOT try to bundle, hash and
         re-emit the underlying modules under \`/assets/…\`. The unhashed
         runtime files live under \`/js/lib/\` and \`/js/\` and are deployed
         verbatim to S3 by \`.github/workflows/deploy-s3.yml\`. -->
    <script>
      (function () {
        function inject(src, isModule) {
          var s = document.createElement('script');
          if (isModule) s.type = 'module';
          else s.defer = true;
          s.src = src;
          document.head.appendChild(s);
        }
        if (document.querySelector('pre.mermaid')) inject('/js/lib/mermaid-init.mjs', true);
        inject('/js/back-to-top.js', true);
      })();
    </script>
  </body>
</html>
`;
}
