/**
 * The Anomaly detection dashboard as its refined board draws it (US-0106
 * U16, US15.1, AC15.1.1–AC15.1.4), against `vite preview` after a build:
 *
 *  - the main view: one column per unusual quarter since 2020, oldest first,
 *    at its largest distance from normal, and the quarters in the table;
 *  - the period picker switching between "Since 2020" (8 quarters) and
 *    "Since 2002" (14 quarters);
 *  - the newest quarter's drill-down opened and closed by keyboard, listing
 *    what drove it (votes against usual, documents and attendance, each with
 *    its distance);
 *  - the "More charts" view "Which quarters were unusual since 2002?" with
 *    its timeline and the table of the three signed distances;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and the 8 columns kept at 360 px with no page scroll.
 *
 * The visitor is an active subscriber, so the gate hands the page to the
 * lazy loader (`cy.stubSubscriber`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/anomaly-detection.html';
const MAIN = '[data-rm-dashboard="anomaly-detection"]';
const MORE = '[data-rm-dashboard-view="anomaly-detection-timeline"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const RECENT_QUARTERS = 8;
const ALL_QUARTERS = 14;
const DRILL_NAMES = ['Votes', 'Documents', 'Attendance'];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitAnomalyDetection(theme) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    cy.visitDashboard(PATH, 'anomaly-detection-framework');
  }
  waitForSection(MAIN);
}

describe('Anomaly detection dashboard (US15.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('draws each unusual quarter since 2020 as a column at its largest distance, and the quarters in the table', () => {
    visitAnomalyDetection();
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"]`).should('have.class', 'rm-value-bars--columns');
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', RECENT_QUARTERS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', RECENT_QUARTERS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody th[scope="row"]`).first().invoke('text').should('match', /^2020 /);
    cy.get(`${MAIN} .rm-value-bar-value`).first().invoke('text').should('match', /^\d+(\.\d)?$/);
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('contain', 'Eight quarters since 2020 stood out.');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.assertNoConsoleErrors();
  });

  it('switches between "Since 2020" and "Since 2002" with the period picker', () => {
    visitAnomalyDetection();
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).should('have.value', 'since-2020')
      .find('option').then((options) => {
        expect([...options].map((o) => o.textContent.trim())).to.deep.equal(['Since 2020', 'Since 2002']);
      });
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).select('since-2002');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', ALL_QUARTERS);
    cy.get(`${MAIN} [data-testid="dashboard-finding"]`).invoke('text').should('contain', 'since 2002');
    cy.location('search').should('contain', 'period=since-2002');
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).select('since-2020');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', RECENT_QUARTERS);
  });

  it('opens what drove the newest quarter by keyboard, and Escape returns focus to the column', () => {
    visitAnomalyDetection();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"] .rm-drill-more`).invoke('text').should('match', /^Driven by votes\./);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-name`).then((names) => {
      expect([...names].map((n) => n.textContent.trim())).to.deep.equal(DRILL_NAMES);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /^[\d,]+ against a usual [\d,]+ \(-?\d+\.\d\)$/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href')
      .and('match', /summaries\/anomaly-timeline\.csv$/);
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  it('draws the "More charts" view "Which quarters were unusual since 2002?" with its timeline and distances table', () => {
    visitAnomalyDetection();
    waitForSection(MORE);
    cy.get(`${MORE} > h2[data-rm-part="heading"]`).should('have.text', 'Which quarters were unusual since 2002?');
    cy.get(`${MORE} [data-rm-part="chart"] canvas[role="img"]`).should('exist');
    cy.get(`${MORE} [data-rm-part="table"] thead th`).then((cells) => {
      expect([...cells].map((c) => c.textContent.trim())).to.deep.equal(['Quarter', 'Votes', 'Documents', 'Attendance']);
    });
    cy.get(`${MORE} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 80);
    cy.get(`${MORE} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
      expect(href).to.equal('/cia-data/summaries/anomaly-timeline.csv');
      cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitAnomalyDetection(theme);
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForSection(MORE);
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('keeps the 8 columns side by side at 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitAnomalyDetection();
    waitForSection(MORE);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', RECENT_QUARTERS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).then((bars) => {
      const tops = [...bars].map((b) => Math.round(b.getBoundingClientRect().top));
      expect(new Set(tops).size, 'the 8 columns share one row').to.equal(1);
    });
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).last().scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
