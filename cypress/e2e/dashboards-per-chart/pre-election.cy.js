/**
 * The Pre-election dashboard as its refined board draws it (US-0106 U14,
 * US13.1, AC13.1.1–AC13.1.4), against `vite preview` after a build:
 *
 *  - the main view: one column per election autumn since 2002, each with the
 *    thin column for a usual autumn and its words ("Usual autumn: 93", the
 *    label the framework renders), and the election autumns in the table;
 *  - the Votes / Documents switch, the view's picker named "Measure";
 *  - an autumn's drill-down opened and closed by keyboard, listing that
 *    autumn in figures (votes, documents, attendance, how unusual);
 *  - the "More charts" view with its question title, chart and values table;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and the 6 columns kept at 360 px with no page scroll.
 *
 * The visitor is an active subscriber, so the gate hands the page to the
 * lazy loader (`cy.stubSubscriber`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/pre-election.html';
const MAIN = '[data-rm-dashboard="pre-election"]';
const MORE = '[data-rm-dashboard-view="pre-election-quarters"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const ELECTION_AUTUMNS = 6;
const DRILL_NAMES = ['Votes', 'Documents', 'Attendance', 'How unusual'];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitPreElection(theme) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    cy.visitDashboard(PATH, 'pre-election-framework');
  }
  waitForSection(MAIN);
}

describe('Pre-election dashboard (US13.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('draws each election autumn as a column with a usual autumn beside it, and the autumns in the table', () => {
    visitPreElection();
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"]`).should('have.class', 'rm-value-bars--columns');
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', ELECTION_AUTUMNS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', ELECTION_AUTUMNS);
    cy.get(`${MAIN} .rm-value-bar-compare`).should('have.length', ELECTION_AUTUMNS);
    cy.get(`${MAIN} .rm-value-bar-compare-value`).first().invoke('text').should('match', /^Usual autumn: \d/);
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('not.be.empty');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.assertNoConsoleErrors();
  });

  it('switches the columns between votes and documents with the "Measure" picker', () => {
    visitPreElection();
    cy.get(`${MAIN} [data-rm-part="period"] label`).should('have.text', 'Measure');
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).should('have.value', 'votes')
      .find('option').then((options) => {
        expect([...options].map((o) => o.textContent.trim())).to.deep.equal(['Votes', 'Documents']);
      });
    cy.get(`${MAIN} [data-testid="dashboard-finding"]`).invoke('text').should('contain', 'votes');
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).select('documents');
    cy.get(`${MAIN} [data-testid="dashboard-finding"]`).invoke('text').should('contain', 'documents');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', ELECTION_AUTUMNS);
    cy.location('search').should('contain', 'period=documents');
  });

  it('opens an autumn in figures by keyboard, and Escape returns focus to the column', () => {
    visitPreElection();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-name`).then((names) => {
      expect([...names].map((n) => n.textContent.trim())).to.deep.equal(DRILL_NAMES);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /\d+ \([+-]\d+% against usual\)/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href')
      .and('match', /summaries\/pre-election-autumns\.csv$/);
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  it('draws the "More charts" view "What happens in the last year before an election?" with its chart and values table', () => {
    visitPreElection();
    waitForSection(MORE);
    cy.get(`${MORE} > h2[data-rm-part="heading"]`).should('have.text', 'What happens in the last year before an election?');
    cy.get(`${MORE} [data-rm-part="chart"] canvas[role="img"]`).should('exist');
    cy.get(`${MORE} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
    cy.get(`${MORE} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
      expect(href).to.equal('/cia-data/summaries/pre-election-quarters.csv');
      cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitPreElection(theme);
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForSection(MORE);
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('keeps the 6 columns side by side at 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitPreElection();
    waitForSection(MORE);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', ELECTION_AUTUMNS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).then((bars) => {
      const tops = [...bars].map((b) => Math.round(b.getBoundingClientRect().top));
      expect(new Set(tops).size, 'the 6 columns share one row').to.equal(1);
    });
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
