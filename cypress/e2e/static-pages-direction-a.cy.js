/**
 * @file cypress/e2e/static-pages-direction-a.cy.js
 * @description The rendered Direction A static pages (US-0405 U8, US1.10
 * AC1.10.1 and AC1.10.2, NFR2): privacy, open data, the politician
 * dashboard, political intelligence and the site map, at 360 and 1600 px,
 * in the light and dark themes:
 *
 *  - Source Serif 4 for headings and Public Sans for text;
 *  - every section on the page edges, and no banner image;
 *  - the privacy and open data tables ruled at 1600 px and stacked with
 *    labels at 360 px, with nothing scrolling sideways;
 *  - open data shows the licence link, the CIA credit and a "Last updated"
 *    date on every row;
 *  - the politician dashboard still loads its charts;
 *  - axe finds no WCAG 2.1 AA issue (contrast, tables, landmarks), also on
 *    open data in Arabic, right to left.
 *
 * Runs against `vite preview`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const WIDTHS = [360, 1600];
const THEMES = ['light', 'dark'];

const PAGES = {
  privacy: '/privacy.html',
  openData: '/open-data/index.html',
  politician: '/politician-dashboard.html',
  politicalIntelligence: '/political-intelligence.html',
  sitemap: '/sitemap.html',
};
const TABLE_PAGES = { privacy: PAGES.privacy, openData: PAGES.openData };

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Visit `path` in `theme` with clean storage. */
function visit(path, theme) {
  emulateScheme(theme);
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.localStorage.setItem(THEME_KEY, theme);
    },
  });
  cy.get('html').should('have.attr', 'data-theme', theme);
  cy.get('main').should('exist');
}

/** Visit each page in `pages` in turn, running `check` on each document. */
function eachPage(theme, check, pages = PAGES) {
  Object.entries(pages).forEach(([name, path]) => {
    visit(path, theme);
    cy.document().then((doc) => check(doc, name));
  });
}

const style = (el, pseudo) => el.ownerDocument.defaultView.getComputedStyle(el, pseudo);
const SERIF = /^["']?Source Serif 4/;
const SANS = /^["']?Public Sans/;
const isShown = (el) => el.getClientRects().length > 0 && style(el).visibility !== 'hidden';

/** The content-box left edge of an element. */
function contentLeft(el) {
  const cs = style(el);
  return el.getBoundingClientRect().left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
}

afterEach(() => {
  emulateScheme('');
});

describe('Direction A static pages (US-0405 U8)', () => {
  WIDTHS.forEach((width) => {
    THEMES.forEach((theme) => {
      context(`${width} px, ${theme}`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('sets headings in Source Serif 4 and text in Public Sans (AC1.10.1, AC1.10.2)', () => {
          eachPage(theme, (doc, name) => {
            const h1 = doc.querySelector('main h1');
            expect(style(h1).fontFamily, `${name} h1`).to.match(SERIF);
            const text = doc.querySelector('main .rm-lead, main p');
            expect(style(text).fontFamily, `${name} text`).to.match(SANS);
          });
        });

        it('puts every section on the page edges and computes no banner image', () => {
          eachPage(theme, (doc, name) => {
            const page = doc.querySelector('main.rm-page, main .rm-page');
            expect(page, `${name} .rm-page`).not.to.equal(null);
            const edge = contentLeft(page);
            [...page.children].filter(isShown).forEach((child) => {
              expect(Math.abs(child.getBoundingClientRect().left - edge), `${name} ${child.tagName}.${child.className}`).to.be.at.most(1);
            });
            const banners = [...doc.querySelectorAll('.hero-banner, .hero-banner img, img[src*="banner"]')].filter(isShown);
            expect(banners.length, `${name} banner`).to.equal(0);
            const backgrounds = [...doc.querySelectorAll('body, body > *, main, main > *')].filter((el) => /banner/.test(style(el).backgroundImage));
            expect(backgrounds.length, `${name} banner background`).to.equal(0);
          });
        });

        it('rules the privacy and open data tables on desktop and stacks them with labels on a phone, with no sideways scrolling', () => {
          eachPage(theme, (doc, name) => {
            expect(doc.documentElement.scrollWidth, `${name} page width`).to.be.at.most(doc.documentElement.clientWidth);
            if (!(name in TABLE_PAGES)) return;
            const table = doc.querySelector('main table.rm-table');
            expect(style(table).borderTopWidth, `${name} top rule`).to.equal('4px');
            const row = table.querySelector('tbody tr');
            const cell = row.querySelector('td[data-label]');
            if (width >= 600) {
              expect(style(row).display, `${name} row`).to.equal('table-row');
              expect(isShown(table.querySelector('thead th')), `${name} header`).to.equal(true);
            } else {
              expect(style(row).display, `${name} row`).to.equal('block');
              expect(style(cell, '::before').content, `${name} label`).to.equal(`"${cell.getAttribute('data-label')}"`);
              expect(table.getBoundingClientRect().right, `${name} table width`).to.be.at.most(doc.documentElement.clientWidth + 0.5);
            }
          });
        });

        it('shows the licence link, the CIA credit and a "Last updated" date on every open data row (ADR-005)', () => {
          visit(PAGES.openData, theme);
          cy.get('[data-testid="open-data-licence-link"]').should('be.visible')
            .and('have.attr', 'href', 'https://www.riksdagen.se/sv/dokument-och-lagar/riksdagens-oppna-data/');
          cy.get('[data-testid="open-data-source-credit"]').should('be.visible')
            .and('have.attr', 'href', 'https://github.com/Hack23/cia')
            .and('contain.text', 'Citizen Intelligence Agency');
          cy.get('main table.rm-table tbody tr').then(($rows) => {
            expect($rows.length).to.be.greaterThan(20);
            $rows.each((_, row) => {
              const time = row.querySelector('td time[datetime]');
              expect(time, row.textContent.trim().slice(0, 40)).not.to.equal(null);
              expect(time.getAttribute('datetime')).to.match(/^\d{4}-\d{2}-\d{2}$/);
              expect(row.querySelector('a[download][data-testid="open-data-download"]')).not.to.equal(null);
            });
          });
        });

        it('still loads the politician dashboard and its charts (FR5.1)', () => {
          // Since U5 the page is behind the subscriber gate, whose heading is the h1.
          cy.stubSubscriber();
          visit(PAGES.politician, theme);
          cy.get('[data-rm-dashboard="politician"] [data-rm-part="heading"]').should('be.visible');
          // Since US-0106 U12 the "More charts" are framework views.
          cy.get('#politician-dashboard').scrollIntoView();
          cy.get('[data-rm-dashboard-view="politician-documents"] [data-rm-part="chart"]', { timeout: 60000 }).should('exist');
        });

        it('has no WCAG 2.1 AA issue for axe on every page, and on open data in Arabic (NFR2)', () => {
          eachPage(theme, () => {
            cy.checkPageA11y();
          });
          visit(`${PAGES.openData}?lang=ar`, theme);
          cy.get('html').should('have.attr', 'dir', 'rtl');
          cy.checkPageA11y();
        });
      });
    });
  });
});
