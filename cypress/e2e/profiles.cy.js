/**
 * @file cypress/e2e/profiles.cy.js
 * @description The generated profile pages (US-0106 U2, US1.5
 * AC1.5.1–AC1.5.4, NFR7): one member page and one minister page.
 *
 *  - Free (signed out): the basics (name, role, facts, the free figure, the
 *    roles) and the locked panel with Subscribe and Sign in; no subscriber
 *    section is shown.
 *  - Subscribed (`/api/subscription-status` and `/api/members-file`
 *    stubbed): the locked panel is gone and, for the member, the Votes tab
 *    lists the stubbed votes, newest first, and the four key figures and the
 *    attendance bars, from the Politician files (US-0106 U12, US11.2), take
 *    the place of the free figure; for the minister, the four key figures
 *    and the ministry bars, from the Ministers files (US-0106 U11, US10.2).
 *    A member named in a Parties drill-down links to a profile page that
 *    exists (AC11.2.5).
 *  - axe finds no WCAG 2.1 AA issue in the light and dark themes; Arabic
 *    lays the page out right to left; at 360 px nothing scrolls sideways.
 *
 * Runs against `vite preview` after `npm run build`. `/api/*` and the person
 * figure files are stubbed, so no service is needed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const LANG_KEY = 'riksdagsmonitor-lang';
const LOAD_TIMEOUT = 60000;

const MEMBER_ID = '0440673458216';
const MINISTER_ID = '0781623040415';
const PAGES = {
  member: `/profiles/members/${MEMBER_ID}.html`,
  minister: `/profiles/ministers/${MINISTER_ID}.html`,
};

const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T12:00:00.000Z', cancelAtPeriodEnd: false, message: null };
const SIGNED_OUT = { available: true, signedIn: false, active: false };

/** A made-up voting record for the stubbed members' file. */
const VOTES = {
  tookSeatOn: '',
  votes: [
    { date: '2026-03-04', matter: 'FiU18', point: '2', subject: 'Older test vote', vote: 'no' },
    { date: '2026-06-10', matter: 'SkU5', point: '1', subject: 'Newest test vote', vote: 'yes' },
  ],
};

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Stub the account calls, the old per-person figure files (never asked for since U12) and the voting record. */
function stubAccount(subscribed) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: subscribed } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: subscribed ? ACTIVE : SIGNED_OUT }).as('status');
  cy.intercept({ method: 'GET', pathname: /^\/cia-data\/summaries\/people\// }, { statusCode: 404, body: '' }).as('personFile');
  cy.intercept({ method: 'GET', pathname: '/api/members-file' }, (req) => {
    if (subscribed) req.reply({ statusCode: 200, body: VOTES });
    else req.reply({ statusCode: 401, body: { error: 'signed_out' } });
  }).as('votes');
}

/** Visit `path` in `theme` (and `lang`) with clean storage. Stubs must be set before. */
function visit(path, { theme = 'light', lang = null } = {}) {
  emulateScheme(theme);
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      win.localStorage.setItem(THEME_KEY, theme);
      if (lang) win.localStorage.setItem(LANG_KEY, lang);
    },
  });
  cy.get('html').should('have.attr', 'data-theme', theme);
  cy.get('#profile-basics', { timeout: LOAD_TIMEOUT }).should('exist');
}

/** The gate has settled in `state`. */
function gateSettled(state) {
  cy.get('[data-rm-gate]', { timeout: LOAD_TIMEOUT }).should('have.attr', 'data-rm-gate-state', state);
}

const isShown = (el) => el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden';

describe('Profile pages, free (AC1.5.1, AC1.5.2)', () => {
  it('a member page shows the basics and the locked panel, and no subscriber section', () => {
    stubAccount(false);
    visit(PAGES.member);
    gateSettled('for-subscribers');
    cy.get('#profile-basics').should('have.attr', 'data-rm-profile-kind', 'member').and('have.attr', 'data-rm-person-id', MEMBER_ID);
    cy.get('h1#profile-name').should('have.text', 'Ulrika Liljeberg');
    cy.get('.rm-profile-role').should('have.text', 'Member of the Riksdag');
    cy.get('.rm-profile-facts').should('contain.text', 'Centre Party').and('contain.text', 'Days in the Riksdag');
    cy.get('[data-testid="profile-free-value"]').should('be.visible').and('have.text', '85 %');
    cy.get('[data-rm-profile-free] time[data-rm-date]').should('have.text', 'August 29, 2026');
    cy.get('[data-testid="profile-roles"] li').should('have.length.greaterThan', 0);
    cy.get('[data-rm-gate-locked]').should('be.visible');
    cy.get('[data-testid="profile-locked-list"] li').should('have.length', 4);
    cy.get('[data-testid="profile-subscribe-link"]').should('have.attr', 'href', '/subscribe/');
    cy.get('[data-testid="profile-sign-in-link"]').should('have.attr', 'href').and('include', '/sign-in/');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('#profile-view').children().should('have.length', 0);
    cy.get('[data-rm-profile-activity]').should('not.be.visible');
    cy.get('@votes.all').should('have.length', 0);
  });

  it('a minister page shows the offices with dates and the locked panel', () => {
    stubAccount(false);
    visit(PAGES.minister);
    gateSettled('for-subscribers');
    cy.get('#profile-basics').should('have.attr', 'data-rm-profile-kind', 'minister');
    cy.get('h1#profile-name').should('have.text', 'Camilla Waltersson Grönvall');
    cy.get('.rm-profile-facts').should('contain.text', 'Minister since').and('contain.text', 'Days in office');
    // US-0106 U11: the one free figure, the bills she has put to the Riksdag as a minister.
    cy.get('[data-testid="profile-free-value"]').should('be.visible').and('have.text', '17');
    cy.get('[data-rm-profile-free] h2').should('have.text', 'Free: bills as a minister');
    cy.get('.rm-profile-free-reason').should('not.exist');
    cy.get('[data-testid="profile-roles"] li').should('have.length.greaterThan', 0);
    cy.get('[data-testid="profile-roles"] time[data-rm-date]').should('exist');
    cy.get('[data-rm-gate-locked]').should('be.visible');
    cy.get('[data-testid="profile-locked-list"] li').should('have.length', 3).last().should('have.text', 'Every post they have held');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-rm-profile-bars]').should('not.be.visible');
  });
});

describe('Profile pages, subscribed (AC1.5.3, NFR7)', () => {
  it('a member page drops the locked panel and lists the stubbed votes in the Votes tab', () => {
    stubAccount(true);
    visit(PAGES.member);
    gateSettled('subscribed');
    cy.get('[data-rm-gate-locked]').should('not.be.visible');
    cy.wait('@votes').its('request.url').should('include', encodeURIComponent(`voting-history/${MEMBER_ID}.json`));
    cy.get('[data-rm-profile-activity]').should('be.visible');
    cy.get('[data-testid="profile-tab-votes"]').should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-testid="profile-vote"]', { timeout: LOAD_TIMEOUT }).should('have.length', 2);
    cy.get('[data-testid="profile-vote"]').first().should('contain.text', 'Newest test vote').and('contain.text', 'voted yes');
  });

  it('a member page shows the four key figures and the attendance bars in place of the free figure, from the Politician files (US-0106 U12, US11.2)', () => {
    stubAccount(true);
    visit(PAGES.member);
    gateSettled('subscribed');
    cy.get('#profile-view [data-rm-part="figures"] .rm-dashboard-figure', { timeout: LOAD_TIMEOUT }).should('have.length', 4);
    cy.get('[data-testid="profile-figure-present"] .rm-dashboard-figure-value').should('have.text', '85%');
    cy.get('[data-testid="profile-figure-rebel"] .rm-dashboard-figure-value').should('have.text', '0.2%');
    cy.get('[data-testid="profile-figure-votes"] .rm-dashboard-figure-value').should('have.text', '971');
    cy.get('[data-testid="profile-figure-documents"] .rm-dashboard-figure-value').should('have.text', '30');
    cy.get('#profile-view [data-rm-part="summary"]').invoke('text')
      .should('contain', 'Ulrika Liljeberg sits for the Centre Party')
      .and('contain', 'more than the party and as often as the chamber');
    cy.get('[data-rm-profile-bars]').should('be.visible');
    cy.get('[data-rm-profile-bars] h2').should('have.text', 'Attendance: Ulrika Liljeberg, the party and the chamber');
    cy.get('[data-rm-profile-bars] .rm-value-bar-item').should('have.length', 3).eq(1).should('contain.text', 'Centre Party').and('contain.text', '84%');
    cy.get('[data-rm-profile-free]').should('not.be.visible');
    cy.get('@personFile.all').should('have.length', 0);
  });

  it('a member named in a Parties drill-down links to a profile page that exists (AC11.2.5)', () => {
    cy.stubSubscriber();
    cy.visit('/dashboards/parties.html');
    cy.get('[data-rm-dashboard="parties"]', { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    // The Sweden Democrats' top three are all serving members, so each has a profile.
    cy.contains('[data-rm-dashboard="parties"] [data-testid="dashboard-bar"]', '(SD)').click();
    cy.get('[data-rm-dashboard="parties"] [data-rm-part="drill"]', { timeout: LOAD_TIMEOUT }).should('have.attr', 'aria-busy', 'false');
    cy.get('[data-rm-dashboard="parties"] [data-testid="dashboard-drill-items"] li a').should('have.length.at.least', 1).first().invoke('attr', 'href').then((href) => {
      expect(href).to.match(/^\.\.\/profiles\/members\/0\d+\.html$/);
      cy.request({ url: new URL(href, `${Cypress.config('baseUrl')}/dashboards/parties.html`).pathname, method: 'HEAD' }).its('status').should('eq', 200);
    });
  });

  it('a minister page shows the four key figures and the ministry bars in place of the free figure, and asks for no voting record (US10.2)', () => {
    stubAccount(true);
    visit(PAGES.minister);
    gateSettled('subscribed');
    cy.get('[data-rm-gate-locked]').should('not.be.visible');
    cy.get('#profile-view [data-rm-part="figures"] .rm-dashboard-figure', { timeout: LOAD_TIMEOUT }).should('have.length', 4);
    cy.get('[data-testid="profile-figure-bills"] .rm-dashboard-figure-value').should('have.text', '17');
    cy.get('#profile-view [data-rm-part="summary"]').invoke('text').should('contain', 'Camilla Waltersson Grönvall has been Minister for Social Services');
    cy.get('[data-rm-profile-bars]').should('be.visible');
    cy.get('[data-rm-profile-bars] h2').should('have.text', 'The ministry sent the third most bills in 2025');
    cy.get('[data-rm-profile-bars] .rm-value-bar-item').should('have.length', 5)
      .eq(2).should('contain.text', 'Health and Social Affairs (this ministry)');
    cy.get('[data-rm-profile-free]').should('not.be.visible');
    cy.get('[data-rm-profile-activity]').should('not.be.visible');
    cy.get('@votes.all').should('have.length', 0);
    cy.get('@personFile.all').should('have.length', 0);
  });
});

describe('Profile pages, accessibility and layout (AC1.5.4)', () => {
  ['light', 'dark'].forEach((theme) => {
    Object.entries(PAGES).forEach(([kind, path]) => {
      it(`the ${kind} page has no WCAG 2.1 AA issue in the ${theme} theme, free and subscribed`, () => {
        stubAccount(false);
        visit(path, { theme });
        gateSettled('for-subscribers');
        cy.checkPageA11y();
        stubAccount(true);
        visit(path, { theme });
        gateSettled('subscribed');
        if (kind === 'member') cy.get('[data-testid="profile-vote"]', { timeout: LOAD_TIMEOUT }).should('have.length', 2);
        else cy.get('[data-rm-profile-bars] .rm-value-bar-item', { timeout: LOAD_TIMEOUT }).should('have.length', 5);
        cy.checkPageA11y();
      });
    });
  });

  it('in Arabic the member page reads right to left, in Arabic', () => {
    stubAccount(false);
    visit(PAGES.member, { lang: 'ar' });
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    gateSettled('for-subscribers');
    cy.get('.rm-profile-role').should('have.text', 'عضو في الريكسداغ');
    cy.get('[data-rm-gate-locked] h2').should('have.text', 'الأرقام وسجل التصويت للمشتركين');
    cy.get('.rm-profile-head').then(($head) => {
      const head = $head[0];
      const initials = head.querySelector('.rm-profile-initials').getBoundingClientRect();
      const name = head.querySelector('.rm-profile-id').getBoundingClientRect();
      expect(initials.left, 'initials sit to the right of the name').to.be.greaterThan(name.left);
    });
    cy.checkPageA11y();
  });

  Object.entries(PAGES).forEach(([kind, path]) => {
    it(`the ${kind} page does not scroll sideways at 360 px, free and subscribed`, () => {
      cy.viewport(360, 800);
      [false, true].forEach((subscribed) => {
        stubAccount(subscribed);
        visit(path);
        gateSettled(subscribed ? 'subscribed' : 'for-subscribers');
        if (subscribed && kind === 'member') cy.get('[data-testid="profile-vote"]', { timeout: LOAD_TIMEOUT }).should('have.length', 2);
        if (subscribed && kind === 'minister') cy.get('[data-rm-profile-bars] .rm-value-bar-item', { timeout: LOAD_TIMEOUT }).should('have.length', 5);
        cy.document().then((doc) => {
          expect(doc.documentElement.scrollWidth, `${kind} page width`).to.be.at.most(doc.documentElement.clientWidth);
          [...doc.querySelectorAll('#profile-basics *')].filter(isShown).forEach((el) => {
            expect(el.getBoundingClientRect().right, `${el.className || el.tagName} stays inside`).to.be.at.most(doc.documentElement.clientWidth + 1);
          });
        });
      });
    });
  });
});
