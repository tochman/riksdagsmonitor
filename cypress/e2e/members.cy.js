/**
 * Cypress E2E - the members' area and account deletion (unit U8). Every
 * `/api/*` call is intercepted, so no Supabase or Stripe service is needed.
 *
 *  - Signed out, the forecasts page shows only the sign-in notice, with a
 *    link that comes back to the page (AC8.4.1, AC8.4.3).
 *  - An ended session shows the session-expired notice (AC8.4.4).
 *  - A lapsed subscription shows the renew notice (AC8.4.2).
 *  - An active subscriber sees the forecasts (AC8.11.1, AC8.11.4).
 *  - The account page deletes the account only after the typed DELETE, and
 *    then says so (AC8.10.4).
 *  - axe reports no WCAG 2.1 AA violations.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const FORECASTS = '/members/forecasts/index.html';
const FILE_URL = '/api/members-file?path=forecasts.json';

const FORECASTS_FILE = {
  version: 1,
  generatedAt: '2027-03-01T04:30:00.000Z',
  term: '2026–2030',
  committees: [
    {
      committee: 'FIU',
      matters: [
        { id: 'FiU20', title: 'Vårändringsbudget', receivedOn: '2027-02-01', forecast: { kind: 'forecast', expectedWeek: '2027-W12', expectedOn: '2027-03-22', medianDays: 49, mattersCounted: 14 } },
        { id: 'FiU21', title: 'Ny fråga', receivedOn: '2027-02-20', forecast: { kind: 'too-little-data', mattersCounted: 2, minimumMatters: 5 } },
      ],
    },
  ],
};

function stubSession(signedIn) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn } });
}

function visitClean(path) {
  cy.visit(path, { onBeforeLoad: (win) => win.localStorage.clear() });
  cy.get('main', { timeout: 15000 }).should('exist');
}

/** axe-core on the whole page (the project's own command; cypress-axe is not used). */
function checkA11y() {
  cy.checkPageA11y();
}

describe('Members\' area access', () => {
  it('signed out, shows only the sign-in notice (AC8.4.1, AC8.4.3)', () => {
    stubSession(false);
    cy.intercept('GET', FILE_URL, { statusCode: 401, body: { error: 'signed_out' } }).as('file');
    visitClean(FORECASTS);
    cy.wait('@file');
    cy.get('[data-rm-members-notice]').should('be.visible').and('contain.text', 'Sign in');
    cy.get('[data-rm-members-notice] a').should('have.attr', 'href', '/sign-in/?returnTo=%2Fmembers%2Fforecasts%2F');
    cy.get('[data-rm-members-content]').should('not.be.visible');
    checkA11y();
  });

  it('says when the session has ended (AC8.4.4)', () => {
    stubSession(false);
    cy.intercept('GET', FILE_URL, { statusCode: 401, body: { error: 'session_expired' } }).as('file');
    visitClean(FORECASTS);
    cy.wait('@file');
    cy.get('[data-rm-members-notice]').should('be.visible').and('contain.text', 'session has ended');
    cy.get('[data-rm-members-content]').should('not.be.visible');
  });

  it('for a lapsed subscription, offers to renew (AC8.4.2)', () => {
    stubSession(true);
    cy.intercept('GET', FILE_URL, { statusCode: 403, body: { error: 'subscription_ended' } }).as('file');
    visitClean(FORECASTS);
    cy.wait('@file');
    cy.get('[data-rm-members-notice] a').should('have.attr', 'href', '/subscribe/');
    cy.get('[data-rm-members-content]').should('not.be.visible');
  });

  it('shows the forecasts to an active subscriber (AC8.11.1, AC8.11.4)', () => {
    stubSession(true);
    cy.intercept('GET', FILE_URL, { statusCode: 200, body: FORECASTS_FILE }).as('file');
    visitClean(FORECASTS);
    cy.wait('@file');
    cy.get('[data-rm-members-content]').should('be.visible');
    cy.get('[data-rm-members-committee]').should('have.length', 1).and('contain.text', 'week 12, 2027');
    cy.get('[data-rm-members-committee]').should('contain.text', 'Too little data to estimate');
    checkA11y();
  });
});

describe('Account deletion (AC8.10.4)', () => {
  it('deletes only after the typed DELETE, then says the account is deleted', () => {
    stubSession(true);
    cy.intercept('GET', '/api/subscription-status', {
      statusCode: 200,
      body: { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T12:00:00.000Z', cancelAtPeriodEnd: false, message: null },
    });
    cy.intercept('POST', '/api/account-delete', { statusCode: 200, body: { deleted: true } }).as('delete');
    visitClean('/account/index.html');
    // Wait until the account script has run (it shows the plan), so the
    // click is not lost to the lazy loader. Without the older stylesheet's
    // background images the page loads sooner than the script (US-0405 U1).
    cy.get('[data-rm-billing-plan-details]').should('be.visible');
    cy.get('[data-rm-privacy-delete]').click();
    cy.get('[data-rm-privacy-dialog]').should('be.visible');
    cy.get('[data-rm-privacy-confirm]').should('be.disabled');
    cy.get('[data-rm-privacy-confirm-input]').type('DELETE');
    cy.get('[data-rm-privacy-confirm]').should('not.be.disabled').click();
    cy.wait('@delete').its('request.body').should('deep.equal', { confirm: 'DELETE' });
    cy.get('[data-rm-privacy-notice]').should('be.visible').and('contain.text', 'deleted');
    checkA11y();
  });
});
