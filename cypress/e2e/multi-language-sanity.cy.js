/**
 * Cypress E2E Tests - Multi-Language Sanity Checks
 *
 * The homepage, dashboards and news list exist once and are translated in
 * the browser (src/browser/i18n) into 14 languages, chosen with `?lang=`,
 * the saved choice or the browser language. Articles exist in English and
 * Swedish only.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

describe('Multi-Language Sanity Tests', () => {
  // Representative sample: sv (Nordic), de (continental EU), ar (RTL),
  // ja (CJK). The full 14-language set is covered by the unit tests on the
  // locale files.
  const languages = [
    { code: 'sv', name: 'Swedish', dir: 'ltr', htmlLang: 'sv', newsTitle: 'Nyheter' },
    { code: 'de', name: 'German', dir: 'ltr', htmlLang: 'de', newsTitle: 'Nachrichten' },
    { code: 'ar', name: 'Arabic', dir: 'rtl', htmlLang: 'ar' },
    { code: 'ja', name: 'Japanese', dir: 'ltr', htmlLang: 'ja', newsTitle: 'ニュース' },
  ];
  const pages = [
    { path: '/', name: 'homepage' },
    { path: '/dashboard/', name: 'CIA dashboard' },
    { path: '/dashboards/parties.html', name: 'party dashboard' },
    { path: '/news/', name: 'news list' },
  ];

  beforeEach(() => {
    cy.clearLocalStorage();
  });

  languages.forEach((lang) => {
    describe(`${lang.name} (${lang.code})`, () => {
      pages.forEach((page) => {
        it(`sets lang and dir on the ${page.name}`, () => {
          cy.visit(`${page.path}?lang=${lang.code}`);
          cy.get('html').should('have.attr', 'lang', lang.htmlLang);
          cy.get('html').should('have.attr', 'dir', lang.dir);
          cy.get('html').should('not.have.class', 'rm-i18n-pending');
          cy.get('select[data-rm-language-select]').first().should('have.value', lang.code);
        });
      });

      if (lang.newsTitle) {
        it('translates the news list heading', () => {
          cy.visit(`/news/?lang=${lang.code}`);
          cy.get('h1').should('contain.text', lang.newsTitle);
        });
      }
    });
  });

  describe('Language picker', () => {
    it('offers all 14 languages on every page', () => {
      pages.forEach((page) => {
        cy.visit(page.path);
        cy.get('select[data-rm-language-select]').first().find('option').should('have.length', 14);
      });
    });

    it('switches the homepage language and remembers it', () => {
      cy.visit('/');
      cy.get('select[data-rm-language-select]').first().select('de');
      cy.url().should('include', 'lang=de');
      cy.get('html').should('have.attr', 'lang', 'de');
      cy.visit('/dashboard/');
      cy.get('html').should('have.attr', 'lang', 'de');
    });

    it('no longer links to per-language page copies', () => {
      pages.forEach((page) => {
        cy.visit(page.path);
        cy.get('a[href*="index_sv.html"], a[href*="index_de.html"], a[href*="_ar.html"]').should('not.exist');
      });
    });
  });
});
