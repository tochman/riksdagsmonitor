/**
 * Vitest unit tests — Specialised dashboard pages (PR #2349)
 *
 * Each of the 9 dashboards lives once at /dashboards/<slug>.html and is
 * translated in the browser into 14 languages. This suite asserts the structural,
 * SEO and accessibility contract of every generated page without requiring
 * a browser.
 *
 * What it covers, per page:
 *   - File exists and has plausible size (> 8 KB, < 80 KB)
 *   - <html lang="en" dir="ltr"> (the head script switches it in the browser)
 *   - Canonical URL points at the correct slug
 *   - hreflang chain has all 14 `?lang=` variants + x-default ("nb" for Norwegian)
 *   - Open Graph + Twitter Card meta tags present
 *   - JSON-LD @graph parses and contains a BreadcrumbList
 *   - Dashboard container ID (e.g. #party-dashboard) is present
 *   - "Back to home" navigation present
 *   - Related-dashboards <aside> links to the other 8 dashboards (and
 *     never to itself)
 *   - No double-escaped HTML entities (&amp;amp;, &amp;lt; …) — regression
 *     guard for the build-script bug fixed in this commit
 *
 * Plus index.html hub guards:
 *   - #political-intelligence-dashboards section exists
 *   - Hub links to every dashboard slug in the matching language
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const DASHBOARDS = [
  { slug: 'parties',            id: 'party-dashboard' },
  { slug: 'election-cycle',     id: 'election-cycle-dashboard' },
  { slug: 'committees',         id: 'committee-dashboard' },
  { slug: 'coalitions',         id: 'coalition-dashboard' },
  { slug: 'seasonal-patterns',  id: 'seasonal-patterns-dashboard' },
  { slug: 'pre-election',       id: 'pre-election-dashboard' },
  { slug: 'anomaly-detection',  id: 'anomaly-detection-dashboard' },
  { slug: 'ministers',          id: 'ministry-dashboard' },
  { slug: 'risk',               id: 'risk-dashboard' },
];

/**
 * Related dashboards of the pages rebuilt on their refined boards (US-0106 U10: Committees, U13: Election cycle,
 * U14: Pre-election, U15: Seasonal patterns, U16: Anomaly detection, U8: Parties, U9: Coalitions, U11: Ministers).
 */
const RELATED_ON_BOARD = {
  parties: ['coalitions', 'government-alignment', 'politician'],
  coalitions: ['parties', 'government-alignment', 'close-votes'],
  ministers: ['committees', 'government-alignment', 'politician'],
  committees: ['committee-workload', 'ministers', 'close-votes'],
  'election-cycle': ['pre-election', 'seasonal-patterns', 'anomaly-detection'],
  'pre-election': ['election-cycle', 'seasonal-patterns', 'parties'],
  'seasonal-patterns': ['election-cycle', 'anomaly-detection', 'pre-election'],
  'anomaly-detection': ['seasonal-patterns', 'election-cycle', 'attendance'],
  // US-0106 U17: Risk lists Politician, Parties and Attendance, as its board does.
  risk: ['politician', 'parties', 'attendance'],
};

/** A related dashboard that is not under `dashboards/`: the Members (politician) dashboard sits at the site root. */
const RELATED_HREF = { politician: '../politician-dashboard.html' };

// Each dashboard exists once, in English; the browser translates it into
// 14 languages (src/browser/i18n). Language variants are `?lang=` URLs.
const LANGUAGES = [
  { suffix: '', hreflang: 'en', dir: 'ltr' },
];
const UI_LANGUAGES = [
  ['en', 'en'], ['sv', 'sv'], ['da', 'da'], ['no', 'nb'], ['fi', 'fi'], ['de', 'de'], ['fr', 'fr'],
  ['es', 'es'], ['nl', 'nl'], ['ar', 'ar'], ['he', 'he'], ['ja', 'ja'], ['ko', 'ko'], ['zh', 'zh'],
];

const ROOT = process.cwd();
const readPage = (relPath) => readFileSync(resolve(ROOT, relPath), 'utf-8');

describe('Specialised dashboard pages — structural contract', () => {
  describe.each(DASHBOARDS)('$slug', ({ slug, id }) => {
    describe.each(LANGUAGES)('$hreflang variant', ({ suffix, hreflang, dir }) => {
      const filename = `dashboards/${slug}${suffix}.html`;
      let html;

      it('file exists', () => {
        expect(existsSync(resolve(ROOT, filename)), `Missing: ${filename}`).toBe(true);
        html = readPage(filename);
      });

      it('plausible size (8 KB – 80 KB)', () => {
        html ||= readPage(filename);
        expect(html.length).toBeGreaterThan(8 * 1024);
        expect(html.length).toBeLessThan(80 * 1024);
      });

      it(`<html lang> attribute matches BCP-47 ${hreflang}`, () => {
        html ||= readPage(filename);
        // Norwegian dashboard pages emit lang="nb" (BCP-47), matching hreflang
        expect(html).toMatch(new RegExp(`<html\\s+lang="${hreflang}"`));
      });

      it(`dir attribute is ${dir}`, () => {
        html ||= readPage(filename);
        if (dir === 'rtl') {
          expect(html).toMatch(/<html[^>]*\sdir="rtl"/);
        } else {
          expect(html).toMatch(/<html[^>]*\sdir="ltr"/);
        }
      });

      it('canonical link points at the correct slug + language', () => {
        html ||= readPage(filename);
        const expectedCanonical =
          `https://riksdagsmonitor.com/dashboards/${slug}${suffix}.html`;
        expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}">`);
      });

      it('hreflang chain has all 14 languages as ?lang= links + x-default', () => {
        html ||= readPage(filename);
        const base = `https://riksdagsmonitor.com/dashboards/${slug}.html`;
        for (const [code, tag] of UI_LANGUAGES) {
          const href = code === 'en' ? base : `${base}?lang=${code}`;
          expect(html).toContain(`<link rel="alternate" hreflang="${tag}" href="${href}">`);
        }
        expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${base}">`);
        // Regression guard: never emit hreflang="no" — must be BCP-47 "nb"
        expect(html).not.toMatch(/hreflang="no"/);
      });

      it('carries the language head script and i18n keys', () => {
        html ||= readPage(filename);
        expect(html).toContain('<script data-rm-i18n-head>');
        expect(html).toMatch(/data-i18n(-html)?="dashboards\./);
      });

      it('Open Graph + Twitter Card meta present', () => {
        html ||= readPage(filename);
        expect(html).toMatch(/<meta property="og:type"\s+content="website">/);
        expect(html).toMatch(/<meta property="og:title"/);
        expect(html).toMatch(/<meta property="og:url"\s+content="https:\/\/riksdagsmonitor\.com\/dashboards\//);
        expect(html).toMatch(/<meta name="twitter:card"\s+content="summary_large_image">/);
      });

      it('JSON-LD @graph parses and contains a BreadcrumbList', () => {
        html ||= readPage(filename);
        const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        expect(m, 'JSON-LD <script> block missing').toBeTruthy();
        let parsed;
        expect(() => { parsed = JSON.parse(m[1]); }).not.toThrow();
        const graph = parsed['@graph'] || [parsed];
        const breadcrumb = graph.find(node => node['@type'] === 'BreadcrumbList');
        expect(breadcrumb, 'BreadcrumbList missing from JSON-LD @graph').toBeTruthy();
        expect(Array.isArray(breadcrumb.itemListElement)).toBe(true);
        expect(breadcrumb.itemListElement.length).toBeGreaterThanOrEqual(2);
      });

      it(`exposes container #${id}`, () => {
        html ||= readPage(filename);
        expect(html).toContain(`id="${id}"`);
      });

      it('has back-to-home navigation', () => {
        html ||= readPage(filename);
        expect(html).toMatch(/<nav class="dashboard-page-back"[^>]*>[\s\S]*?<a[^>]+class="back-link"[^>]*>/);
      });

      it('related-dashboards <aside> links to the other 8 dashboards (and not itself)', () => {
        html ||= readPage(filename);
        const aside = html.match(/<aside class="dashboard-related"[\s\S]*?<\/aside>/);
        expect(aside, 'related-dashboards <aside> missing').toBeTruthy();
        const asideHtml = aside[0];

        // A page rebuilt on its refined board (US-0106) lists the board's own related dashboards.
        const fromBoard = RELATED_ON_BOARD[slug];
        if (fromBoard) {
          const linked = [...asideHtml.matchAll(/data-rm-dashboard-slug="([^"]+)"/g)].map((m) => m[1]);
          expect(linked).toEqual(fromBoard);
          for (const other of fromBoard) expect(asideHtml).toContain(`href="${RELATED_HREF[other] ?? `${other}${suffix}.html`}"`);
          return;
        }

        for (const other of DASHBOARDS) {
          if (other.slug === slug) {
            // Self must NOT appear in related list
            expect(asideHtml).not.toContain(`data-rm-dashboard-slug="${other.slug}"`);
          } else {
            expect(asideHtml).toContain(`data-rm-dashboard-slug="${other.slug}"`);
            const expectedHref =
              suffix === '' ? `${other.slug}.html` : `${other.slug}${suffix}.html`;
            expect(asideHtml).toContain(`href="${expectedHref}"`);
          }
        }
      });

      it('no double-escaped HTML entities (&amp;amp; / &amp;lt; …)', () => {
        html ||= readPage(filename);
        // Regression guard for the retired page generator's double-escape bug;
        // the pages are hand-kept now (U5), and the guard stays for hand edits.
        expect(html, `double-escape detected in ${filename}`).not.toMatch(/&amp;(amp|lt|gt|quot|apos|#\d+);/);
      });

      // Regression guard: every dashboard page MUST carry the
      // back-to-top + mermaid bootstrap inject block that index.html
      // ships. The old /js/theme-toggle.js is gone (U2): the frame's
      // theme switch is wired by the bundled src/browser/frame module.
      it('ships the /js/back-to-top.js + /js/lib/mermaid-init.mjs bootstrap, without the old theme toggle', () => {
        html ||= readPage(filename);
        expect(html, `${filename} still loads /js/theme-toggle.js`).not.toContain('/js/theme-toggle.js');
        expect(html, `${filename} missing /js/back-to-top.js bootstrap`).toContain('/js/back-to-top.js');
        expect(html, `${filename} missing /js/lib/mermaid-init.mjs bootstrap`).toContain('/js/lib/mermaid-init.mjs');
        // The bootstrap must be the documented imperative-inject IIFE
        // (so Vite's HTML transformer does not try to bundle the
        // referenced modules). Anchor on the IIFE entry-point and the
        // two inject() calls in that order.
        expect(html, `${filename} bootstrap is missing the inject() IIFE wrapper`).toMatch(
          /function inject\(src,\s*isModule\)/,
        );
        expect(html, `${filename} bootstrap inject() calls missing/reordered`).toMatch(
          /(?:if \(document\.querySelector\((["'])pre\.mermaid\1\)\) )?inject\((["'])\/js\/lib\/mermaid-init\.mjs\2,\s*true\);\s*inject\((["'])\/js\/back-to-top\.js\3,\s*true\);/s,
        );
      });

      it('carries the Direction A frame with the theme switch', () => {
        html ||= readPage(filename);
        expect(html, `${filename} missing the frame header`).toContain('data-rm-frame="header"');
        expect(html, `${filename} missing the theme switch`).toContain('data-rm-theme-switch');
        expect(html, `${filename} missing the frame footer`).toContain('data-rm-frame="footer"');
      });
    });
  });
});

// ---------------------------------------------------------------------------
// W5 — English topic seed terms per dashboard. The (only) English page must
// keep them in <meta keywords>; the per-language copies they were once
// stripped from no longer exist.
// ---------------------------------------------------------------------------
const W5_EN_TOPIC_LEAK_FRAGMENTS = [
  // election-cycle
  ['election-cycle', 'election cycle'],
  ['election-cycle', 'Swedish elections'],
  ['election-cycle', 'performance timeline'],
  // parties
  ['parties', 'votes won'],
  ['parties', 'winning side'],
  ['parties', 'voting against the party'],
  // committees
  ['committees', 'committee performance'],
  ['committees', 'productivity heatmap'],
  ['committees', 'decision effectiveness'],
  // coalitions
  ['coalitions', 'parties voting alike'],
  ['coalitions', 'party pairs'],
  ['coalitions', 'government and opposition blocs'],
  // seasonal-patterns
  ['seasonal-patterns', 'seasonal patterns'],
  ['seasonal-patterns', 'votes per quarter'],
  ['seasonal-patterns', 'parliamentary calendar'],
  // pre-election
  ['pre-election', 'election autumn'],
  ['pre-election', 'usual autumn'],
  ['pre-election', 'votes in election years'],
  // anomaly-detection
  ['anomaly-detection', 'anomaly detection'],
  ['anomaly-detection', 'unusual quarters'],
  ['anomaly-detection', 'distance from normal'],
  // ministers
  ['ministers', 'bills per ministry'],
  ['ministers', 'ministers and their bills'],
  ['ministers', 'ministry bills since 2015'],
  // risk (US-0106 U17: rebuilt on its board; no "45 risk rules" any more)
  ['risk', 'risk score'],
  ['risk', 'warning signs'],
  ['risk', 'party discipline'],
];

// ---------------------------------------------------------------------------
// W5 EN sanity guard — the English dashboard page MUST keep its topic
// seed (the W5 fix is non-EN-only; over-correction would regress EN SEO).
// ---------------------------------------------------------------------------
describe('W5 — EN dashboard pages preserve their English topic seed (no over-correction)', () => {
  describe.each(DASHBOARDS)('$slug', ({ slug }) => {
    const filename = `dashboards/${slug}.html`;
    let html;

    it('<meta name="keywords"> still contains at least one English topic seed fragment', () => {
      html = readPage(filename);
      const match = html.match(/<meta\s+name="keywords"\s+content="([^"]+)"/i);
      expect(match, `${filename} missing <meta keywords>`).not.toBeNull();
      const kw = match[1].toLowerCase();
      const expectedSeeds = W5_EN_TOPIC_LEAK_FRAGMENTS
        .filter(([dashSlug]) => dashSlug === slug)
        .map(([, fragment]) => fragment);
      const matched = expectedSeeds.some((fragment) => kw.includes(fragment.toLowerCase()));
      expect(
        matched,
        `${filename} EN page lost all topic seed fragments — keywords: ${match[1]}`,
      ).toBe(true);
    });
  });
});

// U4: the homepage no longer holds the dashboard list; the dashboard hub does.
describe('dashboard/index.html hub — specialised dashboards section', () => {
  let html;

  it('hub section exists', () => {
    html = readPage('dashboard/index.html');
    expect(html).toContain('id="rm-specialised-dashboards"');
  });

  it('hub links to every dashboard', () => {
    html ||= readPage('dashboard/index.html');
    // Extract just the hub section to scope the assertion
    const hubMatch = html.match(/id="rm-specialised-dashboards"[\s\S]*?<\/section>/);
    expect(hubMatch, 'hub section markup missing').toBeTruthy();
    const hub = hubMatch[0];

    for (const { slug } of DASHBOARDS) {
      const expectedHref = `../dashboards/${slug}.html`;
      expect(hub, `hub missing link to ${expectedHref}`).toContain(`href="${expectedHref}"`);
      expect(hub).toContain(`data-rm-dashboard-slug="${slug}"`);
    }
  });
});

// U5: the four new views on the shared dashboard framework (US5.1–US5.4).
// Each page has the frame, a dashboard main column, the framework section the
// view renders into, and nothing that asks the reader to sign in (AC5.4.2,
// AC8.9.1). The hub and the site lists link every one of them.
const NEW_VIEWS = [
  // US-0106 U6: Government alignment was rebuilt on its board the same way; its framework
  // section is #government-alignment-framework and #government-alignment-dashboard holds the "More charts".
  { slug: 'government-alignment', id: 'government-alignment-dashboard', frameworkId: 'government-alignment-framework' },
  // US-0106 U5: Close votes was rebuilt on its board the same way; its framework
  // section is #close-votes-framework and #close-votes-dashboard holds the "More charts".
  { slug: 'close-votes', id: 'close-votes-dashboard', frameworkId: 'close-votes-framework' },
  // US-0106 U4: Attendance was rebuilt on its board; its framework section is
  // #attendance-framework and #attendance-dashboard holds the "More charts".
  { slug: 'attendance', id: 'attendance-dashboard', frameworkId: 'attendance-framework' },
  // US-0106 U7: Committee workload was rebuilt on its board the same way; its framework
  // section is #committee-workload-framework and #committee-workload-dashboard holds the "More charts".
  { slug: 'committee-workload', id: 'committee-workload-dashboard', frameworkId: 'committee-workload-framework' },
];

describe('U5 new view pages', () => {
  describe.each(NEW_VIEWS)('$slug', ({ slug, id, frameworkId = id }) => {
    const filename = `dashboards/${slug}.html`;
    const read = () => readPage(filename);

    it('exists with the language head script, canonical and the 14 ?lang= alternates', () => {
      expect(existsSync(resolve(ROOT, filename)), `Missing: ${filename}`).toBe(true);
      const html = read();
      expect(html).toMatch(/<html\s+lang="en"\s+dir="ltr"/);
      expect(html).toContain('<script data-rm-i18n-head>');
      const base = `https://riksdagsmonitor.com/dashboards/${slug}.html`;
      expect(html).toContain(`<link rel="canonical" href="${base}">`);
      for (const [code, tag] of UI_LANGUAGES) {
        const href = code === 'en' ? base : `${base}?lang=${code}`;
        expect(html).toContain(`<link rel="alternate" hreflang="${tag}" href="${href}">`);
      }
    });

    it('carries the Direction A frame', () => {
      const html = read();
      expect(html).toContain('data-rm-frame="header"');
      expect(html).toContain('data-rm-theme-switch');
      expect(html).toContain('data-rm-frame="footer"');
      expect(html).toContain('data-i18n="frame.menu.dashboards"');
    });

    it('has a dashboard main column holding the framework section the view renders into', () => {
      const html = read();
      expect(html).toMatch(/<main id="main-content" class="rm-page rm-page--dashboard"/);
      expect(html).toMatch(new RegExp(`<section id="${frameworkId}" class="rm-dashboard" data-rm-dashboard="${slug}"`));
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`data-i18n="dashboardViews.${slug.replace(/-([a-z])/g, (_m, c) => c.toUpperCase())}.title"`);
      expect(html).toContain('<script type="module" src="/src/browser/main.ts"></script>');
    });

    it('asks for no sign-in and carries no paywall', () => {
      const html = read();
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      expect(main).not.toMatch(/sign.?in|log.?in|subscribe|paywall|data-rm-members-only/i);
    });
  });

  it('the hub links every new view', () => {
    const html = readPage('dashboard/index.html');
    const hub = html.match(/id="rm-specialised-dashboards"[\s\S]*?<\/section>/)?.[0] ?? '';
    for (const { slug } of NEW_VIEWS) {
      expect(hub, `hub missing ${slug}`).toContain(`href="../dashboards/${slug}.html"`);
      expect(hub).toContain(`data-rm-dashboard-slug="${slug}"`);
    }
  });

  it('the sitemap, the page lists and the lazy loader register every new view', () => {
    const sitemap = readPage('scripts/sitemap-xml/render/sitemap.ts');
    const staticPages = readPage('scripts/i18n-static-pages.ts');
    const chrome = readPage('scripts/normalize-static-html-chrome/constants.ts');
    const main = readPage('src/browser/main.ts');
    for (const { slug, id } of NEW_VIEWS) {
      expect(sitemap, `sitemap.ts missing ${slug}`).toContain(`'${slug}'`);
      expect(staticPages, `i18n-static-pages.ts missing ${slug}`).toContain(`'${slug}'`);
      expect(chrome, `normalize-static-html-chrome missing ${slug}`).toContain(`'${slug}'`);
      expect(main, `LAZY_DASHBOARDS missing ${id}`).toContain(`containerId: '${id}'`);
    }
  });
});

// U5: the hub, the nine dashboards and the politician dashboard on the
// framework. The framework section comes first in a dashboard main column,
// before the page's other charts (AC4.1.1).
const FRAMEWORK_PAGES = [
  { file: 'dashboard/index.html', view: 'hub' },
  { file: 'politician-dashboard.html', view: 'politician' },
  ...DASHBOARDS.map(({ slug }) => ({ file: `dashboards/${slug}.html`, view: slug })),
];

describe('U5 existing dashboards on the framework', () => {
  describe.each(FRAMEWORK_PAGES)('$file', ({ file, view }) => {
    it('has a dashboard main column', () => {
      expect(readPage(file)).toMatch(/<main\b[^>]*class="[^"]*\brm-page rm-page--dashboard\b/);
    });

    it('opens the main column with the framework section, before any other chart', () => {
      const html = readPage(file);
      const main = html.slice(html.search(/<main\b/), html.indexOf('</main>'));
      const section = main.search(new RegExp(`<section\\b[^>]*data-rm-dashboard="${view}"`));
      expect(section, `framework section for ${view}`).toBeGreaterThan(-1);
      // Decorative icons (aria-hidden, such as the hub's lock) are not charts.
      const firstChart = main.search(/<canvas\b|class="chart-card"|<svg\b(?![^>]*aria-hidden="true")/);
      if (firstChart > -1) expect(section).toBeLessThan(firstChart);
    });

    // US-0405 U5 (AC1.8.1, AC1.8.2): the page's name is its only h1, before
    // the framework section; the finding is the section's h2.
    it('has the page\'s name as its only h1, before the framework section', () => {
      const html = readPage(file);
      const h1s = html.match(/<h1\b/g) ?? [];
      expect(h1s).toHaveLength(1);
      const main = html.slice(html.search(/<main\b/), html.indexOf('</main>'));
      const h1 = main.search(/<h1\b/);
      expect(h1).toBeGreaterThan(-1);
      expect(h1).toBeLessThan(main.search(new RegExp(`<section\\b[^>]*data-rm-dashboard="${view}"`)));
    });
  });
});

// D3 charts whose nodes, bars or cells were focusable had to be groups, not
// images (WCAG 2.1 4.1.2, axe nested-interactive), found by the U5 whole-page
// axe check. They went with their old modules: the Coalitions network
// (US-0106 U9), the ministry risk heat map (U11) and the member risk heat map
// (U17).
describe('U5 interactive D3 containers', () => {
  it('none is left on the dashboard pages (US-0106 U17)', () => {
    for (const { slug } of DASHBOARDS) expect(readPage(`dashboards/${slug}.html`)).not.toMatch(/<div id="riskHeatMap"/);
  });
});

// The static framework section is a placeholder until the view has loaded,
// so it starts busy; the framework clears aria-busy when it has drawn the
// view or its error (AC1.7.2, and what the Cypress specs wait for).
describe('U5 framework sections start busy', () => {
  const pages = [
    ...FRAMEWORK_PAGES,
    ...NEW_VIEWS.map(({ slug }) => ({ file: `dashboards/${slug}.html`, view: slug })),
  ];
  it.each(pages)('$file marks its framework section aria-busy="true"', ({ file, view }) => {
    expect(readPage(file)).toMatch(new RegExp(`<section\\b[^>]*data-rm-dashboard="${view}"[^>]*aria-busy="true"`));
  });

  // US-0106 U12: the Politician page's 3 "More charts" sections start busy too.
  it.each(['politician-documents', 'politician-lookup', 'politician-experience'])(
    'politician-dashboard.html marks its "%s" section aria-busy="true"',
    (view) => {
      expect(readPage('politician-dashboard.html')).toMatch(new RegExp(`<section\\b[^>]*data-rm-dashboard-view="${view}"[^>]*aria-busy="true"`));
    },
  );
});

// Step 17b (NFR2, AC1.7.1): the finding heading is in the page's HTML before
// any data loads, so the largest text paints with the page instead of after
// the CSV (Lighthouse measured it as the LCP element). It is the heading the
// framework writes the finding into: the framework adopts it in place. It
// carries the view title's i18n key, so it is translated into all 14
// languages, and its English text is the English title.
describe('U5 static finding headings (Step 17b)', () => {
  const en = JSON.parse(readPage('src/browser/i18n/locales/en.json'));
  const camel = (slug) => slug.replace(/-([a-z])/g, (_m, c) => c.toUpperCase());
  const pages = [
    ...FRAMEWORK_PAGES,
    ...NEW_VIEWS.map(({ slug }) => ({ file: `dashboards/${slug}.html`, view: slug })),
  ];

  it.each(pages)('$file opens its framework section with the static finding heading', ({ file, view }) => {
    const html = readPage(file);
    // Since US-0405 U5 the finding heading is an h2 under the page's name.
    const section = html.match(new RegExp(`<section\\b([^>]*data-rm-dashboard="${view}"[^>]*)>\\s*(<h2\\b([^>]*)>([^<]*)</h2>)`));
    expect(section, `${file}: the section's first element is its h2 finding heading`).not.toBeNull();
    const [, sectionAttrs, , h1Attrs, text] = section;
    const key = `dashboardViews.${camel(view)}.title`;
    expect(h1Attrs).toContain('data-testid="dashboard-finding"');
    expect(h1Attrs).toContain('data-rm-part="heading"');
    expect(h1Attrs).toContain(`data-i18n="${key}"`);
    expect(text.trim()).toBe(en.dashboardViews[camel(view)].title);
    const id = h1Attrs.match(/\bid="([^"]+)"/)?.[1];
    expect(id, 'the heading has an id').toBeTruthy();
    expect(sectionAttrs).toContain(`aria-labelledby="${id}"`);
  });

  // Each new view gives a sentence of context before the data loads. Until
  // US-0106 it was a short static lead under the section heading
  // (dashboardViews.<id>.lead). US-0106 U4: the Attendance board gives its
  // description under the page's name (dashboardViews.attendance.lede) and
  // the finding straight after it, so its section has no lead. US-0106 U5:
  // Close votes likewise; U6: Government alignment; U7: Committee workload,
  // the last of the four, so no new view keeps a lead.
  const LOCALES = ['ar', 'da', 'de', 'en', 'es', 'fi', 'fr', 'he', 'ja', 'ko', 'nl', 'no', 'sv', 'zh'];
  const ON_BOARD = ['attendance', 'close-votes', 'government-alignment', 'committee-workload'];

  it('has every new view on its board', () => {
    expect(NEW_VIEWS.map(({ slug }) => slug).sort()).toEqual([...ON_BOARD].sort());
  });

  it.each(ON_BOARD)('every locale has a non-empty description under the name for %s (US-0106 U4, U5, U6, U7)', (slug) => {
    for (const lang of LOCALES) {
      const locale = JSON.parse(readPage(`src/browser/i18n/locales/${lang}.json`));
      const lede = locale.dashboardViews?.[camel(slug)]?.lede;
      expect(typeof lede === 'string' && lede.trim().length > 0, `${lang}: dashboardViews.${camel(slug)}.lede`).toBe(true);
      expect(locale.dashboardViews?.[camel(slug)]?.lead, `${lang}: no lead left`).toBeUndefined();
    }
  });

  it.each(ON_BOARD)('the %s page has no lead under its finding heading', (slug) => {
    const html = readPage(`dashboards/${slug}.html`);
    const section = html.match(new RegExp(`<section\\b[^>]*data-rm-dashboard="${slug}"[^>]*>([\\s\\S]*?)</section>`))?.[1] ?? '';
    expect(section, `${slug}: the framework section`).not.toBe('');
    expect(section).not.toContain('data-rm-part="lead"');
  });
});

describe('sitemap source — dashboard page registration', () => {
  // The sitemap.xml is generated dynamically at build time (not committed
  // to the tree). Instead we assert that the TypeScript source registers
  // every dashboard slug so the generator cannot regress silently.
  it('scripts/sitemap-xml/render/sitemap.ts registers all 9 dashboard slugs', () => {
    const source = readPage('scripts/sitemap-xml/render/sitemap.ts');
    for (const { slug } of DASHBOARDS) {
      expect(source, `sitemap.ts missing slug "${slug}"`).toContain(`'${slug}'`);
    }
    // Sanity: the registration block uses the dashboards/<slug>.html pattern
    expect(source).toMatch(/dashboards\/\$\{slug\}\.html/);
  });
});
