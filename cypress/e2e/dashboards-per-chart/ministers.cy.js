/**
 * The Ministers dashboard as its board draws it (US-0106 U11, US10.1,
 * AC10.1.1–AC10.1.5), against `vite preview` after a build:
 *
 *  - a free visitor sees the locked view only: the description and what
 *    subscribers get, and none of the subscriber parts;
 *  - a subscriber sees the summary, the four key figures, the 11 ministry
 *    bars of 2025 and the year picker, with no comparison bar; picking 2024
 *    changes the bars;
 *  - a ministry's bar, opened by keyboard, lists its ministers, each linked
 *    to a profile page that exists;
 *  - the 2 "More charts" views, each with its question title and chart;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, the Arabic page right to left, and no page scroll at 360 px.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/ministers.html';
const MAIN = '[data-rm-dashboard="ministers"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const MINISTRY_COUNT = 11;
/** Health and Social Affairs, third in 2025 with 27 bills and 4 current ministers. */
const HEALTH_BAR = 2;
const MORE_VIEWS = [
  { id: 'ministers-history', title: 'How many bills has each ministry sent since 2015?', csv: 'ministers-history', table: false },
  { id: 'ministers-top', title: 'Which ministers have put the most bills to the Riksdag?', csv: 'ministers-people', table: true },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` or at `query` when given, and wait for the main view. */
function visitMinisters({ theme, query = '' } = {}) {
  if (theme || query) {
    cy.stubSubscriber();
    cy.visit(`${PATH}${query}`, theme ? { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) } : undefined);
  } else {
    // visitDashboard also tracks network activity, which assertNoConsoleErrors waits on.
    cy.visitDashboard(PATH, 'ministers-framework');
  }
  waitForSection(MAIN);
}

/** Wait until every "More charts" view has loaded. */
function waitForMoreCharts() {
  MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
}

/** Open the drill-down of bar `index` and wait for its ministers or its empty state. */
function openBar(index) {
  cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(index).scrollIntoView().click();
  cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
}

describe('Ministers dashboard (US10.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('shows a free visitor the locked view only, with what subscribers get on Ministers (AC10.1.3)', () => {
    cy.visit(PATH);
    cy.get('[data-rm-gate-offer]', { timeout: LOAD_TIMEOUT }).should('be.visible');
    cy.get('[data-rm-dashboard-summary]').should('have.text', 'What each ministry has sent to the Riksdag, and who leads it.');
    cy.get('[data-rm-gate-offer] ul[data-rm-gate-parts] > li').should('have.length', 4);
    cy.get('[data-rm-gate-offer] [data-rm-gate-part="drill"] span')
      .should('have.text', 'The ministers of each ministry and their bills, each linked to their profile.');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-testid="dashboard-bar"]').should('not.exist');
    cy.get('[data-rm-part="summary"], [data-rm-part="key-figures"], [data-rm-part="drill"]').should('not.exist');
  });

  it('shows a subscriber the summary, four key figures, 11 ministry bars and the year picker; 2024 changes the bars (AC10.1.1)', () => {
    visitMinisters();
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text')
      .should('contain', 'The Ministry of Finance sent the most bills to the Riksdag in 2025, 65 of 216, ahead of Justice with 45.');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', MINISTRY_COUNT);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'Finance').and('contain', '65');
    cy.get(`${MAIN} .rm-value-bar-compare`).should('not.exist');
    cy.get(`${MAIN} [data-testid="dashboard-period-select"] option`).should('have.length', 2);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).should('have.value', '2025');
    cy.get(`${MAIN} a[data-testid="dashboard-download"]`).should('have.attr', 'href', '/cia-data/summaries/ministers-bills.csv');
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).select('2024');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'Finance').and('contain', '54');
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('contain', 'in 2024, 54 of 183');
    cy.assertNoConsoleErrors();
  });

  it('opens a ministry’s ministers by keyboard, each linked to a profile page that exists (AC10.1.5)', () => {
    visitMinisters();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(HEALTH_BAR).invoke('text').should('contain', 'Health and Social Affairs');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(HEALTH_BAR).focus().type('{enter}');
    cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"] h3`).invoke('text').should('contain', 'ministers and their bills');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).first().invoke('text').should('contain', 'Jakob Forssmed');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li a`).should('have.length', 4).each(($a) => {
      const href = $a.attr('href');
      expect(href).to.match(/^\.\.\/profiles\/ministers\/0\d+\.html$/);
      cy.request({ url: new URL(href, `${Cypress.config('baseUrl')}${PATH}`).pathname, method: 'HEAD' }).its('status').should('eq', 200);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href', '/cia-data/summaries/ministers-people.csv');
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  MORE_VIEWS.forEach(({ id, title, csv, table }) => {
    it(`draws the "More charts" view "${title}" (AC10.1.4)`, () => {
      visitMinisters();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"]`).should('exist');
      if (table) cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 10);
      cy.get(`${view} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
        expect(href).to.equal(`/cia-data/summaries/${csv}.csv`);
        cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
      });
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitMinisters({ theme });
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForMoreCharts();
      openBar(HEALTH_BAR);
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('draws the Arabic page right to left with no WCAG 2.1 AA violations', () => {
    visitMinisters({ query: '?lang=ar' });
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    cy.get('main h1.rm-dashboard-name').invoke('text').should('not.equal', 'Ministers');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', MINISTRY_COUNT);
    waitForMoreCharts();
    cy.checkPageA11y();
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitMinisters();
    waitForMoreCharts();
    openBar(HEALTH_BAR);
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
