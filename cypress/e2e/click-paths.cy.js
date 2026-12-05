/**
 * Cypress E2E - click paths from the homepage (U4).
 *
 * Each path is counted from the homepage, including the click that opens
 * the target (stories.md assumption on AC2.3.1, AC2.4.1, AC2.5.1):
 *  - the latest article in at most two clicks (AC2.3.1);
 *  - a CSV download in at most three clicks, through Open data, and a
 *    member found through the search box (AC2.4.1);
 *  - a lesson in at most two clicks, through Learn and through
 *    "How a bill becomes law" (AC2.5.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Visit with clean storage so an earlier test's language does not leak. */
function visitHome() {
  cy.visit('/', { onBeforeLoad: (win) => win.localStorage.clear() });
  cy.get('main[data-rm-home]', { timeout: 15000 }).should('exist');
}

describe('Click paths from the homepage', () => {
  it('opens one of the latest articles in one click from "This week" (AC2.3.1)', () => {
    visitHome();
    cy.get('[data-rm-this-week="en"] .rm-week-title').first().click(); // click 1
    cy.location('pathname').should('match', /^\/news\/.+\.html$/);
    cy.get('h1').should('be.visible');
  });

  it('opens the newest article in two clicks through News (AC2.3.1)', () => {
    visitHome();
    cy.get('header [data-rm-frame-item="news"]').click(); // click 1
    cy.location('pathname').should('match', /^\/news\//);
    cy.get('.article-card a', { timeout: 15000 }).first().click(); // click 2
    cy.location('pathname').should('match', /^\/news\/.+\.html$/);
    cy.get('h1').should('be.visible');
  });

  it('reaches a CSV download in two clicks through Open data (AC2.4.1)', () => {
    visitHome();
    cy.get('.rm-home-search-links a[href="open-data/index.html"]').click(); // click 1
    cy.location('pathname').should('eq', '/open-data/index.html');
    cy.get('tbody a[download]').first().should('have.attr', 'href').and('match', /\.csv$/).then((href) => {
      // Click 2 would start a download; request the same URL instead.
      cy.request(new URL(String(href), `${Cypress.config('baseUrl')}/open-data/index.html`).href).its('status').should('eq', 200);
    });
  });

  it('finds a member through the search box (AC2.4.1, AC2.4.2)', () => {
    cy.request('/data/search-index.json').its('body').then((index) => {
      const member = index.entries.find((e) => e.kind === 'member');
      expect(member, 'a member in the search index').to.exist;
      visitHome();
      cy.get('#rm-home-search-input').type(`${member.terms[0]}{enter}`); // click 1: submit
      cy.get('[data-rm-home-search-results] h3').first().should('have.text', 'Members');
      cy.get('[data-rm-home-search-results] a').first().should('have.attr', 'href').and('include', 'riksdagen.se');
    });
  });

  it('opens a lesson in two clicks through Learn (AC2.5.1)', () => {
    visitHome();
    cy.get('header [data-rm-frame-item="learn"]').click(); // click 1
    cy.location('pathname').should('match', /^\/learn\//);
    cy.get('[data-rm-learn-list="en"] a').first().click(); // click 2
    cy.location('pathname').should('eq', '/learn/1-who-the-349-members-are-en.html');
    cy.contains('h2', 'Questions to discuss').should('be.visible');
  });

  it('opens a lesson in one click through "How a bill becomes law" (AC2.5.1)', () => {
    visitHome();
    cy.get('.rm-home-steps h3 a').first().click(); // click 1
    cy.location('pathname').should('match', /^\/learn\/\d-[a-z0-9-]+-en\.html$/);
    cy.get('.rm-lesson h1').should('be.visible');
  });
});
