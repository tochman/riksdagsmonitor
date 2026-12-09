/**
 * Vite Configuration for Riksdagsmonitor
 *
 * Static HTML/CSS site with multi-language support.
 * Deployed to CloudFront / S3.
 *
 * **Trust model:** every first-party resource (CSS, JS, fonts, images,
 * static HTML) is served from infrastructure we own end-to-end
 * (Hack23 S3 bucket → Hack23 CloudFront distribution → riksdagsmonitor.com).
 * Per the platform "trust S3 / CloudFront" classification we do **not**
 * apply Subresource Integrity to first-party assets — TLS + bucket
 * policy + CloudFront WAF are the controlling integrity boundary.
 * `vite-plugin-sri-gen` was removed (it added integrity attributes that
 * any post-build content rewrite would invalidate, breaking cached pages).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createLogger, defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import staticPagesPlugin from './scripts/vite-plugin-static-pages.js';
import swBuildIdPlugin from './scripts/vite-plugin-sw-build-id.js';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * Custom Vite logger that suppresses the `vite:build-html` advisory
 * warning emitted for legacy translated articles that load Chart.js as a
 * classic UMD script via `<script src="../js/lib/chart.umd.4.4.1.js">`
 * and `<script src="../js/chart-init.js">`.
 *
 * Vite's HTML transformer prints "<script src="…"> in "/news/…html"
 * can't be bundled without type=\"module\" attribute" because it cannot
 * rewrite a classic-script `src` into a hashed `/assets/…` import. That
 * is intentional: chart.umd is a UMD bundle that exposes `window.Chart`,
 * and chart-init.js is a classic module that consumes it. Both are
 * deployed verbatim to S3 by `.github/workflows/deploy-s3.yml` and are
 * intentionally trusted by the platform (per the "trust S3 / CloudFront"
 * classification — no SRI required on first-party JS, see commit
 * "trust S3/CloudFront — drop SRI on first-party JS").
 *
 * Suppressing only this exact message keeps every other Vite warning
 * visible. Other Vite logging (errors, info, debug) is left untouched.
 */
const VITE_BUILD_HTML_BUNDLE_WARNING_RE =
  /can't be bundled without type="module" attribute/;
function createSuppressingLogger() {
  const base = createLogger();
  return {
    ...base,
    warn(msg, opts) {
      if (typeof msg === 'string' && VITE_BUILD_HTML_BUNDLE_WARNING_RE.test(msg)) {
        return;
      }
      base.warn(msg, opts);
    },
    warnOnce(msg, opts) {
      if (typeof msg === 'string' && VITE_BUILD_HTML_BUNDLE_WARNING_RE.test(msg)) {
        return;
      }
      base.warnOnce(msg, opts);
    },
  };
}

export default defineConfig({
  // Base configuration
  root: '.',
  base: '/',

  // Suppress only the `vite:build-html` "can't be bundled without
  // type=module" warning for legacy chart.umd/chart-init UMD scripts.
  // Those scripts are first-party, served from our own S3/CloudFront
  // and explicitly trusted (no SRI required).
  customLogger: createSuppressingLogger(),
  
  // Server configuration for local development
  server: {
    port: 8080,
    host: '0.0.0.0',
    strictPort: true,
    open: true
  },
  
  // Preview server (production build preview)
  preview: {
    port: 4173,
    host: '0.0.0.0',
    strictPort: true
  },
  
  // Build configuration
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,

    // Generate the Vite manifest so `static-pages-emit` can resolve
    // the bundled `styles.css` filename without scanning `dist/assets/`.
    manifest: true,

    // Generate source maps for debugging
    sourcemap: true,

    // Code splitting configuration
    rollupOptions: {
      input: {
        // Home, politician and dashboard pages exist once, in English, and
        // are translated in the browser (src/browser/i18n).
        main: './index.html',
        // Sitemaps, political-intelligence, the news list and the
        // news/* article pages are emitted by the
        // `static-pages-emit` plugin (see scripts/vite-plugin-
        // static-pages.js). They are static HTML whose only module
        // script is i18n-entry (below); routing them through Rollup just to
        // rewrite a single `styles.css` href bloated the module
        // graph to 4 250+ entries and OOM'd the `rendering chunks`
        // phase at the default ~4 GB Node heap (release run
        // 25133177267, PR #2117). The plugin handles the rewrite
        // (with SHA-384 SRI on the CSS link) at O(n) time and
        // O(largest-page) memory.
        // Additional pages
        'politician-dashboard': './politician-dashboard.html',
        // Dashboard pages (real <script type="module"> entries)
        'dashboard/index': './dashboard/index.html',
        // Translation layer + language picker for the news list and the
        // static article pages (emitted by static-pages-emit, which rewrites
        // their /src/browser/i18n-entry.ts tag to this chunk).
        'i18n-entry': './src/browser/i18n-entry.ts',
        // CIA hub bundle. Only dashboard/index.html loads it now that the
        // per-language copies are gone; an explicit entry keeps the
        // `assets/js/cia-entry-<hash>.js` name the deploy checks expect
        // instead of folding it into the page chunk.
        'cia-entry': './src/browser/cia-entry.ts',
      },
      output: {
        // Manual chunk splitting for optimal loading
        manualChunks(id) {
          if (id.includes('chart.js') || id.includes('chartjs-plugin-annotation')) {
            return 'chart';
          }
          if (id.includes('/node_modules/d3') || id.includes('/node_modules/d3-')) {
            return 'd3';
          }
          if (id.includes('papaparse')) {
            return 'papa';
          }
        },
        
        // Asset file naming.
        //
        // The main `styles.css` bundle is intentionally emitted at a
        // STABLE, NON-HASHED URL (`assets/styles.css`).  Rationale:
        //   1. External consumers (RSS, bookmarks, third-party embeds)
        //      can rely on a single canonical URL forever.
        //   2. Browsers that hold cached HTML (max-age=3600) keep
        //      working across deploys — no chance of `<link href>`
        //      pointing at an `assets/styles-<hash>.css` that
        //      `aws s3 sync --delete` has already removed.
        //   3. Cache freshness is handled by `Cache-Control:
        //      public, max-age=3600, must-revalidate` + ETag (set
        //      in scripts/deploy-s3.sh) — no content-hashed URL needed.
        // All other assets (images, fonts, JS chunks) keep their
        // content-hashed filenames so they can ship with
        // `Cache-Control: max-age=31536000, immutable`.
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'styles.css') {
            return `assets/styles.css`;
          }
          if (/\.(png|jpe?g|svg|gif|tiff|bmp|ico|webp|avif)$/i.test(assetInfo.name)) {
            return `assets/images/[name]-[hash][extname]`;
          }

          if (/\.(woff2?|eot|ttf|otf)$/i.test(assetInfo.name)) {
            return `assets/fonts/[name]-[hash][extname]`;
          }

          return `assets/[name]-[hash][extname]`;
        },
        
        // JS file naming
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js'
      }
    },
    
    // Minification (use Vite default: esbuild)
    minify: 'esbuild',
    esbuild: {
      drop: ['console', 'debugger']
    },
    
    // CSS options
    cssMinify: true,
    
    // Asset optimization
    assetsInlineLimit: 4096, // 4kb - inline small assets as base64
    
    // Performance budgets
    chunkSizeWarningLimit: 1000 // 1000kb warning
  },
  
  // Plugins
  plugins: [
    // NOTE: `vite-plugin-sri-gen` was intentionally removed.
    // All first-party assets (CSS / JS / fonts / images) are served
    // from the Hack23-owned S3 → CloudFront pipeline; integrity is
    // enforced by TLS + bucket policy + WAF rather than SRI hashes.
    // SRI was actively harmful here because the deploy-time
    // purge/minify pipeline rewrites bytes after Vite has stamped
    // integrity attributes into HTML — every cached page would then
    // refuse to load the stylesheet on the next visit. See
    // commit message and `scripts/vite-plugin-static-pages.js`
    // header for the full root-cause writeup.

    // Emit the ~3 540 static HTML pages (news articles, news/index_*,
    // sitemap_*, political-intelligence_*) outside Rollup's module
    // graph. See scripts/vite-plugin-static-pages.js for the full
    // root-cause analysis — short version: routing them through
    // rollupOptions.input bloated the graph past the 4 GB Node heap.
    staticPagesPlugin({
      projectRoot,
      outDir: 'dist',
      pageSets: [
        {
          label: 'news-articles',
          sources: [{ path: 'news', recurse: true }],
        },
        {
          label: 'sitemaps',
          sources: [
            { path: 'sitemap.html' },
            { path: 'sitemap_sv.html' },
            { path: 'sitemap_da.html' },
            { path: 'sitemap_no.html' },
            { path: 'sitemap_fi.html' },
            { path: 'sitemap_de.html' },
            { path: 'sitemap_fr.html' },
            { path: 'sitemap_es.html' },
            { path: 'sitemap_nl.html' },
            { path: 'sitemap_ar.html' },
            { path: 'sitemap_he.html' },
            { path: 'sitemap_ja.html' },
            { path: 'sitemap_ko.html' },
            { path: 'sitemap_zh.html' },
          ],
        },
        {
          label: 'political-intelligence',
          sources: [
            { path: 'political-intelligence.html' },
            { path: 'political-intelligence_sv.html' },
            { path: 'political-intelligence_da.html' },
            { path: 'political-intelligence_no.html' },
            { path: 'political-intelligence_fi.html' },
            { path: 'political-intelligence_de.html' },
            { path: 'political-intelligence_fr.html' },
            { path: 'political-intelligence_es.html' },
            { path: 'political-intelligence_nl.html' },
            { path: 'political-intelligence_ar.html' },
            { path: 'political-intelligence_he.html' },
            { path: 'political-intelligence_ja.html' },
            { path: 'political-intelligence_ko.html' },
            { path: 'political-intelligence_zh.html' },
          ],
        },
        {
          // The 9 specialised political-intelligence dashboard pages
          // (anomaly-detection, coalitions, committees, election-cycle,
          // ministers, parties, pre-election, risk, seasonal-patterns)
          // with the 4 free views, kept by hand since US-0405 U5 retired
          // the generator that once sliced them out of index.html.
          //
          // They inherit `<script type="module" src="/src/browser/main.ts">`
          // from index.html, so staticPagesPlugin rewrites that tag to the
          // hashed `/assets/js/main-<hash>.js` bundle (see MODULE_SCRIPT_RE
          // in scripts/vite-plugin-static-pages.js). Without this rewrite,
          // S3/CloudFront serves /src/browser/main.ts as index.html
          // (text/html) → the browser silently rejects loading HTML as a
          // JS module → dashboards render empty (no charts, no data).
          //
          // Without this entry vite preview returned 404 for /dashboards/*.html
          // (every Cypress assertion in cypress/e2e/dashboards.cy.js failed —
          // 1 passing / 20 failing in run 25549240331).
          label: 'dashboards',
          sources: [{ path: 'dashboards', recurse: false }],
        },
        {
          // The public pages written by the U4 generators: Learn (index
          // plus one page per lesson and language, scripts/generate-learn),
          // the open-data list and the privacy page in English and Swedish
          // (scripts/generate-content-pages). They load
          // `/src/browser/i18n-entry.ts`, which this plugin rewrites to the
          // hashed i18n-entry chunk. The billing pages (U6), Subscribe and
          // the account page, load `/src/browser/main.ts` instead, which
          // lazy-loads their modules; it is rewritten the same way. The
          // members' area and the sign-in page (U8) do the same, and so do
          // the profile pages (US-0106 U2), one per current member and
          // minister under profiles/{members,ministers}/<person id>.html.
          label: 'public-pages',
          sources: [
            { path: 'learn', recurse: true },
            { path: 'open-data', recurse: true },
            { path: 'privacy.html' },
            { path: 'privacy_sv.html' },
            { path: 'subscribe', recurse: true },
            { path: 'account', recurse: true },
            { path: 'members', recurse: true },
            { path: 'sign-in', recurse: true },
            { path: 'profiles', recurse: true },
          ],
        },
      ],
    }),

    // Substitute `__BUILD_ID__` in `public/sw.js` with a per-build
    // unique identifier (commit SHA → git rev-parse → timestamp) and
    // emit `dist/sw.js`. See scripts/vite-plugin-sw-build-id.js.
    // Runs after staticPagesPlugin so dist/ exists.
    swBuildIdPlugin({ projectRoot, outDir: 'dist' })
  ],
  
  // Optimizations
  optimizeDeps: {
    include: ['chart.js', 'chartjs-plugin-annotation', 'd3']
  },
  
  // CSS configuration
  css: {
    devSourcemap: true
  }
});
