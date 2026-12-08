/**
 * @file cypress/e2e/frame.cy.js
 * @description The Direction A page frame (U2) on the four page types: the
 * homepage, the news list, a dashboard and an article. Checks the header
 * and footer contents (AC1.1.1, AC1.1.3), the skip link (AC1.2.1), 44 px
 * targets and no sideways scrolling at 360 px (AC1.2.3, AC1.7.2), axe WCAG
 * 2.1 AA on the frame (AC1.2.4), the dark theme surviving a reload
 * (AC1.6.2), Arabic right to left (AC1.4.2, AC1.5.1, AC1.5.2), long German
 * and Finnish labels (AC1.5.3) and the two type faces (AC1.3.1).
 *
 * Runs against `vite preview` (port 4173) after a full build.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PAGES = [
  ['homepage', '/index.html'],
  ['news list', '/news/index.html'],
  ['dashboard', '/dashboards/risk.html'],
  // An article rendered by render-lib. The 560 older articles (Feb–early May
  // 2026) carry the same frame since U2; site-frame.cy.js checks one of them.
  ['article', '/news/2026-04-19-deep-inspection-en.html'],
];

const THEME_KEY = 'riksdagsmonitor-theme';
const LANG_KEY = 'riksdagsmonitor-lang';

/** Visit with clean storage so earlier tests' language or theme do not leak. */
function visitClean(path) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
    },
  });
  cy.get('header[data-rm-frame="header"]', { timeout: 15000 }).should('exist');
}

/** The frame's interactive elements: links, buttons and fields in the header and footer. */
const FRAME_TARGETS =
  'header[data-rm-frame="header"] a, header[data-rm-frame="header"] button, header[data-rm-frame="header"] select, ' +
  'footer[data-rm-frame="footer"] a';

describe('Direction A frame', () => {
  PAGES.forEach(([name, path]) => {
    describe(name, () => {
      it('has the name, News, Dashboards, Learn, the language picker, the theme switch, Subscribe and the footer (AC1.1.1, AC1.1.3)', () => {
        visitClean(path);
        cy.get('header[data-rm-frame="header"]').within(() => {
          cy.get('[data-rm-frame-item="name"]').should('contain.text', 'Riksdagsmonitor');
          cy.get('[data-rm-frame-item="news"]').should('be.visible');
          cy.get('[data-rm-frame-item="dashboards"]').should('be.visible');
          cy.get('[data-rm-frame-item="learn"]').should('be.visible');
          cy.get('[data-rm-language-slot] select[data-rm-language-select]').should('exist');
          cy.get('button[data-rm-theme-switch]').should('be.visible');
          cy.get('[data-rm-account-link]').should('be.visible');
        });
        cy.get('footer[data-rm-frame="footer"]').should('be.visible').within(() => {
          for (const label of ['About', 'Open data', 'Privacy', 'Accessibility', 'Source code']) {
            cy.contains('a', label).should('exist');
          }
        });
      });

      it('shows "Skip to content" on the first Tab, and Enter moves focus to main (AC1.2.1)', () => {
        visitClean(path);
        cy.get('body').then(($body) => $body[0].focus());
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.focused().should('have.attr', 'data-rm-frame-item', 'skip').and('contain.text', 'Skip to content').and('be.visible');
        cy.press(Cypress.Keyboard.Keys.ENTER);
        cy.focused().should('match', 'main');
      });

      it('at 360 px: every frame target is at least 44 × 44 px and nothing scrolls sideways (AC1.2.3, AC1.7.2)', () => {
        cy.viewport(360, 740);
        visitClean(path);
        cy.get(FRAME_TARGETS).filter(':visible').each(($el) => {
          const rect = $el[0].getBoundingClientRect();
          expect(rect.width, `${$el[0].outerHTML.slice(0, 80)} width`).to.be.at.least(44);
          expect(rect.height, `${$el[0].outerHTML.slice(0, 80)} height`).to.be.at.least(44);
        });
        cy.document().then((doc) => {
          expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
        });
      });

      it('has no WCAG 2.1 AA violations in the frame, light and dark (AC1.2.4)', () => {
        visitClean(path);
        cy.checkFrameA11y();
        cy.get('button[data-rm-theme-switch]').click();
        cy.get('html').should('have.attr', 'data-theme', 'dark');
        cy.checkFrameA11y();
      });

      it('uses Source Serif 4 for headings and Public Sans for text in the frame (AC1.3.1)', () => {
        visitClean(path);
        cy.get('[data-rm-frame-item="name"]').should(($el) => {
          expect(getComputedStyle($el[0]).fontFamily).to.match(/Source Serif 4/);
        });
        cy.get('[data-rm-frame-item="news"]').should(($el) => {
          expect(getComputedStyle($el[0]).fontFamily).to.match(/Public Sans/);
        });
      });
    });
  });

  it('turns the dark theme on, and it survives a reload (AC1.6.2)', () => {
    visitClean('/news/index.html');
    cy.get('html').should('have.attr', 'data-theme', 'light');
    cy.get('button[data-rm-theme-switch]').should('have.attr', 'aria-pressed', 'false').click();
    cy.get('html').should('have.attr', 'data-theme', 'dark');
    cy.get('button[data-rm-theme-switch]').should('have.attr', 'aria-pressed', 'true');
    cy.window().its('localStorage').invoke('getItem', THEME_KEY).should('eq', 'dark');
    cy.reload();
    cy.get('html').should('have.attr', 'data-theme', 'dark');
    cy.get('button[data-rm-theme-switch]').should('have.attr', 'aria-pressed', 'true');
  });

  it('keeps Arabic on the next page and after a reload, right to left, with the name read left to right (AC1.4.2, AC1.5.1, AC1.5.2)', () => {
    visitClean('/index.html?lang=ar');
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    cy.window().its('localStorage').invoke('getItem', LANG_KEY).should('eq', 'ar');
    cy.get('header[data-rm-frame="header"] [data-rm-frame-item="news"]').click();
    cy.location('pathname').should('include', '/news/');
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    cy.reload();
    cy.get('html').should('have.attr', 'dir', 'rtl');
    cy.get('[data-rm-frame-item="name"] [dir="ltr"]').should(($name) => {
      expect(getComputedStyle($name[0]).direction).to.equal('ltr');
    });
    // The menu starts on the right: News sits right of Learn.
    cy.get('[data-rm-frame-item="news"]').then(($news) => {
      cy.get('[data-rm-frame-item="learn"]').should(($learn) => {
        expect($news[0].getBoundingClientRect().left).to.be.greaterThan($learn[0].getBoundingClientRect().left);
      });
    });
  });

  // Loop-back 1 (NFR1, AC2.3.2): the i18n script swaps the static language
  // label for the wider <select>. The header must not grow and main must not
  // move when it does, or mobile Lighthouse reports a layout shift.
  [360, 412].forEach((width) => {
    [
      ['homepage', '/index.html'],
      ['news article', '/news/2026-04-19-deep-inspection-en.html'],
    ].forEach(([name, path]) => {
      it(`keeps the header height and the top of main when the language picker loads, ${name} at ${width} px (loop-back 1)`, () => {
        cy.viewport(width, 800);
        const measure = () =>
          cy.document().then((doc) => cy.wrap(doc.fonts.ready).then(() => {
            const header = doc.querySelector('header[data-rm-frame="header"]');
            const main = doc.querySelector('main');
            expect(header, 'frame header').to.not.equal(null);
            expect(main, 'main').to.not.equal(null);
            return {
              header: header.getBoundingClientRect().height,
              mainTop: main.getBoundingClientRect().top + doc.defaultView.scrollY,
            };
          }));

        // Before: block the bundled scripts so the static label stays in the slot.
        cy.intercept({ method: 'GET', pathname: /^\/assets\/js\/.+\.js$/ }, {
          statusCode: 200,
          headers: { 'content-type': 'application/javascript' },
          body: '',
        }).as('blockedScripts');
        visitClean(path);
        cy.get('[data-rm-language-slot] .rm-lang-picker-current').should('exist');
        cy.get('[data-rm-language-slot] select').should('not.exist');
        measure().then((before) => {
          // After: a fresh visit with the scripts, once the select is in.
          cy.intercept({ method: 'GET', pathname: /^\/assets\/js\/.+\.js$/ }, (req) => req.continue());
          visitClean(path);
          cy.get('[data-rm-language-slot] select[data-rm-language-select]').should('exist');
          measure().then((after) => {
            expect(after.header, 'header height').to.be.closeTo(before.header, 1);
            expect(after.mainTop, 'top of main').to.be.closeTo(before.mainTop, 1);
          });
        });
      });
    });
  });

  ['de', 'fi'].forEach((lang) => {
    it(`wraps the ${lang} frame labels without overlap at 360 px (AC1.5.3)`, () => {
      cy.viewport(360, 740);
      visitClean(`/news/index.html?lang=${lang}`);
      cy.get('html').should('have.attr', 'lang', lang);
      cy.get(FRAME_TARGETS).filter(':visible').then(($els) => {
        const rects = [...$els].map((el) => el.getBoundingClientRect());
        rects.forEach((a, i) => {
          rects.slice(i + 1).forEach((b) => {
            const overlap = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            expect(overlap, `frame targets ${i} and ${rects.indexOf(b)} overlap`).to.equal(false);
          });
        });
      });
      cy.document().then((doc) => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth);
      });
    });
  });
});
