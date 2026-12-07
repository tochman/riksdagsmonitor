/**
 * @file cypress/e2e/site-frame.cy.js
 * @description The rendered tagline and footer language row of the
 * Direction A frame (US-0405 U2): the tagline under the name in the
 * interface language (US1.4 AC1.4.1–3), the Arabic header right to left,
 * the 14 footer language links by their own names and the Svenska link
 * opening a working Swedish page (US1.5 AC1.5.1–2), and the dark Subscribe
 * button colours with axe finding no contrast issue.
 *
 * Runs on the homepage, a newer (render-lib) article, an older article that
 * got the frame from the normaliser, and a static page, at 360 and 1600 px,
 * against `vite preview` (port 4173).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PAGES = [
  ['homepage', '/index.html'],
  ['newer article', '/news/2026-04-19-deep-inspection-en.html'],
  ['older article', '/news/2026-03-03-ai-facial-recognition-police-en.html'],
  ['static page', '/privacy.html'],
];

const WIDTHS = [360, 1600];

const THEME_KEY = 'riksdagsmonitor-theme';

/** The 14 interface languages by their own names, in the footer's order. */
const NATIVE_NAMES = [
  'English', 'Svenska', 'Dansk', 'Norsk', 'Suomi', 'Deutsch', 'Français',
  'Español', 'Nederlands', 'العربية', 'עברית', '日本語', '한국어', '中文',
];

const TAGLINE = {
  en: "Sweden's parliament, explained. Open source.",
  sv: 'Sveriges riksdag, förklarad. Öppen källkod.',
  de: 'Schwedens Parlament, verständlich erklärt. Open Source.',
};

/** Visit with clean storage (and a stored theme when given). */
function visitClean(path, theme) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      if (theme) win.localStorage.setItem(THEME_KEY, theme);
    },
  });
  cy.get('header[data-rm-frame="header"]', { timeout: 15000 }).should('exist');
}

const tagline = () => cy.get('header[data-rm-frame="header"] [data-i18n="frame.tagline"]');
const languageLinks = () => cy.get('footer[data-rm-frame="footer"] nav.rm-frame-languages a');

describe('Site frame: tagline and footer language row (US-0405 U2)', () => {
  PAGES.forEach(([name, path]) => {
    WIDTHS.forEach((width) => {
      context(`${name} at ${width} px`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('shows the tagline right under the name (AC1.4.1)', () => {
          visitClean(path);
          tagline().should('be.visible').and('have.text', TAGLINE.en);
          cy.get('[data-rm-frame-item="name"] .rm-ltr').then(($name) => {
            tagline().should(($tagline) => {
              const nameBox = $name[0].getBoundingClientRect();
              const taglineBox = $tagline[0].getBoundingClientRect();
              expect(taglineBox.top, 'tagline top').to.be.at.least(nameBox.bottom - 1);
              expect(taglineBox.top - nameBox.bottom, 'gap under the name').to.be.below(24);
            });
          });
        });

        it('shows the 14 languages in the footer by their own names (AC1.5.1)', () => {
          visitClean(path);
          languageLinks().should('have.length', 14).then(($links) => {
            expect([...$links].map((a) => a.textContent.trim())).to.deep.equal(NATIVE_NAMES);
          });
          languageLinks().each(($a) => {
            const rect = $a[0].getBoundingClientRect();
            expect(rect.width, `${$a.text()} width`).to.be.at.least(44);
            expect(rect.height, `${$a.text()} height`).to.be.at.least(44);
          });
          cy.document().then((doc) => {
            expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
          });
        });
      });
    });

    context(name, () => {
      // Articles and static pages keep <html lang> in their content language;
      // only the frame follows the interface language, so these check the frame.
      it('shows the German tagline when the interface is German (AC1.4.1)', () => {
        visitClean(`${path}?lang=de`);
        tagline().should('have.text', TAGLINE.de);
      });

      it('lays out the header right to left in Arabic (AC1.4.3, AC1.5.1)', () => {
        visitClean(`${path}?lang=ar`);
        cy.get('header[data-rm-frame="header"]').should(($h) => {
          expect(getComputedStyle($h[0]).direction).to.equal('rtl');
        });
        cy.get('[data-rm-frame-item="news"]').then(($news) => {
          cy.get('[data-rm-frame-item="learn"]').should(($learn) => {
            expect($news[0].getBoundingClientRect().left).to.be.greaterThan($learn[0].getBoundingClientRect().left);
          });
        });
      });

      it('in dark mode the Subscribe button is #8fb0ff with #15191f text, and axe finds no contrast issue (AC1.4.2)', () => {
        visitClean(path, 'dark');
        cy.get('html').should('have.attr', 'data-theme', 'dark');
        cy.get('[data-rm-account-link]').should(($b) => {
          const cs = getComputedStyle($b[0]);
          expect(cs.backgroundColor).to.equal('rgb(143, 176, 255)');
          expect(cs.color).to.equal('rgb(21, 25, 31)');
        });
        cy.checkFrameA11y();
      });
    });
  });

  ['/index.html', '/dashboards/risk.html'].forEach((path) => {
    it(`following Svenska from the English-only ${path} opens a working page with the Swedish interface (AC1.5.2)`, () => {
      visitClean(path);
      languageLinks().contains('Svenska').click();
      cy.location('search').should('include', 'lang=sv');
      cy.get('html').should('have.attr', 'lang', 'sv');
      cy.get('main').should('be.visible');
      tagline().should('have.text', TAGLINE.sv);
      cy.get('footer[data-rm-frame="footer"] nav.rm-frame-languages a[aria-current="true"]').should('have.text', 'Svenska');
    });
  });

  it('following Svenska from an article opens its own Swedish file (AC1.5.2)', () => {
    visitClean('/news/2026-03-03-ai-facial-recognition-police-en.html');
    languageLinks().contains('Svenska').click();
    cy.location('pathname').should('match', /2026-03-03-ai-facial-recognition-police-sv\.html$/);
    cy.get('html').should('have.attr', 'lang', 'sv');
    tagline().should('have.text', TAGLINE.sv);
  });
});
