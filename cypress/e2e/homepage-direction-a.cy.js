/**
 * @file cypress/e2e/homepage-direction-a.cy.js
 * @description The rendered Direction A homepage (US-0405 U3, US1.6
 * AC1.6.1–2, NFR2), at 360 and 1600 px, in the light and dark themes:
 *
 *  - no banner image or gradient in the top section;
 *  - Source Serif 4 for the h1 and Public Sans for text;
 *  - every section on the same left and right edges as the frame;
 *  - the hemicycle beside the seat list at 1600 px and stacked at 360 px,
 *    with nothing scrolling sideways;
 *  - the search still lists results, and "This week" still switches
 *    between English and Swedish;
 *  - axe finds no WCAG 2.1 AA issue (contrast and landmarks included).
 *
 * Runs against `vite preview`. The session, subscription status and search
 * index are stubbed, so no service is needed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const WIDTHS = [360, 1600];
const THEMES = ['light', 'dark'];

const INDEX = {
  version: 1,
  generatedAt: '2026-12-06T00:00:00Z',
  startDate: '2018-09-24',
  counts: { member: 0, vote: 1, document: 0 },
  entries: [
    { id: 'vote:A', kind: 'vote', title: 'FiU1 Statens budget', url: 'https://data.riksdagen.se/votering/A/html', terms: ['fiu1', 'statens', 'budget'], publishedOn: '2026-12-05' },
  ],
};

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Stub the frame's session check, the subscription status and the search index. */
function stubApi() {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: false } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: { available: true, signedIn: false, active: false } });
  cy.intercept('GET', '/data/search-index.json', { statusCode: 200, body: INDEX }).as('index');
}

/** Visit the homepage in `theme` with clean storage. */
function visitHome(theme, query = '') {
  stubApi();
  emulateScheme(theme);
  cy.visit(`/index.html${query}`, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.localStorage.setItem(THEME_KEY, theme);
    },
  });
  cy.get('main[data-rm-home]', { timeout: 15000 }).should('exist');
  cy.get('html').should('have.attr', 'data-theme', theme);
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

afterEach(() => {
  emulateScheme('');
});

describe('Direction A homepage (US-0405 U3)', () => {
  WIDTHS.forEach((width) => {
    THEMES.forEach((theme) => {
      context(`${width} px, ${theme}`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('shows no banner image or gradient in the top section (AC1.6.1)', () => {
          visitHome(theme);
          cy.get('main > section').first().then(($top) => {
            const top = $top[0];
            const win = top.ownerDocument.defaultView;
            expect([...top.children].map((el) => el.tagName)).to.deep.equal(['H1', 'P']);
            expect(top.querySelectorAll('img, picture, svg')).to.have.length(0);
            [top, ...top.querySelectorAll('*')].forEach((el) => {
              ['', '::before', '::after'].forEach((pseudo) => {
                const bg = win.getComputedStyle(el, pseudo || null).backgroundImage;
                expect(bg, `${el.tagName}${pseudo} background`).to.equal('none');
              });
            });
            expect(top.ownerDocument.querySelectorAll('.hero-banner, picture.hero-banner')).to.have.length(0);
          });
        });

        it('uses Source Serif 4 for the h1 and Public Sans for text (FR1.1)', () => {
          visitHome(theme);
          cy.get('#rm-home-title').then(($h) => {
            const cs = getComputedStyle($h[0]);
            expect(cs.fontFamily).to.match(/^["']?Source Serif 4/);
            expect(parseFloat(cs.fontSize)).to.equal(width >= 600 ? 48 : 34);
          });
          cy.get('.rm-home-lead').first().then(($p) => {
            expect(getComputedStyle($p[0]).fontFamily).to.match(/^["']?Public Sans/);
          });
          cy.get('.rm-week-summary, .rm-week-quiet').first().then(($p) => {
            expect(getComputedStyle($p[0]).fontFamily).to.match(/^["']?Public Sans/);
          });
        });

        it('puts every section on the same left and right edges as the frame (FR1.2)', () => {
          visitHome(theme);
          cy.document().then((doc) => {
            const header = contentEdges(doc.querySelector('.rm-frame-header-inner'));
            const wraps = [...doc.querySelectorAll('main .rm-wrap')];
            expect(wraps.length).to.be.at.least(5);
            wraps.forEach((wrap) => {
              const edges = contentEdges(wrap);
              const name = wrap.className;
              expect(Math.abs(edges.left - header.left), `${name} left ${edges.left} vs ${header.left}`).to.be.at.most(1);
              expect(Math.abs(edges.right - header.right), `${name} right ${edges.right} vs ${header.right}`).to.be.at.most(1);
            });
          });
        });

        it(`${width >= 600 ? 'puts the seat list beside' : 'stacks the seat list under'} the hemicycle, with no sideways scrolling (AC1.6.2)`, () => {
          visitHome(theme);
          cy.get('svg.rm-hemicycle circle').should('have.length', 349);
          cy.document().then((doc) => {
            const chamber = doc.querySelector('.rm-home-chamber').getBoundingClientRect();
            const key = doc.querySelector('.rm-home-seat-key').getBoundingClientRect();
            if (width >= 600) {
              expect(key.left, 'seat list starts after the hemicycle').to.be.at.least(chamber.right);
              expect(key.top, 'seat list on the same row').to.be.below(chamber.bottom);
            } else {
              expect(key.top, 'seat list below the hemicycle').to.be.at.least(chamber.bottom - 1);
            }
            expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
            doc.querySelectorAll('.rm-seat-item').forEach((li) => {
              expect(li.querySelector('.rm-seat-name').textContent.trim(), 'name beside colour').not.to.equal('');
              expect(li.querySelector('.rm-seat-count').textContent.trim(), 'number beside colour').to.match(/^\d+$/);
            });
          });
        });

        it('still lists search results, and switches "This week" between English and Swedish', () => {
          visitHome(theme);
          cy.get('[data-rm-this-week="en"]').should('be.visible');
          cy.get('[data-rm-this-week="sv"]').should('not.be.visible');
          cy.get('[data-testid="home-search-input"]').type('budget{enter}');
          cy.wait('@index');
          cy.get('[data-rm-home-search-results] a').first().should('have.attr', 'href').and('include', 'riksdagen.se');
          visitHome(theme, '?lang=sv');
          cy.get('[data-rm-this-week="sv"]').should('be.visible');
          cy.get('[data-rm-this-week="en"]').should('not.be.visible');
          cy.get('.rm-home-steps h3 a').first().should('have.attr', 'href').and('match', /-sv\.html$/);
        });

        it('has no WCAG 2.1 AA issue for axe, contrast and landmarks included (NFR2)', () => {
          visitHome(theme);
          cy.checkPageA11y();
        });
      });
    });
  });
});
