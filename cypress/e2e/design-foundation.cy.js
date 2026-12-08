/**
 * @file cypress/e2e/design-foundation.cy.js
 * @description Cross-page Direction A conformance (US-0405 U1 and U9, ADR-001,
 * US2.1 AC2.1.1, US1.12 AC1.12.2, US2.3 AC2.3.3, FR2.3, FR4.2, NFR2, NFR4,
 * NFR6). One sample page per page kind of AC2.1.1 (the 16 sample pages
 * `tests/design-foundation/side-by-side.json` names, the same pages the
 * Lighthouse sample measures), at 360 and 1600 px:
 *
 *  - headings in Source Serif 4, never hyphenated, text in Public Sans; the
 *    content and the footer line up with the frame header within 1 px, and
 *    nothing in `main` is wider than the frame (AC1.1.1, AC1.1.2);
 *  - every card group is a `.rm-card-grid`; no visible gradient, glow,
 *    scan-line, background image or hero banner; white ground and ink
 *    #15191f in light, no pattern background in dark (AC1.1.3, AC1.2.3);
 *  - the theme rule: with the computer dark and the site switch on light,
 *    the computed styles equal the plain light run (FR4.2, AC1.11.2);
 *  - the footer shows the 14-language row with the current language marked
 *    (FR2.3);
 *  - on the subscriber dashboard sample, "For subscribers" signed out and
 *    the dashboard subscribed (FR5);
 *  - tabbing gives every focused control a visible focus outline, and every
 *    link and button in the main content is in the tab order (AC1.12.2);
 *  - no sideways scrolling at 360 px, and axe reports no WCAG 2.1 AA issue
 *    in light or dark (NFR2);
 *  - the page's CSS is no larger than its kind's baseline in
 *    `css-baseline.json`, all of it from the site, and the only font
 *    families are Source Serif 4 and Public Sans (AC2.3.3, NFR6).
 *
 * Runs against `vite preview` of a build that includes `dist/cia-data`
 * (`npx vite build && npm run postbuild`). `/api/session` and
 * `/api/subscription-status` are stubbed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import sideBySide from '../../tests/design-foundation/side-by-side.json';
import cssBaseline from '../../tests/design-foundation/css-baseline.json';

const THEME_KEY = 'riksdagsmonitor-theme';
const WIDTHS = [360, 1600];
const SERIF = /^["']?Source Serif 4/;
const SANS = /^["']?Public Sans/;
/** The two web fonts, and their local-only, metric-matched fallback faces (no download). */
const ALLOWED_FONTS = ['Source Serif 4', 'Public Sans', 'Source Serif 4 Fallback', 'Source Serif 4 Fallback Times', 'Public Sans Fallback'];

/** The 16 sample pages, one per page kind, in the order of AC2.1.1. */
const PAGES = sideBySide.pageKinds.map((entry) => ({ kind: entry.pageKind, path: entry.samplePage }));

/**
 * Known gaps this spec found, each recorded as an `open` difference in
 * `side-by-side.json`. An element is let through only while its difference
 * is still open there; agreeing a fix and removing the difference turns the
 * check back on for it.
 */
const KNOWN_GAPS = {
  'news-list-kept-sections-width': { kind: 'news-list', check: 'width', selector: '.ai-newsroom-section, .seo-article-list, .news-faq-section' },
  'article-sources-grid': { kind: 'article', check: 'cards', selector: '.rm-article-sources-grid' },
  'dashboard-hub-key-figures-grid': { kind: 'dashboard-hub', check: 'cards', selector: '.metrics-cards' },
};
const OPEN_IDS = new Set(sideBySide.pageKinds.flatMap((entry) => entry.differences.filter((d) => d.decision === 'open').map((d) => d.id)));

/** Whether `el` (or the section it holds or sits in) is a known, still-open gap for this check on this page kind. */
function isKnownGap(el, kind, check) {
  return Object.entries(KNOWN_GAPS).some(([id, gap]) => OPEN_IDS.has(id) && gap.kind === kind && gap.check === check
    && (el.matches(gap.selector) || el.closest(gap.selector) !== null || el.querySelector(gap.selector) !== null));
}

/** The content box that lines up with the frame, where a page kind has a known one. */
const CONTENT = {
  homepage: '.rm-home-hero.rm-wrap',
  article: 'article.rm-article',
  dashboard: 'main.rm-page',
  privacy: 'main .rm-page',
};

/** The `css-baseline.json` kind each page kind is measured against. */
const CSS_KIND = {
  homepage: 'homepage',
  'news-list': 'news-list',
  article: 'article',
  'older-article': 'article',
  'dashboard-hub': 'dashboard',
  dashboard: 'dashboard',
  'politician-dashboard': 'dashboard',
  'political-intelligence': 'static',
  sitemap: 'static',
  learn: 'static',
  subscribe: 'members',
  'sign-in': 'members',
  account: 'members',
  members: 'members',
  privacy: 'static',
  'open-data': 'static',
};

const SIGNED_OUT = { available: true, signedIn: false, active: false };
const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2099-01-01T00:00:00.000Z', cancelAtPeriodEnd: false, message: null };

/** Stub the account calls (signed out unless `subscribed`). */
function stubAccount(subscribed) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: subscribed } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: subscribed ? ACTIVE : SIGNED_OUT });
}

/** Set the computer's colour-scheme setting (Chromium only, as the specs run). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Visit with a stored theme choice (or none) and clean storage. */
function visitWithTheme(path, stored) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      if (stored) win.localStorage.setItem(THEME_KEY, stored);
    },
  });
  cy.get('main', { timeout: 15000 }).should('exist');
  if (stored) cy.get('html').should('have.attr', 'data-theme', stored);
}

/** Visit in `theme`, with the computer set to the same theme. */
function visitIn(path, theme) {
  emulateScheme(theme);
  visitWithTheme(path, theme);
}

/** Rendered and visible: not hidden, not in a closed `<details>` (outside its summary), not skipped by content-visibility. */
const isShown = (el) => {
  if (el.getClientRects().length === 0) return false;
  const closed = el.closest('details:not([open])');
  if (closed && !el.closest('summary')) return false;
  return el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: false });
};

const describeEl = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;

/** The content-box inline edges of an element. */
function contentEdges(el) {
  const rect = el.getBoundingClientRect();
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  return {
    left: rect.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
    right: rect.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
  };
}

const linesUp = (a, b) => Math.abs(a.left - b.left) <= 1 && Math.abs(a.right - b.right) <= 1;

/**
 * The element whose content box lines up with the frame: the page kind's
 * known one, or the first of `main` and its descendants three levels down
 * that does. Null when none does.
 */
function frameAlignedContent(doc, kind, header) {
  if (CONTENT[kind]) return doc.querySelector(CONTENT[kind]);
  const main = doc.querySelector('main');
  const candidates = [main, ...main.querySelectorAll(':scope > *, :scope > * > *, :scope > * > * > *')].filter(isShown);
  return candidates.find((el) => linesUp(contentEdges(el), header)) ?? null;
}

/** The computed values that make up how the page looks, for a theme comparison. */
function snapshot(doc) {
  const win = doc.defaultView;
  const pick = (el, props) => (el ? props.map((p) => `${p}=${win.getComputedStyle(el).getPropertyValue(p)}`).join(';') : 'missing');
  const colourProps = ['color', 'background-color', 'border-top-color', 'background-image'];
  return {
    theme: doc.documentElement.getAttribute('data-theme'),
    html: pick(doc.documentElement, ['color-scheme']),
    body: pick(doc.body, colourProps),
    heading: pick(doc.querySelector('h1'), colourProps),
    link: pick(doc.querySelector('main a[href]'), colourProps),
    button: pick(doc.querySelector('main button, main .rm-button'), colourProps),
    header: pick(doc.querySelector('.rm-frame-header'), colourProps),
    footer: pick(doc.querySelector('.rm-frame-footer'), colourProps),
  };
}

/** Visible elements in the page that carry an old decoration: a gradient, image background, glow or text shadow. */
function decorations(doc) {
  const win = doc.defaultView;
  return [...doc.body.querySelectorAll('*')].filter(isShown).flatMap((el) => {
    if (el.closest('svg, canvas, picture, img, video')) return [];
    const cs = win.getComputedStyle(el);
    const found = [];
    if (cs.backgroundImage !== 'none') found.push(`background-image ${cs.backgroundImage.slice(0, 60)}`);
    if (cs.boxShadow !== 'none') found.push(`box-shadow ${cs.boxShadow}`);
    if (cs.textShadow !== 'none') found.push(`text-shadow ${cs.textShadow}`);
    if (el.classList.contains('hero-banner')) found.push('hero banner');
    return found.map((f) => `${describeEl(el)}: ${f}`);
  });
}

/**
 * The one card grid (`styles/foundation/layout.css`, FR1.3): `.rm-card-grid`
 * and the older class names that share its rule, columns and gap until
 * their pages carry the class.
 */
const CARD_GRID = '.rm-card-grid, .rm-steps, .dashboard-tile-grid, .dashboard-grid, .metrics-grid, .committee-grid, .scenarios-grid, .predictions-grid, .cards, .policy-grid, .rm-reader-guide-grid';

/** Groups of two or more cards (children with a class ending in `card`, such as `rm-card`) that are not on the one card grid. */
function looseCardGroups(doc, kind) {
  const isCard = (el) => [...el.classList].some((token) => /(^|-)card$/.test(token));
  return [...doc.querySelectorAll('main *')].filter(isShown).filter((el) => {
    const cards = [...el.children].filter((c) => isShown(c) && isCard(c));
    return cards.length >= 2 && !el.matches(CARD_GRID) && !isKnownGap(el, kind, 'cards');
  }).map(describeEl);
}

/**
 * Visible links, buttons and fields in `main`. Controls hidden from
 * assistive technology on purpose (`aria-hidden`, such as the heading
 * permalinks that repeat the heading) are left out.
 */
function mainControls(doc) {
  return [...doc.querySelectorAll('main a[href], main button, main input:not([type="hidden"]), main select, main textarea, main summary, main [tabindex]:not([tabindex="-1"])')]
    .filter((el) => isShown(el) && !el.disabled && !el.closest('[inert], [aria-hidden="true"]'));
}

/** Whether the focused element shows a visible focus indicator. */
function hasVisibleFocus(el) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
  return outline || cs.boxShadow !== 'none';
}

beforeEach(() => {
  cy.clearOfflineCache();
  stubAccount(false);
});

afterEach(() => {
  emulateScheme('');
});

describe('Direction A on every page kind (US-0405 U9, AC2.1.1)', () => {
  it('has a sample page for each of the 16 page kinds', () => {
    expect(PAGES.map((p) => p.kind)).to.have.length(16);
  });

  PAGES.forEach((page) => {
    WIDTHS.forEach((width) => {
      context(`${page.kind} (${page.path}) at ${width} px`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('uses Source Serif 4 for headings and Public Sans for text, lined up with the frame (AC1.1.1, AC1.1.2)', () => {
          visitIn(page.path, 'light');
          cy.get('h1').first().should('be.visible');
          cy.document().then((doc) => {
            const win = doc.defaultView;
            const h1 = doc.querySelector('h1');
            expect(win.getComputedStyle(h1).fontFamily, 'heading font').to.match(SERIF);
            expect(win.getComputedStyle(h1).hyphens, 'heading hyphens').to.equal('none');
            expect(win.getComputedStyle(doc.body).fontFamily, 'text font').to.match(SANS);
            const p = [...doc.querySelectorAll('main p')].find(isShown);
            if (p) expect(win.getComputedStyle(p).fontFamily, 'paragraph font').to.match(SANS);

            const header = contentEdges(doc.querySelector('.rm-frame-header-inner'));
            const footer = contentEdges(doc.querySelector('.rm-frame-footer-inner'));
            expect(linesUp(footer, header), `footer ${JSON.stringify(footer)} vs header ${JSON.stringify(header)}`).to.equal(true);
            const content = frameAlignedContent(doc, page.kind, header);
            expect(content, 'an element in main whose content lines up with the frame').not.to.equal(null);
            const edges = contentEdges(content);
            expect(linesUp(edges, header), `${describeEl(content)} ${JSON.stringify(edges)} vs header ${JSON.stringify(header)}`).to.equal(true);
            // Content (not padding, which may carry the page gutters) never reaches past the frame.
            const main = doc.querySelector('main');
            // A full-bleed band (a tinted or dark background across the page) is
            // fine when its content sits in a child that lines up with the frame.
            const isBand = (el) => [...el.children].some((c) => isShown(c) && linesUp(contentEdges(c), header));
            const wider = [...main.querySelectorAll(':scope > *, :scope > * > *')].filter(isShown).filter((el) => {
              if (el.parentElement !== main && isBand(el.parentElement)) return false;
              if (isKnownGap(el, page.kind, 'width')) return false;
              const box = contentEdges(el);
              return (box.left < header.left - 1 || box.right > header.right + 1) && !isBand(el);
            });
            expect(wider.map(describeEl), 'sections wider than the frame').to.deep.equal([]);
          });
        });

        it('puts every card group on .rm-card-grid and shows no old decoration, in light and dark (AC1.1.3, AC1.2.3, AC1.3)', () => {
          visitIn(page.path, 'light');
          cy.document().then((doc) => {
            const cs = doc.defaultView.getComputedStyle(doc.body);
            expect(cs.backgroundColor, 'ground').to.equal('rgb(255, 255, 255)');
            expect(cs.color, 'ink').to.equal('rgb(21, 25, 31)');
            expect(looseCardGroups(doc, page.kind), 'card groups not on .rm-card-grid').to.deep.equal([]);
            expect(decorations(doc), 'old decorations (light)').to.deep.equal([]);
          });
          visitIn(page.path, 'dark');
          cy.document().then((doc) => {
            const win = doc.defaultView;
            [doc.documentElement, doc.body].forEach((el) => {
              ['', '::before', '::after'].forEach((pseudo) => {
                expect(win.getComputedStyle(el, pseudo || null).backgroundImage, `${el.tagName}${pseudo} background`).to.equal('none');
              });
            });
            expect(decorations(doc), 'old decorations (dark)').to.deep.equal([]);
          });
        });

        it('looks exactly as in light when the computer is dark and the site switch is light (FR4.2)', () => {
          emulateScheme('light');
          visitWithTheme(page.path, 'light');
          cy.document().then((doc) => {
            const light = snapshot(doc);
            emulateScheme('dark');
            visitWithTheme(page.path, 'light');
            cy.document().then((darkDoc) => {
              expect(snapshot(darkDoc)).to.deep.equal(light);
            });
          });
        });

        it('shows the 14-language row in the footer with the current language marked (FR2.3)', () => {
          visitIn(page.path, 'light');
          cy.get('footer[data-rm-frame="footer"] nav.rm-frame-languages a').should('have.length', 14).and('be.visible');
          cy.get('footer[data-rm-frame="footer"] nav.rm-frame-languages a[aria-current="true"]').should('have.length', 1).and('have.attr', 'lang', 'en');
        });

        it('gives every focused control a visible outline and reaches every link and button in main by keyboard (AC1.12.2)', () => {
          visitIn(page.path, 'light');
          // Real Tab presses: the first stops each show a focus outline.
          for (let i = 0; i < 6; i += 1) {
            cy.press(Cypress.Keyboard.Keys.TAB);
            cy.focused().then(($el) => {
              expect(hasVisibleFocus($el[0]), `tab stop ${i + 1}: ${describeEl($el[0])} focus outline`).to.equal(true);
            });
          }
          // Then every visible control in main, focused in turn after keyboard use.
          cy.document().then((doc) => {
            const problems = mainControls(doc).flatMap((el) => {
              if (el.tabIndex < 0) return [`${describeEl(el)}: not in the tab order`];
              el.focus({ preventScroll: true });
              if (doc.activeElement !== el) return [`${describeEl(el)}: cannot take focus`];
              return hasVisibleFocus(el) ? [] : [`${describeEl(el)}: no visible focus`];
            });
            expect(problems.slice(0, 20), `${problems.length} keyboard problems`).to.deep.equal([]);
          });
        });

        if (width === 360) {
          it('does not scroll sideways at 360 px and has no axe issue in light or dark (NFR2)', () => {
            ['light', 'dark'].forEach((theme) => {
              visitIn(page.path, theme);
              cy.document().then((doc) => {
                expect(doc.documentElement.scrollWidth, `${theme} page width`).to.be.at.most(doc.documentElement.clientWidth);
              });
              cy.checkPageA11y();
            });
          });
        } else {
          it('has no axe issue in light or dark (NFR2)', () => {
            ['light', 'dark'].forEach((theme) => {
              visitIn(page.path, theme);
              cy.checkPageA11y();
            });
          });

          it('loads no more CSS than its baseline, all from the site, and only the two font families (AC2.3.3, NFR6)', () => {
            visitIn(page.path, 'light');
            cy.document().then((doc) => {
              const origin = doc.location.origin;
              const links = [...doc.querySelectorAll('link[rel="stylesheet"]')].map((l) => new URL(l.getAttribute('href'), doc.location.href));
              expect(links.filter((u) => u.origin !== origin).map(String), 'third-party stylesheets').to.deep.equal([]);
              const inline = [...doc.querySelectorAll('style')].reduce((n, s) => n + new TextEncoder().encode(s.textContent).length, 0);
              const families = [...doc.fonts].map((f) => f.family.replace(/["']/g, ''));
              expect([...new Set(families)].filter((f) => !ALLOWED_FONTS.includes(f)), 'font families').to.deep.equal([]);
              const fetches = links.map((u) => fetch(u).then((r) => r.arrayBuffer()).then((b) => b.byteLength));
              return cy.wrap(Promise.all(fetches), { log: false }).then((sizes) => {
                const total = sizes.reduce((n, s) => n + s, 0) + inline;
                const budget = cssBaseline.pageKinds[CSS_KIND[page.kind]].maxBytes;
                expect(total, `CSS bytes vs the ${CSS_KIND[page.kind]} baseline ${budget}`).to.be.at.most(budget);
              });
            });
          });
        }

        if (page.kind === 'dashboard') {
          it('shows "For subscribers" signed out and the dashboard subscribed (FR5)', () => {
            visitIn(page.path, 'light');
            cy.get('[data-rm-gate-notice]').should('be.visible').and('contain.text', 'For subscribers');
            cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
            stubAccount(true);
            visitIn(page.path, 'light');
            cy.get('[data-rm-gate-dashboard]', { timeout: 15000 }).should('be.visible');
            cy.get('[data-rm-gate-notice]').should('not.be.visible');
          });
        }
      });
    });
  });
});

/**
 * The web fonts swap in without moving the page (NFR1, AC2.3.2; Build and
 * Test loop-back 2). `font-display: swap` first draws the text in the
 * local fallback face; the metric-matched fallback faces in `tokens.css`
 * make that text take the same room as Source Serif 4 and Public Sans, so
 * the article heading keeps its height and the article body its place when
 * the fonts arrive. Measured at 412 px (the Lighthouse mobile width) with
 * every `.woff2` request failed, then with the fonts loaded.
 */
describe('Web fonts swap in without moving the article (NFR1, AC2.3.2)', () => {
  const FONT_SHIFT_TOLERANCE = 4;
  const ARTICLES = [
    { name: 'older article', path: '/news/2026-02-10-biodiversity-citizenship-en.html', heading: '.article-header h1', body: '.article-content' },
    { name: 'newer article', path: '/news/2026-06-13-realtime-monitor-en.html', heading: 'article.rm-article h1', body: 'article.rm-article .rm-article-body' },
  ];

  /** Document-relative height of the heading and top of the body, once every font load has settled. */
  function measure(article) {
    return cy.document().then((doc) => cy.wrap(doc.fonts.ready, { log: false }).then(() => {
      const scrollY = doc.defaultView.scrollY;
      const heading = doc.querySelector(article.heading).getBoundingClientRect();
      const body = doc.querySelector(article.body).getBoundingClientRect();
      const serifLoaded = doc.fonts.check('600 16px "Source Serif 4"');
      return { headingHeight: heading.height, bodyTop: body.top + scrollY, serifLoaded };
    }));
  }

  function clearHttpCache() {
    return cy.wrap(Cypress.automation('remote:debugger:protocol', { command: 'Network.clearBrowserCache' }), { log: false });
  }

  ARTICLES.forEach((article) => {
    it(`keeps the ${article.name}'s heading height and body top within ${FONT_SHIFT_TOLERANCE} px at 412 px`, () => {
      cy.viewport(412, 900);
      clearHttpCache();
      cy.intercept({ url: /\.woff2(\?.*)?$/ }, { statusCode: 404, body: '' }).as('blockedFont');
      visitIn(article.path, 'light');
      cy.get(article.heading).should('be.visible');
      measure(article).then((fallback) => {
        expect(fallback.serifLoaded, 'web font blocked in the first run').to.equal(false);
        // A later intercept for the same URL takes precedence: let the fonts through.
        cy.intercept({ url: /\.woff2(\?.*)?$/ }, (req) => req.continue()).as('font');
        clearHttpCache();
        visitIn(article.path, 'light');
        cy.get(article.heading).should('be.visible');
        cy.document().then((doc) => cy.wrap(doc.fonts.load('600 16px "Source Serif 4"'), { log: false }));
        measure(article).then((loaded) => {
          cy.log(`fallback ${JSON.stringify(fallback)} / loaded ${JSON.stringify(loaded)}`);
          expect(loaded.serifLoaded, 'web font loaded in the second run').to.equal(true);
          expect(Math.abs(loaded.headingHeight - fallback.headingHeight), `heading height ${fallback.headingHeight} -> ${loaded.headingHeight}`).to.be.at.most(FONT_SHIFT_TOLERANCE);
          expect(Math.abs(loaded.bodyTop - fallback.bodyTop), `body top ${fallback.bodyTop} -> ${loaded.bodyTop}`).to.be.at.most(FONT_SHIFT_TOLERANCE);
        });
      });
    });
  });
});
