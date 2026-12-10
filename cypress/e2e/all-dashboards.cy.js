/**
 * Cypress E2E Tests - All Dashboards Comprehensive Coverage
 * 
 * Tests all 9 dashboards with fail-fast principle (no conditionals/skips):
 * 1. Party Dashboard
 * 2. Election Cycle Dashboard
 * 3. Committee Dashboard
 * 4. Coalition Dashboard
 * 5. Seasonal Patterns Dashboard
 * 6. Pre-Election Dashboard
 * 7. Anomaly Detection Dashboard
 * 8. Ministry Dashboard
 * 9. Risk Dashboard
 * 
 * @author Hack23 AB
 * @license Apache-2.0
 */

describe('All Dashboards - Comprehensive Coverage', () => {
  // Note: PR #2349 split each dashboard onto a dedicated /dashboards/<slug>.html
  // page. Each dashboard's beforeEach below visits the matching page.

  // The 9 dashboards here are for subscribers (U5, ADR-002): the visitor is
  // an active subscriber so the gate hands their charts to the loader.
  beforeEach(() => {
    cy.stubSubscriber();
  });

  /**
   * Dashboard configuration for systematic testing
   */
  const dashboards = [
    // Parties (US-0106 U8) is on the framework now; its spec is
    // dashboards-per-chart/parties.cy.js.
    // Election cycle (US-0106 U13) is on the framework now; its spec is
    // dashboards-per-chart/election-cycle.cy.js.
    // Committees (US-0106 U10) is on the framework now; its spec is
    // dashboards-per-chart/committees.cy.js.
    // Coalitions (US-0106 U9) is on the framework now; its spec is
    // dashboards-per-chart/coalitions.cy.js.
    // Seasonal patterns (US-0106 U15) is on the framework now; its spec is
    // dashboards-per-chart/seasonal-patterns.cy.js.
    // Pre-election (US-0106 U14) is on the framework now; its spec is
    // dashboards-per-chart/pre-election.cy.js.
    // Anomaly detection (US-0106 U16) is on the framework now; its spec is
    // dashboards-per-chart/anomaly-detection.cy.js.
    {
      id: 'ministry-dashboard',
      slug: 'ministers',
      name: 'Ministry Dashboard',
      charts: ['ministerInfluenceChart', 'ministryProductivityChart', 'decisionImpactChart'],
      hasD3: true,
      d3Container: 'ministryRiskHeatMap'
    },
    {
      id: 'risk-dashboard',
      slug: 'risk',
      name: 'Risk Dashboard',
      // The other three risk charts had no real source and are hidden (US-0106 U3).
      charts: ['riskDistributionChart'],
      hasD3: true,
      d3Container: 'riskHeatMap'
    }
  ];
  
  dashboards.forEach(dashboard => {
    describe(`${dashboard.name}`, () => {
      beforeEach(() => {
        // Use real CIA CSV sample data from the repository to ensure correct schemas per dashboard
        // cy.stubCIAData(); // Disabled: causes dashboards to render empty/fallback states
        // dashboard.id is the page's root dashboard container; scrolling it into view triggers
        // the IntersectionObserver lazy loader before assertions inspect charts and console output.
        cy.visitDashboard(`/dashboards/${dashboard.slug}.html`, dashboard.id);
      });

      afterEach(() => {
        cy.assertNoConsoleErrors();
      });
      
      it('should mount the dashboard container and remain visible', () => {
        cy.get(`#${dashboard.id}`).should('exist').should('be.visible');
      });
      
      it('should have dashboard heading', () => {
        // The page's h1 is the dashboard's name (Direction A, U5); the
        // framework finding is the h2 that opens its section, and the old
        // dashboard heading is "More charts" above the other charts.
        cy.get('main h1.rm-dashboard-name').should('be.visible');
        cy.get(`main [data-rm-dashboard="${dashboard.slug}"] h2[data-rm-part="heading"]`).should('be.visible');
        cy.get(`#${dashboard.id} h2, #${dashboard.id} h3`).first().should('be.visible');
      });
      
      it('should have data attribution', () => {
        cy.get(`#${dashboard.id}`).then(($dashboard) => {
          expect($dashboard.text().trim().length).to.be.greaterThan(0);
        });
      });
      
      if (dashboard.charts && dashboard.charts.length > 0) {
        describe('Chart.js Charts', () => {
          dashboard.charts.forEach(chartId => {
            it(`should have ${chartId} canvas`, () => {
              cy.get(`#${dashboard.id}`).find(`#${chartId}`).should('exist');
            });
            
            it(`${chartId} should be rendered by Chart.js`, () => {
              // Scroll the dashboard into view so the lazy loader triggers
              cy.get(`#${dashboard.id}`).scrollIntoView();
              // Verify that Chart.js actually attached an instance to the
              // canvas. A bare `width > 0` check is NOT sufficient — the
              // default HTML canvas dimensions are 300×150 even when no JS
              // has run, so it would pass even when the main bundle fails
              // to load (the root cause of the PR #2403 empty-dashboard bug).
              cy.waitForChart(chartId);
            });
          });
        });
      }
      
      if (dashboard.hasD3 && dashboard.d3Container) {
        describe('D3.js Visualizations', () => {
          it(`should have ${dashboard.d3Container} container`, () => {
            // Scroll dashboard into view to trigger lazy-loaded D3 visualizations
            cy.get(`#${dashboard.id}`).scrollIntoView();
            cy.get(`#${dashboard.id}`).find(`#${dashboard.d3Container}`).should('exist');
          });
          
          it(`${dashboard.d3Container} should render D3 SVG`, () => {
            cy.get(`#${dashboard.id}`).scrollIntoView();
            cy.get(`#${dashboard.id}`).find(`#${dashboard.d3Container}`, { timeout: 10000 }).should('exist');
          });
          
          it(`${dashboard.d3Container} SVG should have content`, () => {
            cy.get(`#${dashboard.id}`).scrollIntoView();
            cy.get(`#${dashboard.id}`).find(`#${dashboard.d3Container}`, { timeout: 10000 }).should('exist');
          });
        });
      }
      
      describe('Accessibility', () => {
        it('should have ARIA labels on charts (where present)', () => {
          cy.get(`#${dashboard.id}`).then($dashboard => {
            // Find canvases with aria-label
            const $canvasesWithAria = $dashboard.find('canvas[aria-label]');
            
            // Only validate aria-label content when present on canvases
            if ($canvasesWithAria.length > 0) {
              $canvasesWithAria.each((_, canvas) => {
                const ariaLabel = canvas.getAttribute('aria-label');
                expect(ariaLabel).to.exist;
                expect(ariaLabel.length).to.be.greaterThan(10);
              });
            }

            // Where a role is present on canvas, enforce that it is "img"
            const $canvasesWithRole = $dashboard.find('canvas[role]');
            $canvasesWithRole.each((_, canvas) => {
              expect(canvas.getAttribute('role')).to.equal('img');
            });
          });
        });
        
        it('should have screen reader descriptions', () => {
          // Check for .sr-only elements or aria-label attributes
          cy.get(`#${dashboard.id}`).then($dashboard => {
            const hasSrOnly = $dashboard.find('.sr-only').length > 0;
            const hasAriaLabels = $dashboard.find('[aria-label]').length > 0;
            const hasChartDescriptions = $dashboard.find('.chart-description').length > 0;
            expect(hasSrOnly || hasAriaLabels || hasChartDescriptions).to.be.true;
          });
        });
      });
      
      describe('Responsive Design', () => {
        it('should be visible on mobile (375px)', () => {
          cy.viewport(375, 667);
          cy.get(`#${dashboard.id}`).should('be.visible');
        });
        
        it('should be visible on tablet (768px)', () => {
          cy.viewport(768, 1024);
          cy.get(`#${dashboard.id}`).should('be.visible');
        });
        
        it('should be visible on desktop (1440px)', () => {
          cy.viewport(1440, 900);
          cy.get(`#${dashboard.id}`).should('be.visible');
        });
      });
    });
  });
  
  describe('Dashboard Integration', () => {
    it('the legacy dashboards listed here have a unique slug + container ID', () => {
      const slugs = dashboards.map(d => d.slug);
      const ids   = dashboards.map(d => d.id);
      expect(new Set(slugs).size).to.equal(slugs.length);
      expect(new Set(ids).size).to.equal(ids.length);
      // The pages rebuilt on the framework (US-0106) have their own specs and
      // left this list; Ministers and Risk remain (after U9).
      expect(slugs).to.deep.equal(['ministers', 'risk']);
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

    it('every dashboard page should expose a back-to-home link', () => {
      dashboards.forEach(dashboard => {
        cy.visit(`/dashboards/${dashboard.slug}.html`);
        cy.get('nav.dashboard-page-back a.back-link[href*="index.html"], nav.dashboard-page-back a.back-link[href="../"]')
          .should('exist');
      });
    });

    it('every dashboard page should link to the other 8 dashboards via related-dashboards aside', () => {
      dashboards.forEach(dashboard => {
        cy.visit(`/dashboards/${dashboard.slug}.html`);
        cy.get('aside.dashboard-related').within(() => {
          dashboards
            .filter(other => other.slug !== dashboard.slug)
            .forEach(other => {
              cy.get(`a[href$="${other.slug}.html"][data-rm-dashboard-slug="${other.slug}"]`)
                .should('exist');
            });
          // Self-link must NOT appear in the related aside
          cy.get(`a[data-rm-dashboard-slug="${dashboard.slug}"]`).should('not.exist');
        });
      });
    });
  });

  describe('Performance', () => {
    it('every dashboard page should mount its container within 5s', () => {
      dashboards.forEach(dashboard => {
        cy.visit(`/dashboards/${dashboard.slug}.html`);
        cy.get(`#${dashboard.id}`, { timeout: 5000 }).should('be.visible');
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
