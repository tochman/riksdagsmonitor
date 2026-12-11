/**
 * The Seasonal patterns dashboard as its refined board draws it (US-0106
 * U15, US14.1, AC14.1.1–AC14.1.3), against `vite preview` after a build:
 *
 *  - the main view: one column per quarter of the newest full year, each
 *    with the thin column for the average since 2002 and its words
 *    ("Average 2002–2025: 208", the label the framework renders), and the
 *    four quarters in the table;
 *  - a quarter's drill-down opened and closed by keyboard, listing the
 *    quarter in figures (votes and documents, each with its average);
 *  - no "More charts" section (the board's one cannot be built from the data);
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and the 4 columns kept at 360 px with no page scroll.
 *
 * The visitor is an active subscriber, so the gate hands the page to the
 * lazy loader (`cy.stubSubscriber`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/seasonal-patterns.html';
const MAIN = '[data-rm-dashboard="seasonal-patterns"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const QUARTERS = 4;
const QUARTER_LABELS = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];
const DRILL_NAMES = ['Votes', 'Documents'];

/** Wait until the framework section has loaded its data. */
function waitForMain() {
  cy.get(MAIN, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(MAIN, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitSeasonalPatterns(theme) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    cy.visitDashboard(PATH, 'seasonal-patterns-dashboard');
  }
  waitForMain();
}

describe('Seasonal patterns dashboard (US14.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('draws each quarter as a column with the average beside it, and the quarters in the table', () => {
    visitSeasonalPatterns();
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"]`).should('have.class', 'rm-value-bars--columns');
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', QUARTERS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', QUARTERS);
    cy.get(`${MAIN} [data-rm-part="table"] tbody th[scope="row"]`).then((cells) => {
      expect([...cells].map((c) => c.textContent.trim())).to.deep.equal(QUARTER_LABELS);
    });
    cy.get(`${MAIN} .rm-value-bar-compare`).should('have.length', QUARTERS);
    cy.get(`${MAIN} .rm-value-bar-compare-value`).first().invoke('text').should('match', /^Average 2002–\d{4}: \d/);
    // One period, the newest full year: the framework names it and draws no picker.
    cy.get(`${MAIN} select[data-testid="dashboard-period-select"]`).should('not.exist');
    cy.get(`${MAIN} [data-testid="dashboard-period-value"]`).invoke('text').should('match', /^\d{4}$/);
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('not.be.empty');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.assertNoConsoleErrors();
  });

  it('opens a quarter in figures by keyboard, and Escape returns focus to the column', () => {
    visitSeasonalPatterns();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(1).focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(1).should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-name`).then((names) => {
      expect([...names].map((n) => n.textContent.trim())).to.deep.equal(DRILL_NAMES);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /^[\d,]+ \(average [\d,]+\)$/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href')
      .and('match', /summaries\/seasonal-quarters\.csv$/);
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  it('has no "More charts" section, and downloads the prepared quarters file', () => {
    visitSeasonalPatterns();
    cy.get('[data-rm-dashboard-view], .rm-more-charts').should('not.exist');
    cy.get('main canvas[id], main .chart-card, main select').should('not.exist');
    cy.get(`${MAIN} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
      expect(href).to.equal('/cia-data/summaries/seasonal-quarters.csv');
      cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitSeasonalPatterns(theme);
      cy.get('html').should('have.attr', 'data-theme', theme);
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(1).scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('keeps the 4 columns side by side at 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitSeasonalPatterns();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', QUARTERS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).then((bars) => {
      const tops = [...bars].map((b) => Math.round(b.getBoundingClientRect().top));
      expect(new Set(tops).size, 'the 4 columns share one row').to.equal(1);
    });
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(1).scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
