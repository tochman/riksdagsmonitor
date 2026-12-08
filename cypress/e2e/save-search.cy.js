/**
 * Cypress E2E - "Save this search" under the homepage search (unit U7,
 * AC8.12.1). Every `/api/*` call and the search index are intercepted, so
 * no Supabase service or build-time index is needed.
 *
 *  - Signed in and active: searching shows the button; saving posts the
 *    query and the page language and confirms with a link to the saved
 *    searches in the members' area.
 *  - Signed out: a "Subscribers can get alerts" link to Subscribe shows
 *    instead, and nothing is posted.
 *  - axe reports no WCAG 2.1 AA violations with the confirmation showing.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PAGE = '/index.html';

const INDEX = {
  version: 1,
  generatedAt: '2026-12-06T00:00:00Z',
  startDate: '2018-09-24',
  counts: { member: 0, vote: 1, document: 0 },
  entries: [
    { id: 'vote:A', kind: 'vote', title: 'FiU1 Statens budget', url: 'https://data.riksdagen.se/votering/A/html', terms: ['fiu1', 'statens', 'budget'], publishedOn: '2026-12-05' },
  ],
};

const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T00:00:00Z', cancelAtPeriodEnd: false, message: null };

/** Intercept the frame's session check, the subscription status and the index. */
function stubApi(status, signedIn) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: status }).as('status');
  cy.intercept('GET', '/data/search-index.json', { statusCode: 200, body: INDEX }).as('index');
}

/** Visit in English with clean storage, then search for `query`. */
function search(query) {
  cy.visit(PAGE, { onBeforeLoad: (win) => win.localStorage.clear() });
  cy.get('form[data-rm-home-search]', { timeout: 15000 }).should('exist');
  cy.get('#rm-home-search-input').type(`${query}{enter}`);
  cy.wait('@status');
}

describe('Save this search', () => {
  it('signed in and active, saves the search and confirms with the members’ area link (AC8.12.1)', () => {
    stubApi(ACTIVE, true);
    cy.intercept('POST', '/api/saved-searches', { statusCode: 201, body: { search: { id: 's1', query: 'budget' } } }).as('save');
    search('budget');
    cy.get('[data-rm-save-search-button]').should('be.visible').click();
    cy.wait('@save').its('request.body').should('deep.equal', { query: 'budget', language: 'en' });
    cy.get('[data-rm-save-search]').should('contain.text', 'Saved');
    cy.get('[data-rm-save-search] a').should('have.attr', 'href', '/members/saved-searches/');
  });

  it('signed out, shows the Subscribe link and posts nothing', () => {
    stubApi({ available: true, signedIn: false }, false);
    cy.intercept('POST', '/api/saved-searches', cy.spy().as('saveSpy'));
    search('budget');
    cy.get('[data-rm-save-search] a').should('have.attr', 'href', '/subscribe/').and('contain.text', 'Subscribers can get alerts');
    cy.get('[data-rm-save-search-button]').should('not.exist');
    cy.get('@saveSpy').should('not.have.been.called');
  });

  it('axe reports no WCAG 2.1 AA violations, with the confirmation showing', () => {
    stubApi(ACTIVE, true);
    cy.intercept('POST', '/api/saved-searches', { statusCode: 201, body: { search: { id: 's1', query: 'budget' } } }).as('save');
    search('budget');
    cy.get('[data-rm-save-search-button]').click();
    cy.wait('@save');
    cy.get('[data-rm-save-search]').should('contain.text', 'Saved');
    cy.checkPageA11y();
  });
});
