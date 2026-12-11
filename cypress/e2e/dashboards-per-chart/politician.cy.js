/**
 * The Politician dashboard as its board draws it (US-0106 U12, US11.1,
 * AC11.1.1–AC11.1.5), against `vite preview` after a build:
 *
 *  - a free visitor sees the locked view only: the description and what
 *    subscribers get, and none of the subscriber parts;
 *  - a subscriber sees the summary, the four key figures, the ten member
 *    bars and the measure switch, with no comparison bar; picking Absence
 *    changes the bars;
 *  - a member's bar, opened by keyboard, shows the member's last year in
 *    figures and a link to a profile page that exists;
 *  - the 3 "More charts" sections: the two band charts with their values
 *    tables, and the lookup, which finds a member and links to the profile;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and no page scroll at 360 px.
 *
 * It replaces `cypress/e2e/politician-dashboard.cy.js`, which tested the old
 * module's demo charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/politician-dashboard.html';
const MAIN = '[data-rm-dashboard="politician"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const MEMBER_BARS = 10;
const CSV = '/cia-data/summaries/politician-members.csv';
const CHARTS = [
  { id: 'politician-documents', title: 'How many documents do most members write?', rows: 6 },
  { id: 'politician-experience', title: 'How experienced is the chamber?', rows: 5 },
];
const LOOKUP = '[data-rm-dashboard-view="politician-lookup"]';

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitPolitician({ theme } = {}) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    // visitDashboard also tracks network activity, which assertNoConsoleErrors waits on.
    cy.visitDashboard(PATH, 'politician-framework');
  }
  waitForSection(MAIN);
}

/** Wait until every "More charts" section has loaded. */
function waitForMoreCharts() {
  CHARTS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
  waitForSection(LOOKUP);
}

/** Open the drill-down of bar `index` and wait for its figures. */
function openBar(index) {
  cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(index).scrollIntoView().click();
  cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
}

/** Check that a link from the page goes to a page that exists. */
function linksToPageThatExists(href) {
  cy.request({ url: new URL(href, `${Cypress.config('baseUrl')}${PATH}`).pathname, method: 'HEAD' }).its('status').should('eq', 200);
}

describe('Politician dashboard (US11.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('shows a free visitor the locked view only, with what subscribers get on Politician (AC11.1.4)', () => {
    cy.visit(PATH);
    cy.get('[data-rm-gate-offer]', { timeout: LOAD_TIMEOUT }).should('be.visible');
    cy.get('main h1.rm-dashboard-name').should('have.text', 'Politician');
    cy.get('[data-rm-dashboard-summary]').should('have.text', 'What each member of the Riksdag does: documents, votes and attendance.');
    cy.get('[data-rm-gate-offer] ul[data-rm-gate-parts] > li').should('have.length', 4);
    cy.get('[data-rm-gate-offer] [data-rm-gate-part="drill"] span')
      .should('have.text', 'Each member’s last year in figures, linked to their profile.');
    cy.get('.wip-banner').should('not.exist');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-testid="dashboard-bar"]').should('not.exist');
    cy.get('[data-rm-part="summary"], [data-rm-part="key-figures"], [data-rm-part="drill"]').should('not.exist');
  });

  it('shows a subscriber the summary, four key figures, ten member bars and the measure switch; Absence changes the bars (AC11.1.1, AC11.1.2)', () => {
    visitPolitician();
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text')
      .should('contain', 'In the last year, 68 of 349 members wrote half of them, and the typical member wrote 22.');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', MEMBER_BARS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'Sten Bergheden (M)').and('contain', '205');
    cy.get(`${MAIN} .rm-value-bar-compare`).should('not.exist');
    cy.get(`${MAIN} [data-testid="dashboard-period-select"] option`).should('have.length', 3);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).should('have.value', 'documents');
    cy.get(`${MAIN} a[data-testid="dashboard-download"]`).should('have.attr', 'href', CSV);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).select('absence');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'Jimmie Åkesson (SD)').and('contain', '79.6');
    cy.get(`${MAIN} [data-testid="dashboard-finding"]`).should('contain.text', 'Jimmie Åkesson missed the most votes in the last year');
    cy.assertNoConsoleErrors();
  });

  it('opens a member’s last year in figures by keyboard, with a link to a profile page that exists (AC11.1.3)', () => {
    visitPolitician();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().focus().type('{enter}');
    cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"] h3`).invoke('text').should('contain', 'the last year in figures');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length', 5);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).eq(1).invoke('text').should('contain', 'Documents in all').and('contain', '1,881');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li a`).should('have.length', 1).invoke('attr', 'href').then((href) => {
      expect(href).to.match(/^profiles\/members\/0\d+\.html$/);
      linksToPageThatExists(href);
    });
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  CHARTS.forEach(({ id, title, rows }) => {
    it(`draws the "More charts" section "${title}" with its values table (AC11.1.5)`, () => {
      visitPolitician();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"]`).should('exist');
      cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length', rows);
      cy.get(`${view} a[data-testid="dashboard-download"]`).should('have.attr', 'href', CSV);
    });
  });

  it('looks up a member by name and links to their profile; an unknown name is told to pick from the list (AC11.1.5)', () => {
    visitPolitician();
    waitForSection(LOOKUP);
    cy.get(`${LOOKUP} > h2[data-rm-part="heading"]`).should('have.text', 'Look up a member');
    cy.get('#rm-politician-lookup-names option').should('have.length', 349);
    cy.get('[data-testid="politician-lookup-input"]').type('Sten Bergheden (M)');
    cy.get('[data-testid="politician-lookup-submit"]').click();
    cy.get('[data-testid="politician-lookup-result"]').should('contain.text', 'wrote 205 documents last year');
    cy.get('[data-testid="politician-lookup-profile-link"]').should('have.text', 'Sten Bergheden').invoke('attr', 'href').then((href) => {
      expect(href).to.match(/^profiles\/members\/0\d+\.html$/);
      linksToPageThatExists(href);
    });
    cy.get('[data-testid="politician-lookup-input"]').clear().type('Nobody Of That Name{enter}');
    cy.get('[data-testid="politician-lookup-result"]').should('have.text', 'No serving member by that name. Pick a name from the list.');
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitPolitician({ theme });
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForMoreCharts();
      openBar(0);
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitPolitician();
    waitForMoreCharts();
    openBar(0);
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
