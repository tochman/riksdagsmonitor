/**
 * Cypress E2E - the Subscribe page (unit U6). Every `/api/*` call is
 * intercepted, so no Supabase or Stripe service is needed.
 *
 *  - The page compares the plans and shows both prices (AC8.1.1).
 *  - Signed out, people sign in before paying (Step 18a): the form posts
 *    the email to `/api/auth-sign-in` with a `returnTo` that keeps the
 *    chosen plan, then says to check the email. No checkout is posted.
 *  - Signed in, choosing a plan and continuing posts only the plan and
 *    follows the returned address (AC8.1.2); here the address is the page's
 *    own cancelled return, which then says no payment was made (AC8.2.3).
 *  - When the status answers 503, sign-up is temporarily unavailable and
 *    the form is disabled (AC8.9.2).
 *  - axe reports no WCAG 2.1 AA violations.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PAGE = '/subscribe/index.html';

/** Intercept the frame's session check and the billing status. */
function stubApi(statusReply, signedIn = false) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn } });
  cy.intercept('GET', '/api/subscription-status', statusReply).as('status');
}

/** Visit with clean storage, so an earlier language choice does not leak. */
function visitClean(path) {
  cy.visit(path, { onBeforeLoad: (win) => win.localStorage.clear() });
  cy.get('main', { timeout: 15000 }).should('exist');
}

describe('Subscribe page', () => {
  it('loads with the comparison and both plans (AC8.1.1)', () => {
    stubApi({ statusCode: 200, body: { available: true, signedIn: false } });
    visitClean(PAGE);
    cy.wait('@status');
    cy.get('main h1').should('be.visible');
    cy.get('main table tbody tr').should('have.length.greaterThan', 5);
    cy.get('[data-rm-billing-price="monthly"]').should('contain.text', '9');
    cy.get('[data-rm-billing-price="yearly"]').should('contain.text', '90');
  });

  it('signed out, emails a sign-in link that comes back with the plan, and posts no checkout (Step 18a)', () => {
    stubApi({ statusCode: 200, body: { available: true, signedIn: false } });
    cy.intercept('POST', '/api/billing-checkout', cy.spy().as('checkoutSpy'));
    cy.intercept('POST', '/api/auth-sign-in', { statusCode: 202, body: { status: 'sent' } }).as('signIn');
    visitClean(PAGE);
    cy.wait('@status');
    cy.get('[data-rm-billing-continue]').should('contain.text', 'sign-in link');
    cy.get('input[name="plan"][value="yearly"]').check();
    cy.get('input[name="email"]').type('reader@example.org');
    cy.get('[data-rm-billing-continue]').click();
    cy.wait('@signIn').its('request.body').should('deep.equal', { email: 'reader@example.org', returnTo: '/subscribe/?plan=yearly' });
    cy.get('[data-rm-billing-notice]').should('be.visible').and('contain.text', 'Check your email');
    cy.get('@checkoutSpy').should('not.have.been.called');
  });

  it('signed in, posts only the chosen plan, follows the returned address and shows the cancelled message (AC8.1.2, AC8.2.3)', () => {
    stubApi({ statusCode: 200, body: { available: true, signedIn: true, active: false, plan: null, status: null } }, true);
    visitClean(PAGE);
    cy.wait('@status');
    cy.location('origin').then((origin) => {
      cy.intercept('POST', '/api/billing-checkout', {
        statusCode: 200,
        body: { url: `${origin}${PAGE}?checkout=cancelled` },
      }).as('checkout');
    });
    cy.get('[data-rm-billing-email-field]').should('not.be.visible');
    cy.get('input[name="plan"][value="yearly"]').check();
    cy.get('[data-rm-billing-continue]').should('contain.text', 'Continue').click();
    cy.wait('@checkout').its('request.body').should('deep.equal', { plan: 'yearly' });
    cy.location('search').should('equal', '?checkout=cancelled');
    cy.get('[data-rm-billing-notice]').should('be.visible').and('contain.text', 'No payment was made');
  });

  it('says sign-up is temporarily unavailable and disables the form when the status is 503 (AC8.9.2)', () => {
    stubApi({ statusCode: 503, body: { available: false } });
    visitClean(PAGE);
    cy.wait('@status');
    cy.get('[data-rm-billing-notice]').should('be.visible').and('contain.text', 'temporarily unavailable');
    cy.get('[data-rm-billing-continue]').should('be.disabled');
  });

  it('axe reports no WCAG 2.1 AA violations, with a message showing', () => {
    stubApi({ statusCode: 200, body: { available: true, signedIn: false } });
    visitClean(`${PAGE}?checkout=signin`);
    cy.wait('@status');
    cy.get('[data-rm-billing-notice]').should('be.visible').and('contain.text', 'Sign in to finish');
    cy.checkPageA11y();
  });
});
