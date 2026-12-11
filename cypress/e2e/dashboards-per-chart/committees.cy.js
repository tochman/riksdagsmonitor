/**
 * The Committees dashboard as its refined board draws it (US-0106 U10,
 * US9.1, AC9.1.1–AC9.1.3), against `vite preview` after a build:
 *
 *  - the main view: the top 10 committees as value bars, each with the thin
 *    bar for four years earlier and its words ("2021: 617", the label the
 *    framework renders), and every committee in the table;
 *  - a committee's drill-down opened and closed by keyboard, listing its
 *    newest decided reports;
 *  - the 2 kept "More charts" views, each with its question title, chart
 *    and values table;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and no page scroll at 360 px.
 *
 * The visitor is an active subscriber, so the gate hands the page to the
 * lazy loader (`cy.stubSubscriber`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/committees.html';
const MAIN = '[data-rm-dashboard="committees"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const COMPARE_YEARS = 4;
const MORE_VIEWS = [
  { id: 'committees-yearly', title: 'How much does each committee deliver, year by year?' },
  { id: 'committees-quarters', title: 'When are committees busiest?' },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitCommittees(theme) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    cy.visitDashboard(PATH, 'committees-framework');
  }
  waitForSection(MAIN);
}

describe('Committees dashboard (US9.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('draws the top 10 committees with the comparison bar four years back, and every committee in the table', () => {
    visitCommittees();
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', 10);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 15);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).invoke('val').then((year) => {
      const compareYear = Number(year) - COMPARE_YEARS;
      cy.get(`${MAIN} .rm-value-bar-compare-value`).should('have.length.at.least', 1);
      cy.get(`${MAIN} .rm-value-bar-compare-value`).first().invoke('text')
        .should('match', new RegExp(`^${compareYear}: \\d`));
      cy.get(`${MAIN} .rm-value-bar-compare`).should('have.length.at.least', 1);
    });
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('not.be.empty');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.assertNoConsoleErrors();
  });

  it('opens a committee’s newest decided reports by keyboard, and Escape returns focus to the bar', () => {
    visitCommittees();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length.within', 1, 5);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li a`).first()
      .should('have.attr', 'href').and('match', /^https:\/\/data\.riksdagen\.se\/dokument\/[A-Za-z0-9]+\.html$/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /by (acclamation|vote)/);
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  MORE_VIEWS.forEach(({ id, title }) => {
    it(`draws the "More charts" view "${title}" with its chart and values table`, () => {
      visitCommittees();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"] canvas[role="img"]`).should('exist');
      cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
      cy.get(`${view} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
        expect(href).to.match(/^\/cia-data\/summaries\/committees-[a-z]+\.csv$/);
        cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
      });
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitCommittees(theme);
      cy.get('html').should('have.attr', 'data-theme', theme);
      MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitCommittees();
    MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
