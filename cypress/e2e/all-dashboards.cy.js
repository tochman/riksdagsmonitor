/**
 * Cypress E2E Tests - All Dashboards
 *
 * The nine specialised dashboards that once had their own chart modules are
 * all on the shared dashboard framework now (US-0106: Parties U8,
 * Coalitions U9, Committees U10, Ministers U11, Election cycle U13,
 * Pre-election U14, Seasonal patterns U15, Anomaly detection U16 and Risk
 * U17), and each has its own spec under `dashboards-per-chart/`. No legacy
 * dashboard is left. This spec keeps the checks that hold for all nine:
 * each page has its back link and framework section, the hub links every
 * one, and the first two pages on the framework draw their bars.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

describe('All Dashboards - Comprehensive Coverage', () => {
  // The 9 dashboards here are for subscribers (U5, ADR-002): the visitor is
  // an active subscriber so the gate hands their charts to the loader.
  beforeEach(() => {
    cy.stubSubscriber();
  });

  /** The nine specialised dashboards, each with its framework section id. */
  const dashboards = [
    { slug: 'parties', frameworkId: 'parties-framework' },
    { slug: 'election-cycle', frameworkId: 'election-cycle-framework' },
    { slug: 'committees', frameworkId: 'committees-framework' },
    { slug: 'coalitions', frameworkId: 'coalitions-framework' },
    { slug: 'seasonal-patterns', frameworkId: 'seasonal-patterns-dashboard' },
    { slug: 'pre-election', frameworkId: 'pre-election-framework' },
    { slug: 'anomaly-detection', frameworkId: 'anomaly-detection-framework' },
    { slug: 'ministers', frameworkId: 'ministers-framework' },
    { slug: 'risk', frameworkId: 'risk-framework' },
  ];

  describe('Dashboard Integration', () => {
    it('every dashboard has a unique slug and framework section id', () => {
      const slugs = dashboards.map(d => d.slug);
      const ids = dashboards.map(d => d.frameworkId);
      expect(new Set(slugs).size).to.equal(slugs.length);
      expect(new Set(ids).size).to.equal(ids.length);
    });

    it('home page links the dashboard hub, and the hub links every dashboard slug', () => {
      // The homepage redesign (U4) replaced its list of dashboards with one
      // link to the hub; the hub's list now names every dashboard (U5).
      cy.visit('/');
      cy.get('main a[href$="dashboard/index.html"], main a[href$="dashboard/"]').should('exist');
      cy.visit('/dashboard/index.html');
      dashboards.forEach(dashboard => {
        cy.get(
          `#rm-specialised-dashboards a[href$="dashboards/${dashboard.slug}.html"]`,
        ).should('exist');
      });
    });

    it('every dashboard page exposes a back-to-home link and its framework section, with no legacy chart grid (US-0106 U17)', () => {
      dashboards.forEach(dashboard => {
        cy.visit(`/dashboards/${dashboard.slug}.html`);
        cy.get('nav.dashboard-page-back a.back-link[href*="index.html"], nav.dashboard-page-back a.back-link[href="../"]')
          .should('exist');
        cy.get(`#${dashboard.frameworkId}[data-rm-dashboard="${dashboard.slug}"]`).should('exist');
        cy.get('main .dashboard-grid, main .chart-card').should('not.exist');
      });
    });
  });

  describe('Performance', () => {
    it('every dashboard page shows its framework section within 5s', () => {
      dashboards.forEach(dashboard => {
        cy.visit(`/dashboards/${dashboard.slug}.html`);
        cy.get(`#${dashboard.frameworkId}`, { timeout: 5000 }).should('be.visible');
      });
    });

    it('parties dashboard draws its eight party bars from the prepared CSV (US-0106 U8)', () => {
      cy.visit('/dashboards/parties.html');
      // Proves the full pipeline: main.ts loaded → gate says subscribed →
      // framework view imported → CSV fetched → bars drawn.
      cy.get('[data-rm-dashboard="parties"]', { timeout: 60000 }).scrollIntoView();
      cy.get('[data-rm-dashboard="parties"] [data-testid="dashboard-bar"]', { timeout: 60000 }).should('have.length', 8);
    });

    it('coalitions dashboard draws its ten pair bars from the prepared CSV (US-0106 U9)', () => {
      cy.visit('/dashboards/coalitions.html');
      cy.get('[data-rm-dashboard="coalitions"]', { timeout: 60000 }).scrollIntoView();
      cy.get('[data-rm-dashboard="coalitions"] [data-testid="dashboard-bar"]', { timeout: 60000 }).should('have.length', 10);
    });
  });
});
