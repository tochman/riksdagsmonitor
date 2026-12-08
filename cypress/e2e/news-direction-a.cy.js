/**
 * @file cypress/e2e/news-direction-a.cy.js
 * @description The rendered Direction A news pages (US-0405 U4, US1.7
 * AC1.7.1–AC1.7.3, FR1.1, FR1.2, NFR2): the news list, a newer generated
 * article and an older article (February to early April 2026), at 360 and
 * 1600 px, in the light and dark themes:
 *
 *  - Source Serif 4 for headings and Public Sans for text;
 *  - the article body within the reading measure;
 *  - the vote table as a ruled table at 1600 px and as stacked rows with
 *    labels at 360 px;
 *  - nothing scrolls sideways;
 *  - the older article with the same type, edges and table look as a newer one;
 *  - filtering, search and "Load more" on the news list still work;
 *  - axe finds no WCAG 2.1 AA issue (contrast, tables and landmarks included).
 *
 * No news article names votes yet, so the vote check places the renderer's
 * own vote section (cypress/fixtures/news-vote-section.html, kept equal to
 * `renderVoteSection` output by tests/public-pages/article-votes.test.ts) on
 * the newer article.
 *
 * Runs against `vite preview`. The session and subscription status are
 * stubbed, so no service is needed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const WIDTHS = [360, 1600];
const THEMES = ['light', 'dark'];

const PAGES = {
  list: '/news/index.html',
  newer: '/news/2026-05-28-interpellations-en.html',
  older: '/news/2026-03-25-committee-reports-en.html',
};

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Visit `path` in `theme` with clean storage and the account calls stubbed. */
function visit(path, theme) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: false } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: { available: true, signedIn: false, active: false } });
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

/** The content-box inline edges of an element. */
function contentEdges(el) {
  const rect = el.getBoundingClientRect();
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  return {
    left: rect.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
    right: rect.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
  };
}

/** The article's own body: generated pages also carry `rm-article-body` on <body>. */
const BODY = 'article.rm-article .rm-article-body';

const font = (el) => el.ownerDocument.defaultView.getComputedStyle(el).fontFamily;
const SERIF = /^["']?Source Serif 4/;
const SANS = /^["']?Public Sans/;

/** No element makes the page wider than the screen. */
function expectNoSidewaysScroll(doc) {
  expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
}

afterEach(() => {
  emulateScheme('');
});

describe('Direction A news pages (US-0405 U4)', () => {
  WIDTHS.forEach((width) => {
    THEMES.forEach((theme) => {
      context(`${width} px, ${theme}`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('uses Source Serif 4 for headings and Public Sans for text on all three pages (FR1.1)', () => {
          visit(PAGES.list, theme);
          cy.get('#articles-grid .article-card').should('have.length.at.least', 1);
          cy.document().then((doc) => {
            expect(font(doc.querySelector('main h1')), 'list h1').to.match(SERIF);
            expect(font(doc.querySelector('#articles-grid .article-title')), 'item title').to.match(SERIF);
            expect(font(doc.querySelector('.news-page-subtitle')), 'subtitle').to.match(SANS);
            expect(font(doc.querySelector('#articles-grid .article-excerpt')), 'item summary').to.match(SANS);
          });
          visit(PAGES.newer, theme);
          cy.document().then((doc) => {
            expect(font(doc.querySelector('.rm-article h1')), 'article h1').to.match(SERIF);
            expect(font(doc.querySelector(`${BODY} h2`)), 'article h2').to.match(SERIF);
            expect(font(doc.querySelector(`${BODY} p`)), 'article text').to.match(SANS);
          });
        });

        it('keeps the article body within the reading measure (AC1.7.2)', () => {
          visit(PAGES.newer, theme);
          cy.document().then((doc) => {
            const win = doc.defaultView;
            expect(doc.querySelector('.rm-article-layout'), 'no sidebar grid').to.equal(null);
            const toc = doc.querySelector('.rm-article-toc-container');
            const body = doc.querySelector(BODY);
            if (toc) expect(toc.getBoundingClientRect().bottom, 'contents above the body').to.be.at.most(body.getBoundingClientRect().top + 1);
            const paragraphs = [...doc.querySelectorAll(`${BODY} p`)].slice(0, 10);
            expect(paragraphs.length).to.be.at.least(1);
            paragraphs.forEach((p) => {
              const max = win.getComputedStyle(p).maxWidth;
              expect(max, 'paragraph has a measure').not.to.equal('none');
              expect(p.getBoundingClientRect().width, 'paragraph width').to.be.at.most(parseFloat(max) + 1);
            });
            const column = doc.querySelector('.rm-article-header');
            expect(column.getBoundingClientRect().width, 'one reading column').to.be.at.most(parseFloat(win.getComputedStyle(column).maxWidth) + 1);
          });
        });

        it(`shows the vote table as ${width >= 600 ? 'a ruled table' : 'stacked rows with labels'} (AC1.7.2, A-Tables-Phone)`, () => {
          visit(PAGES.newer, theme);
          cy.fixture('news-vote-section.html').then((html) => {
            cy.document().then((doc) => {
              doc.querySelector(BODY).insertAdjacentHTML('afterend', html);
              const win = doc.defaultView;
              const table = doc.querySelector('.rm-vote-table');
              const row = table.querySelector('tbody tr');
              const cell = row.querySelector('td');
              expect(win.getComputedStyle(table).borderTopWidth, 'heavy top rule').to.equal('4px');
              if (width >= 600) {
                expect(win.getComputedStyle(row).display).to.equal('table-row');
                expect(table.querySelector('thead').getBoundingClientRect().height, 'header row shown').to.be.above(10);
              } else {
                expect(win.getComputedStyle(row).display).to.equal('block');
                expect(win.getComputedStyle(row.querySelector('th')).fontFamily, 'party name first, in serif').to.match(SERIF);
                expect(win.getComputedStyle(cell, '::before').content, 'label before the value').to.equal('"Yes"');
              }
              expectNoSidewaysScroll(doc);
            });
          });
        });

        it('lets nothing scroll sideways on the news list, the newer and the older article', () => {
          Object.values(PAGES).forEach((path) => {
            visit(path, theme);
            cy.document().then(expectNoSidewaysScroll);
          });
        });

        it('gives the older article the same type, edges and table look as a newer one (AC1.7.3)', () => {
          let newer;
          visit(PAGES.newer, theme);
          cy.document().then((doc) => {
            newer = {
              h1: font(doc.querySelector('.rm-article h1')),
              left: contentEdges(doc.querySelector('article.rm-article')).left,
            };
          });
          visit(PAGES.older, theme);
          cy.document().then((doc) => {
            const win = doc.defaultView;
            const article = doc.querySelector('article.news-article');
            expect(font(article.querySelector('h1')), 'older h1').to.equal(newer.h1);
            expect(font(article.querySelector('p')), 'older text').to.match(SANS);
            expect(Math.abs(contentEdges(article).left - newer.left), 'same left edge').to.be.at.most(1);
            const table = article.querySelector('table');
            const cs = win.getComputedStyle(table);
            expect(cs.borderTopWidth, 'heavy top rule').to.equal('4px');
            expect(cs.borderTopStyle).to.equal('solid');
            expect(win.getComputedStyle(table.querySelector('td')).borderBottomWidth, 'fine row rule').to.equal('1px');
            expect(win.getComputedStyle(table.querySelector('td')).borderTopLeftRadius).to.equal('0px');
          });
        });

        it('still filters by kind, searches and loads more on the news list (AC1.7.1)', () => {
          visit(PAGES.list, theme);
          cy.get('#articles-grid .article-card').should('have.length', 20);
          cy.get('[data-testid="news-load-more-button"]').should('be.visible').click();
          cy.get('#articles-grid .article-card').should('have.length.above', 20);
          cy.get('[data-testid="news-kind-analysis"]').check({ force: true });
          cy.get('#articles-grid .article-card').each(($card) => {
            expect($card.attr('data-type')).to.equal('analysis');
          });
          cy.get('[data-testid="news-kind-analysis"]').uncheck({ force: true });
          cy.get('[data-testid="news-search-input"]').type('zzzz-no-such-article');
          cy.get('#no-results').should('be.visible');
          cy.get('[data-testid="news-clear-search-button"]').click();
          cy.get('#articles-grid .article-card').should('have.length.at.least', 1);
        });

        it('has no WCAG 2.1 AA issue for axe on the three pages, contrast, tables and landmarks included (NFR2)', () => {
          Object.values(PAGES).forEach((path) => {
            visit(path, theme);
            cy.checkPageA11y();
          });
        });
      });
    });
  });
});
