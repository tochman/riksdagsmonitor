/**
 * The Election cycle dashboard as its refined board draws it (US-0106 U13,
 * US12.1, AC12.1.1–AC12.1.3), against `vite preview` after a build:
 *
 *  - the main view: the 4 years of the picked year's term as columns, each
 *    with the thin column for the same year of the last term and its words
 *    ("Last term (2019–2022): 461", the label the framework renders), and
 *    the term's years in the table;
 *  - a year's drill-down opened and closed by keyboard, listing the year in
 *    figures (votes, documents, motions, government bills, attendance);
 *  - the 2 "More charts" views, each with its question title, chart and
 *    values table;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and the 4 columns kept at 360 px with no page scroll.
 *
 * The visitor is an active subscriber, so the gate hands the page to the
 * lazy loader (`cy.stubSubscriber`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/election-cycle.html';
const MAIN = '[data-rm-dashboard="election-cycle"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const TERM_YEARS = 4;
const DRILL_NAMES = ['Votes', 'Documents', 'Motions', 'Government bills', 'Attendance'];
const MORE_VIEWS = [
  { id: 'election-cycle-parties', title: 'How does each party behave through the term?' },
  { id: 'election-cycle-terms', title: 'Is this term like the ones before?' },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitElectionCycle(theme) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    cy.visitDashboard(PATH, 'election-cycle-framework');
  }
  waitForSection(MAIN);
}

describe('Election cycle dashboard (US12.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('draws the term’s 4 years as columns with the last term beside each, and the years in the table', () => {
    visitElectionCycle();
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"]`).should('have.class', 'rm-value-bars--columns');
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', TERM_YEARS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', TERM_YEARS);
    cy.get(`${MAIN} .rm-value-bar-compare`).should('have.length.at.least', 1);
    cy.get(`${MAIN} .rm-value-bar-compare-value`).first().invoke('text')
      .should('match', /^Last term \(\d{4}–\d{4}\): \d/);
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('not.be.empty');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.assertNoConsoleErrors();
  });

  it('opens a year in figures by keyboard, and Escape returns focus to the column', () => {
    visitElectionCycle();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-name`).then((names) => {
      expect([...names].map((n) => n.textContent.trim())).to.deep.equal(DRILL_NAMES);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /\d/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href')
      .and('match', /view_election_cycle_comparative_analysis_sample\.csv$/);
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  MORE_VIEWS.forEach(({ id, title }) => {
    it(`draws the "More charts" view "${title}" with its chart and values table`, () => {
      visitElectionCycle();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"] canvas[role="img"]`).should('exist');
      cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
      cy.get(`${view} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
        expect(href).to.match(/^\/cia-data\/summaries\/election-cycle-[a-z-]+\.csv$/);
        cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
      });
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitElectionCycle(theme);
      cy.get('html').should('have.attr', 'data-theme', theme);
      MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('keeps the 4 columns side by side at 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitElectionCycle();
    MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', TERM_YEARS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).then((bars) => {
      const tops = [...bars].map((b) => Math.round(b.getBoundingClientRect().top));
      expect(new Set(tops).size, 'the 4 columns share one row').to.equal(1);
    });
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
