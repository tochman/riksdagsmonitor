/**
 * @file cypress/e2e/member-pages-direction-a.cy.js
 * @description The rendered Direction A member pages (US-0405 U7, US1.9
 * AC1.9.1–AC1.9.3, FR2.4, NFR2): Learn, a lesson, Subscribe, sign-in,
 * account and a members' page, at 360 and 1600 px, in the light and dark
 * themes:
 *
 *  - Source Serif 4 for headings and Public Sans for text, and every
 *    section on the page edges;
 *  - the Subscribe and Continue buttons in the Subscribe colours
 *    (#8fb0ff with #15191f text in the dark theme);
 *  - the sign-in error for an address without "@", and "check your email"
 *    for a valid one;
 *  - each members' state notice, and the content for an active subscriber;
 *  - account download, and the delete confirmation needing DELETE;
 *  - nothing scrolls sideways, and touch targets are at least 44 px;
 *  - axe finds no WCAG 2.1 AA issue (contrast, forms, landmarks).
 *
 * Runs against `vite preview`. Every `/api/*` call is stubbed, so no
 * service is needed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const WIDTHS = [360, 1600];
const THEMES = ['light', 'dark'];

const PAGES = {
  learn: '/learn/index.html',
  lesson: '/learn/2-how-a-bill-becomes-law-en.html',
  subscribe: '/subscribe/index.html',
  signIn: '/sign-in/index.html',
  account: '/account/index.html',
  members: '/members/forecasts/index.html',
};

const FILE_URL = '/api/members-file?path=forecasts.json';
const FORECASTS_FILE = {
  version: 1,
  generatedAt: '2027-03-01T04:30:00.000Z',
  term: '2026–2030',
  committees: [
    { committee: 'FIU', matters: [{ id: 'FiU20', title: 'Vårändringsbudget', receivedOn: '2027-02-01', forecast: { kind: 'forecast', expectedWeek: '2027-W12', expectedOn: '2027-03-22', medianDays: 49, mattersCounted: 14 } }] },
  ],
};
const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T12:00:00.000Z', cancelAtPeriodEnd: false, message: null };
const SIGNED_OUT = { available: true, signedIn: false, active: false };

/** The colours each theme should give (design-system-mapping.md). */
const COLOURS = {
  light: { subscribe: 'rgb(31, 69, 181)', onSubscribe: 'rgb(255, 255, 255)', error: 'rgb(164, 22, 26)' },
  dark: { subscribe: 'rgb(143, 176, 255)', onSubscribe: 'rgb(21, 25, 31)', error: 'rgb(255, 138, 138)' },
};

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Stub the account calls; `signedIn` picks the session and subscription answers. */
function stubAccount(signedIn) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: signedIn ? ACTIVE : SIGNED_OUT });
}

/** Visit `path` in `theme` with clean storage. Stubs must be set before. */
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

/** Visit a members' page with the access check answered by `status` and `body`. */
function visitMembers(theme, status, body) {
  stubAccount(status === 200);
  cy.intercept('GET', FILE_URL, { statusCode: status, body }).as('file');
  visit(PAGES.members, theme);
  cy.wait('@file');
}

/** Visit every page kind in turn, running `check` on each document. */
function eachPage(theme, check) {
  Object.entries(PAGES).forEach(([name, path]) => {
    if (name === 'members') visitMembers(theme, 200, FORECASTS_FILE);
    else {
      stubAccount(name === 'account');
      visit(path, theme);
    }
    if (name === 'account') cy.get('[data-rm-billing-plan-details]').should('be.visible');
    // Wait for the access check to finish: on a cold first visit the
    // "Checking your subscription…" line can still be showing when the
    // file stub has answered, and the layout check would measure it.
    if (name === 'members') cy.get('[data-rm-members-loading]').should('not.be.visible');
    cy.document().then((doc) => check(doc, name));
  });
}

const font = (el) => el.ownerDocument.defaultView.getComputedStyle(el).fontFamily;
const SERIF = /^["']?Source Serif 4/;
const SANS = /^["']?Public Sans/;

/** The content-box left edge of an element. */
function contentLeft(el) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  return el.getBoundingClientRect().left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
}

const isShown = (el) => el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden';

/** Controls that must meet the 44 px target (inline text links are exempt, WCAG 2.5.8). */
const TARGETS = [
  'main button', 'main input:not([type="radio"])', 'main .rm-button', 'main .rm-billing-plan',
  'main .rm-lesson-title', 'main .rm-toc a', 'main .rm-lesson-nav a', 'main .rm-members-links a',
  'main .rm-members-notice a', '.rm-frame-account',
].join(', ');

afterEach(() => {
  emulateScheme('');
});

describe('Direction A member pages (US-0405 U7)', () => {
  WIDTHS.forEach((width) => {
    THEMES.forEach((theme) => {
      context(`${width} px, ${theme}`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('sets headings in Source Serif 4 and text in Public Sans, with every section on the page edges (AC1.9.1–AC1.9.3)', () => {
          eachPage(theme, (doc, name) => {
            const page = doc.querySelector('main .rm-page');
            expect(page, `${name} .rm-page`).not.to.equal(null);
            expect(font(page.querySelector('h1')), `${name} h1`).to.match(SERIF);
            const text = page.querySelector('.rm-lead, p');
            expect(font(text), `${name} text`).to.match(SANS);
            const edge = contentLeft(page);
            [...page.children].filter(isShown).forEach((child) => {
              expect(Math.abs(child.getBoundingClientRect().left - edge), `${name} ${child.tagName}.${child.className}`).to.be.at.most(1);
            });
          });
        });

        it('colours the Subscribe link and the Continue button with the Subscribe tokens (FR2.4)', () => {
          stubAccount(false);
          visit(PAGES.subscribe, theme);
          cy.document().then((doc) => {
            const win = doc.defaultView;
            for (const selector of ['.rm-frame-account', '[data-rm-billing-continue]']) {
              const cs = win.getComputedStyle(doc.querySelector(selector));
              expect(cs.backgroundColor, `${selector} fill`).to.equal(COLOURS[theme].subscribe);
              expect(cs.color, `${selector} text`).to.equal(COLOURS[theme].onSubscribe);
            }
          });
        });

        it('shows the sign-in error for an address without "@", and "check your email" for a valid one (AC1.9.2)', () => {
          stubAccount(false);
          cy.intercept('POST', '/api/auth-sign-in', { statusCode: 202, body: { status: 'sent' } }).as('signIn');
          visit(PAGES.signIn, theme);
          // The page's module is lazy-loaded; a click before it runs is lost.
          cy.window().should((win) => {
            expect(win.performance.getEntriesByType('resource').some((e) => /\/sign-in[-.][^/]*\.(js|ts)/.test(e.name)), 'sign-in module loaded').to.equal(true);
          });
          cy.get('[data-testid="sign-in-email-input"]').type('anna.lind.example.se');
          cy.get('[data-testid="sign-in-submit-button"]').click();
          cy.get('#signin-email').should('have.attr', 'aria-invalid', 'true');
          cy.get('#signin-email-error').should('be.visible').and('have.css', 'color', COLOURS[theme].error);
          cy.get('#signin-email').should('have.css', 'border-top-color', COLOURS[theme].error);
          cy.get('#signin-email-error').then(($el) => {
            const icon = $el[0].ownerDocument.defaultView.getComputedStyle($el[0], '::before');
            expect(icon.maskImage || icon.webkitMaskImage, 'icon before the words').to.match(/^url\(/);
          });
          cy.get('[data-testid="sign-in-email-input"]').clear().type('reader@example.org');
          cy.get('[data-testid="sign-in-submit-button"]').click();
          cy.wait('@signIn');
          cy.get('[data-rm-signin-notice]').should('be.visible').and('contain.text', 'Check your email')
            .and('have.attr', 'role', 'status').and('have.attr', 'data-rm-tone', 'info');
        });

        it('shows each members\' state notice, and the content to an active subscriber (AC1.9.3)', () => {
          const states = [
            [401, 'signed_out', 'info', 'status', 'Sign in'],
            [401, 'session_expired', 'info', 'status', 'Sign in'],
            [403, 'subscription_ended', 'info', 'status', 'Renew your subscription'],
            [503, 'members_unavailable', 'error', 'alert', null],
          ];
          states.forEach(([status, error, tone, role, action]) => {
            visitMembers(theme, status, { error });
            cy.get('[data-rm-members-notice]').should('be.visible')
              .and('have.attr', 'data-rm-tone', tone).and('have.attr', 'role', role);
            if (action) cy.get('[data-rm-members-notice] a').should('have.length', 1).and('have.text', action);
            else cy.get('[data-rm-members-notice] a').should('not.exist');
            cy.get('[data-rm-members-content]').should('not.be.visible');
          });
          visitMembers(theme, 200, FORECASTS_FILE);
          cy.get('[data-rm-members-loading]').should('not.be.visible');
          cy.get('[data-rm-members-content]').should('be.visible');
          cy.get('[data-rm-members-committee]').should('have.length', 1);
        });

        it('downloads the account data, and the delete confirmation still needs DELETE (AC1.9.3)', () => {
          stubAccount(true);
          cy.intercept('GET', '/api/account-export', { statusCode: 200, body: { format: 'riksdagsmonitor-personal-data' } }).as('export');
          visit(PAGES.account, theme);
          cy.get('[data-rm-billing-plan-details]').should('be.visible');
          cy.get('[data-testid="account-download-button"]').click();
          cy.wait('@export');
          cy.get('[data-rm-privacy-notice]').should('be.visible').and('contain.text', 'downloaded');
          cy.get('[data-testid="account-delete-button"]').click();
          cy.get('[data-rm-privacy-dialog]').should('be.visible');
          cy.get('[data-testid="account-confirm-button"]').should('be.disabled');
          cy.get('#privacy-confirm').type('DELET');
          cy.get('[data-testid="account-confirm-button"]').should('be.disabled');
          cy.get('#privacy-confirm').type('E');
          cy.get('[data-testid="account-confirm-button"]').should('not.be.disabled')
            .and('have.css', 'background-color', COLOURS[theme].error);
          cy.get('[data-testid="account-cancel-button"]').click();
          cy.get('[data-rm-privacy-dialog]').should('not.be.visible');
        });

        it('lets nothing scroll sideways, and gives every control a target of at least 44 px (NFR2)', () => {
          eachPage(theme, (doc, name) => {
            expect(doc.documentElement.scrollWidth, `${name} page width`).to.be.at.most(doc.documentElement.clientWidth);
            [...doc.querySelectorAll(TARGETS)].filter(isShown).forEach((el) => {
              const rect = el.getBoundingClientRect();
              expect(rect.height, `${name} ${el.tagName} "${el.textContent.trim().slice(0, 30)}" height`).to.be.at.least(44);
            });
          });
        });

        it('has no WCAG 2.1 AA issue for axe on every page, contrast, forms and landmarks included (NFR2)', () => {
          eachPage(theme, () => {
            cy.checkPageA11y();
          });
        });
      });
    });
  });
});
