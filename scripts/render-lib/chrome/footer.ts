/**
 * @module Infrastructure/RenderLib/Chrome/Footer
 * @category Intelligence Operations / Supporting Infrastructure
 * @name Direction A frame footer builder
 *
 * @description
 * Pure, stateless string builder for the `</main>…<footer>…</footer>
 * </body></html>` block of the Direction A page frame. The footer is the
 * same on every page type (AC1.1.3): About, Open data, Privacy,
 * Accessibility, Site map and Source code, then one line of credit. Open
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
import { GITHUB_BLOB } from '../constants.js';
import type { ChromeOptions } from './types.js';
import { depth } from './helpers.js';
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
    .map(([href, key, label, isExternal]) =>
      `            <li><a href="${href}"${isExternal ? external : ''} data-i18n="frame.footer.${key}">${escapeHtml(label)}</a></li>`)
    .join('\n');

  return `    <footer class="rm-frame-footer" data-rm-frame="footer" role="contentinfo">
      <div class="rm-frame-footer-inner rm-wrap">
        <nav class="rm-frame-footer-nav" aria-label="${escapeHtml(text.label)}" data-i18n-attr="aria-label:frame.footer.label">
          <ul class="rm-frame-footer-list" role="list">
${items}
          </ul>
        </nav>
        <p class="rm-frame-credit" data-i18n="frame.footer.credit">${escapeHtml(text.credit)}</p>
      </div>
    </footer>`;
}

/**
 * Build the complete `</main>…<footer>…</footer></body></html>` block.
 */
export function buildFooterHtml(opts: ChromeOptions): string {
  return `    </main>
${buildFrameFooter({ lang: opts.lang, canonicalPath: opts.canonicalPath })}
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
