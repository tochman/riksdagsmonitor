/**
 * Cypress E2E Tests - Dashboards
 *
 * @author Hack23 AB
 * @license Apache-2.0
 *
 * NOTE: PR #2349 split each dashboard onto its own /dashboards/<slug>.html
 * page. The container/widget IDs are unchanged so JS lazy loaders bind
 * identically; only the host URL differs from the legacy single-page layout.
 */

describe('Dashboard Functionality', () => {
  // These dashboards are for subscribers (U5, ADR-002): the visitor is an
  // active subscriber so the gate hands their charts to the loader.
  beforeEach(() => {
    cy.stubSubscriber();
  });

  // Framework views (US-0106): the main view draws its bars as buttons, the
  // "More charts" views draw a labelled canvas.
  const partyChartSelectors = '[data-rm-dashboard="parties"] [data-testid="dashboard-bar"], [data-rm-dashboard-view^="parties-"] canvas';
  const PARTIES_MAIN = '[data-rm-dashboard="parties"]';

  describe('Party Dashboard', () => {
    beforeEach(() => {
      // The framework views read the prepared files under /cia-data/summaries/,
      // which cy.stubCIAData() does not provide, so the real build data is used.
      cy.clearOfflineCache();
      cy.visit('/dashboards/parties.html');
    });

    it('should display party dashboard', () => {
      cy.get('#party-dashboard').should('be.visible');
    });

    // US-0106 U8: the four old Parties charts are gone; the page is on the
    // framework, tested in dashboards-per-chart/parties.cy.js.
    it('should have the framework section and its three "More charts" views', () => {
      cy.get('[data-rm-dashboard="parties"]').should('exist');
      ['parties-history', 'parties-presence', 'parties-gaining'].forEach((view) => {
        cy.get(`[data-rm-dashboard-view="${view}"]`).should('exist');
      });
    });

    it('should not have the old Parties charts', () => {
      cy.get('#partyEffectivenessChart, #partyComparisonChart, #coalitionAlignmentChart, #partyMomentumChart')
        .should('not.exist');
    });

    it('should render the main chart after data loads', () => {
      // Scroll the framework section into view so the lazy loader fires.
      cy.get('#parties-framework').scrollIntoView();
      cy.get(PARTIES_MAIN, { timeout: 20000 }).should('not.have.attr', 'aria-busy');
      cy.get(`${PARTIES_MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`)
        .should('have.length.at.least', 1);
    });
  });
  
  describe('Anomaly Detection Dashboard', () => {
    beforeEach(() => {
      cy.stubCIAData();
      cy.visit('/dashboards/anomaly-detection.html');
    });

    it('should display anomaly dashboard', () => {
      cy.get('#anomaly-detection-dashboard').should('exist');
    });

    // US-0106 U16: the alert banner, the filters, the heat map and the old
    // charts are gone; the page is on the framework, tested in
    // dashboards-per-chart/anomaly-detection.cy.js.
    it('should have the framework section and its "More charts" view, and no filters or heat map', () => {
      cy.get('[data-rm-dashboard="anomaly-detection"]').should('exist');
      cy.get('[data-rm-dashboard-view="anomaly-detection-timeline"]').should('exist');
      cy.get('#anomaly-severity-filter, #anomaly-type-filter, #severity-heatmap').should('not.exist');
    });
  });
  
  describe('Seasonal Patterns Dashboard', () => {
    beforeEach(() => {
      cy.stubCIAData();
      cy.visit('/dashboards/seasonal-patterns.html');
    });

    it('should display seasonal patterns dashboard', () => {
      cy.get('#seasonal-patterns-dashboard').should('exist');
    });
    
    // US-0106 U15: the filters and the old charts are gone; the page is on the
    // framework, tested in dashboards-per-chart/seasonal-patterns.cy.js.
    it('should have the framework section and no "More charts" or filters', () => {
      cy.get('[data-rm-dashboard="seasonal-patterns"]').should('exist');
      cy.get('[data-rm-dashboard-view]').should('not.exist');
      cy.get('#seasonal-year-filter, #seasonal-quarter-filter').should('not.exist');
    });
  });
  
  describe('Pre-Election Dashboard', () => {
    beforeEach(() => {
      cy.stubCIAData();
      cy.visit('/dashboards/pre-election.html');
    });

    it('should display pre-election dashboard', () => {
      cy.get('#pre-election-dashboard').should('exist');
    });
    
    // US-0106 U14: the hard-coded status cards are gone; the page is on the
    // framework, tested in dashboards-per-chart/pre-election.cy.js.
    it('should have the framework section and its "More charts" view', () => {
      cy.get('[data-rm-dashboard="pre-election"]').should('exist');
      cy.get('[data-rm-dashboard-view="pre-election-quarters"]').should('exist');
      cy.get('.status-card').should('not.exist');
    });
  });
  
  describe('Dashboard Accessibility', () => {
    // Use the parties dashboard as a representative page; chart and SR
    // markup is identical across all 9 specialised dashboard pages.
    beforeEach(() => {
      cy.clearOfflineCache();
      cy.visit('/dashboards/parties.html');
      cy.get('#parties-framework').scrollIntoView();
      cy.get(PARTIES_MAIN, { timeout: 20000 }).should('not.have.attr', 'aria-busy');
    });

    // US-0106: the framework's bars are buttons that state whether they are
    // pressed, and every chart has a values table for screen readers.
    it('should have ARIA states on the chart bars', () => {
      cy.get(`${PARTIES_MAIN} [data-testid="dashboard-bar"]`).first().should('have.attr', 'aria-pressed');
    });

    it('should have a values table for screen readers', () => {
      cy.get(`${PARTIES_MAIN} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
    });
    
    it('should be keyboard navigable', () => {
      cy.get('button, a, select').first().focus().should('have.focus');
    });
  });
  
  describe('Dashboard Performance', () => {
    it('should load dashboards within reasonable time', () => {
      cy.stubCIAData();
      cy.visit('/dashboards/parties.html');
      cy.get('#party-dashboard', { timeout: 5000 }).should('be.visible');
    });
    
    it('should handle data loading failures without crashing', () => {
      cy.clearLocalStorage();
      // sw.js would otherwise answer from CSVs cached by the earlier tests.
      cy.clearOfflineCache();
      cy.intercept('GET', '**/cia-data/**/*.csv', {
        statusCode: 404,
        body: 'Not Found'
      });
      cy.intercept('GET', '**/raw.githubusercontent.com/**', {
        statusCode: 404,
        body: 'Not Found'
      });
      cy.visit('/dashboards/parties.html');
      cy.get('#party-dashboard').should('exist');
      // The framework section shows its own error with a retry button (U5).
      cy.get('[data-rm-dashboard="parties"] [data-testid="dashboard-retry"]', { timeout: 20000 }).should('be.visible');

      cy.get('body').then(($body) => {
        const hasErrorState = $body.find('.error-message, .dashboard-error, [data-testid="dashboard-retry"]').length > 0;
        const hasChartState = $body.find(partyChartSelectors).length > 0;
        expect(hasErrorState || hasChartState).to.be.true;
      });
    });
  });

  /**
   * Regression: dashboard pages MUST load the bundled `/assets/js/main-*.js`
   * (rewritten by `scripts/vite-plugin-static-pages.js`), not the dev-only
   * `/src/browser/main.ts` path. In production, S3/CloudFront serves the
   * dev path as `index.html` (text/html); the browser silently rejects
   * loading HTML as a JS module → no lazy loader → all charts empty.
   *
   * Caught zero alarm bells in PR #2403's run because the previous
   * waitForChart only validated default canvas dimensions. These checks
   * inspect the actual served HTML and the runtime side-effects.
   */
  describe('Dashboard Bundle Integration', () => {
    const SLUGS = [
      'parties',
      'pre-election',
      'coalitions',
      'committees',
      'seasonal-patterns',
      'anomaly-detection',
      'risk',
      'ministers',
      'election-cycle',
    ];

    SLUGS.forEach((slug) => {
      it(`/dashboards/${slug}.html ships hashed main bundle (no /src/browser/main.ts)`, () => {
        cy.stubCIAData();
        cy.request(`/dashboards/${slug}.html`).then((response) => {
          expect(response.status).to.equal(200);
          expect(response.headers['content-type']).to.match(/text\/html/);
          expect(response.body).to.match(
            /<script\b[^>]*type="module"[^>]*src="\/assets\/js\/main-[A-Za-z0-9_-]+\.js"/,
            'Hashed main-*.js script tag must be present',
          );
          expect(response.body).not.to.include(
            '/src/browser/main.ts',
            'Dev-only path must not appear in production HTML',
          );
        });
      });
    });

    it('runs main.ts → registers Chart.js global on dashboard pages', () => {
      cy.stubCIAData();
      cy.visit('/dashboards/parties.html');
      // main.ts → register-globals.ts attaches Chart to window when any
      // lazy dashboard loads. Wait for at least one chart container to
      // intersect the viewport and trigger the import.
      cy.get('#party-dashboard').scrollIntoView();
      cy.window({ timeout: 15000 }).should((win) => {
        expect(win.Chart, 'window.Chart attached by register-globals').to.exist;
      });
    });
  });
});
