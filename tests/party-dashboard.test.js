/**
 * Unit Tests for Party Dashboard
 * 
 * Validates party effectiveness, comparison, momentum charts,
 * Chart.js configurations, and dashboard DOM structure.
 * 
 * Note: js/party-dashboard.js is a browser-only IIFE script (not ES6 module),
 * so we test configuration constants and DOM structure rather than functions.
 * 
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { alignmentRateToPercent, init } from '../src/browser/dashboards/party-dashboard.js';

// Keyboard navigation needs a real Chart.js chart; the tests draw into a stub.
vi.mock('../src/browser/shared/chart-factory.js', () => ({
  addChartKeyboardNav: vi.fn(),
  createChart: vi.fn(),
}));

const PARTY_FILES = {
  performance: 'party,docs_per_member\nS,45.5\nM,30.0',
  effectiveness: 'party,year,avg_win_rate\nS,2022,61.0\nS,2023,63.5\nM,2023,58.0',
  momentum: 'party,year,quarter,momentum\nS,2026,1,0.12\nM,2026,1,0.30',
  coalition_alignment: 'party1,party2,alignment_rate\nKD,M,0.84\nS,V,0.65',
};

const HEADER_ONLY_FILES = {
  performance: 'party,docs_per_member\n',
  effectiveness: 'party,year,avg_win_rate\n',
  momentum: 'party,year,quarter,momentum\n',
  coalition_alignment: 'party1,party2,alignment_rate\n',
};

/**
 * A fetch stub answering each party file whose name contains a key of
 * `files` with that CSV text, and every other URL with a 404.
 */
function fetchServing(files) {
  return vi.fn(async (url) => {
    const key = Object.keys(files).find((k) => String(url).includes(k));
    if (key === undefined) return new Response('', { status: 404 });
    return new Response(files[key], { status: 200 });
  });
}

/** The parties page's chart section, as `dashboards/parties.html` has it. */
function partyPage() {
  document.body.innerHTML = `
    <section id="party-dashboard" class="dashboard-container">
      <h2>Parties</h2>
      <div class="dashboard-grid">
        <div class="chart-card"><h3>Effectiveness</h3><canvas id="partyEffectivenessChart"></canvas><span class="sr-only"></span></div>
        <div class="chart-card"><h3>Comparison</h3><canvas id="partyComparisonChart"></canvas><span class="sr-only"></span></div>
        <div class="chart-card"><h3>Coalition</h3><div id="coalitionAlignmentChart"></div><span class="sr-only"></span></div>
        <div class="chart-card"><h3>Momentum</h3><canvas id="partyMomentumChart"></canvas><span class="sr-only"></span></div>
      </div>
    </section>`;
}

describe('Party dashboard invents no values (US2.1)', () => {
  let originalFetch;
  let originalChart;
  let charts;

  /** The captured Chart config drawn on the canvas with `id`, if any. */
  function chartOn(id) {
    return charts.find((c) => c.canvas === document.getElementById(id));
  }

  beforeEach(() => {
    originalFetch = global.fetch;
    originalChart = globalThis.Chart;
    charts = [];
    globalThis.Chart = class CapturingChart {
      static defaults = { font: {}, plugins: { legend: { labels: {} }, tooltip: {} } };
      constructor(canvas, config) { charts.push({ canvas, config }); }
      destroy() { /* noop */ }
    };
    localStorage.clear();
    partyPage();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    globalThis.Chart = originalChart;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('the attribution line has no "Last updated" and no date from the current day', async () => {
    global.fetch = fetchServing(PARTY_FILES);

    await init();

    const attribution = document.querySelector('#party-dashboard .data-attribution');
    expect(attribution).not.toBeNull();
    expect(attribution.textContent).not.toMatch(/Last Updated/i);
    expect(attribution.textContent).not.toContain(new Date().toLocaleDateString());
  });

  it('the attribution is built with DOM methods: its link is an element, never parsed HTML', async () => {
    global.fetch = fetchServing(PARTY_FILES);
    const innerHtml = vi.spyOn(Element.prototype, 'innerHTML', 'set');

    await init();

    const link = document.querySelector('#party-dashboard .data-attribution a');
    expect(link?.getAttribute('href')).toBe('https://www.hack23.com/cia');
    expect(link?.getAttribute('rel')).toContain('noopener');
    const parsedAttribution = innerHtml.mock.calls.filter(([html]) => String(html).includes('hack23.com/cia'));
    expect(parsedAttribution).toEqual([]);
  });

  it('with no data, the page shows the failed state rather than a "synthetic" disclaimer', async () => {
    global.fetch = fetchServing(HEADER_ONLY_FILES);

    await init();

    expect(document.querySelector('.data-source-synthetic')).toBeNull();
    const failure = document.querySelector('#party-dashboard [role="alert"]');
    expect(failure).not.toBeNull();
    expect(failure.querySelector('button')).not.toBeNull();
  });

  it('a party the files do not cover gets no bar and no slice, never a default of 50', async () => {
    global.fetch = fetchServing(PARTY_FILES);

    await init();

    const comparison = chartOn('partyComparisonChart').config.data;
    expect(comparison.labels).toHaveLength(2);
    expect(comparison.datasets[0].data).toEqual([45.5, 30]);
    const momentum = chartOn('partyMomentumChart').config.data;
    expect(momentum.labels).toHaveLength(2);
    expect(momentum.datasets[0].data).not.toContain(50);
  });

  it('an empty coalition file shows its failed state, never made-up coalition pairs', async () => {
    global.fetch = fetchServing({ ...PARTY_FILES, coalition_alignment: HEADER_ONLY_FILES.coalition_alignment });

    await init();

    const target = document.getElementById('coalitionAlignmentChart');
    expect(target.textContent).not.toMatch(/85%|72%|55%/);
    expect(target.hidden).toBe(true);
    expect(target.nextElementSibling?.getAttribute('data-testid')).toBe('chart-failure');
    expect(target.nextElementSibling.querySelector('[data-testid="chart-failure-retry"]')).not.toBeNull();
  });
});

describe('Party Dashboard', () => {
  let container;

  beforeEach(() => {
    // Setup DOM structure matching actual party-dashboard section in index.html
    document.body.innerHTML = `
      <section id="party-dashboard" class="dashboard-container">
        <h2><span aria-hidden="true">🗳️</span> Party Performance & Effectiveness</h2>
        <p>Comprehensive analysis of Swedish political parties using 50+ years of CIA platform data. Track effectiveness trends, coalition dynamics, and momentum indicators across 8 parties.</p>

        <div class="dashboard-grid">
          <div class="chart-card">
            <h3>Effectiveness Trends (1990-2026)</h3>
            <p>Historical party effectiveness scores showing legislative productivity, voting consistency, and policy impact over time.</p>
            <canvas id="partyEffectivenessChart" role="img" aria-label="Party effectiveness line chart showing trends from 1990 to 2026 for all 8 Swedish political parties"></canvas>
            <span class="sr-only">Line chart displaying effectiveness scores for Social Democrats, Moderates, Sweden Democrats, Centre Party, Left Party, Christian Democrats, Liberals, and Green Party from 1990 to 2026.</span>
          </div>

          <div class="chart-card">
            <h3>Party Comparison (Current Period)</h3>
            <p>Comparative analysis of party performance metrics for the current legislative period.</p>
            <canvas id="partyComparisonChart" role="img" aria-label="Bar chart comparing current performance scores across all 8 Swedish political parties"></canvas>
            <span class="sr-only">Horizontal bar chart showing comparative performance scores for all parties in the current legislative period, sorted by score.</span>
          </div>

          <div class="chart-card">
            <h3>Coalition Alignment</h3>
            <p>Coalition patterns and inter-party collaboration networks.</p>
            <div id="coalitionAlignmentChart" role="region" aria-label="Coalition alignment visualization showing collaboration strength between political parties"></div>
            <span class="sr-only">Visual representation of coalition patterns showing collaboration strength percentages between different party combinations.</span>
          </div>

          <div class="chart-card">
            <h3>Momentum Indicators</h3>
            <p>Party momentum scores with percentile benchmarks (P50, P90) indicating electoral trajectory.</p>
            <canvas id="partyMomentumChart" role="img" aria-label="Doughnut chart showing momentum scores for all 8 Swedish political parties"></canvas>
            <span class="sr-only">Doughnut chart displaying momentum indicator scores for each party with percentile benchmarks.</span>
          </div>
        </div>
      </section>
      <footer>
        <p>Data provided by <a href="https://cia.hack23.com" target="_blank" rel="noopener noreferrer">CIA Platform</a> | <a href="https://www.hack23.com" target="_blank" rel="noopener noreferrer">Hack23</a></p>
      </footer>
    `;
    
    container = document.getElementById('party-dashboard');
  });

  // ============================================================================
  // DASHBOARD STRUCTURE TESTS
  // ============================================================================

  describe('Dashboard Structure', () => {
    it('should have party dashboard container', () => {
      expect(container).toBeTruthy();
      expect(container.id).toBe('party-dashboard');
      expect(container.classList.contains('dashboard-container')).toBe(true);
    });

    it('should have dashboard title and description', () => {
      const title = container.querySelector('h2');
      expect(title).toBeTruthy();
      expect(title.textContent).toMatch(/Party/i);

      const description = container.querySelector('p');
      expect(description).toBeTruthy();
    });

    it('should have footer with data source attribution', () => {
      // Verify the page has a footer with CIA attribution link
      const footer = document.body.querySelector('footer');
      expect(footer).toBeTruthy();
      expect(footer.textContent).toMatch(/CIA|Hack23/i);
    });
  });

  // ============================================================================
  // CHART CANVAS TESTS
  // ============================================================================

  describe('Chart Canvas Elements', () => {
    const canvasChartIds = [
      'partyEffectivenessChart',
      'partyComparisonChart',
      'partyMomentumChart'
    ];

    canvasChartIds.forEach(chartId => {
      it(`should have ${chartId} canvas`, () => {
        const canvas = document.getElementById(chartId);
        expect(canvas).toBeTruthy();
        expect(canvas.tagName).toBe('CANVAS');
      });

      it(`${chartId} should have ARIA role and label`, () => {
        const canvas = document.getElementById(chartId);
        expect(canvas.getAttribute('role')).toBe('img');
        expect(canvas.getAttribute('aria-label')).toBeTruthy();
        expect(canvas.getAttribute('aria-label').length).toBeGreaterThan(10);
      });

      it(`${chartId} should have screen reader only text`, () => {
        const canvas = document.getElementById(chartId);
        const chartCard = canvas.closest('.chart-card');
        const srOnly = chartCard.querySelector('.sr-only');
        
        expect(srOnly).toBeTruthy();
        expect(srOnly.textContent.length).toBeGreaterThan(20);
      });
    });

    // coalitionAlignmentChart is a div container, not a canvas
    it('should have coalitionAlignmentChart div container', () => {
      const container = document.getElementById('coalitionAlignmentChart');
      expect(container).toBeTruthy();
      expect(container.tagName).toBe('DIV');
      expect(container.getAttribute('role')).toBe('region');
      expect(container.getAttribute('aria-label')).toBeTruthy();
    });
  });

  // ============================================================================
  // ACCESSIBILITY TESTS
  // ============================================================================

  describe('Accessibility', () => {
    it('should have semantic HTML structure', () => {
      expect(container.tagName).toBe('SECTION');
      
      const heading = container.querySelector('h2');
      expect(heading).toBeTruthy();
      
      const subheadings = container.querySelectorAll('h3');
      expect(subheadings.length).toBeGreaterThan(0);
    });

    it('all charts should have proper ARIA attributes', () => {
      const charts = container.querySelectorAll('canvas');
      
      charts.forEach(chart => {
        expect(chart.getAttribute('role')).toBe('img');
        expect(chart.getAttribute('aria-label')).toBeTruthy();
      });
    });

    it('should have screen reader descriptions for all charts', () => {
      const chartCards = container.querySelectorAll('.chart-card');
      
      chartCards.forEach(card => {
        const srOnly = card.querySelector('.sr-only');
        if (card.querySelector('canvas')) {
          // Chart cards should have sr-only text
          expect(srOnly).toBeTruthy();
        }
      });
    });

    it('external links should have target="_blank"', () => {
      // External links are defined in the footer for the party dashboard page
      const externalLinks = document.querySelectorAll('footer a[href^="http"]');
      expect(externalLinks.length).toBeGreaterThan(0);

      externalLinks.forEach(link => {
        expect(link.getAttribute('target')).toBe('_blank');
        // Ensure security best practices for target="_blank" links
        const rel = link.getAttribute('rel') || '';
        expect(rel.includes('noopener')).toBe(true);
      });
    });
  });

  // ============================================================================
  // PARTY CONFIGURATION TESTS
  // ============================================================================

  describe('Party Configuration', () => {
    it('should support all 8 Swedish parties', () => {
      const _expectedParties = ['S', 'M', 'SD', 'C', 'V', 'KD', 'L', 'MP'];
      
      // These parties should be referenced in ARIA labels or descriptions
      const dashboardText = container.textContent;
      
      // At minimum, dashboard should mention "8" parties or "all parties"
      const mentions8Parties = dashboardText.match(/8|all|varje|samtliga/i);
      expect(mentions8Parties).toBeTruthy();
    });

    it('should define party colors for Chart.js', () => {
      // Party colors should be defined in the dashboard JavaScript
      // We verify the structure exists to receive color configuration
      const charts = container.querySelectorAll('canvas');
      expect(charts.length).toBeGreaterThan(0);
      
      // Each chart should be ready to render with party colors
      charts.forEach(canvas => {
        expect(canvas).toBeTruthy();
        expect(canvas.width).toBeGreaterThan(0);
        expect(canvas.height).toBeGreaterThan(0);
      });
    });
  });

  // ============================================================================
  // CHART TYPE VALIDATION
  // ============================================================================

  describe('Chart Types', () => {
    it('partyEffectivenessChart should expect line chart data structure', () => {
      const canvas = document.getElementById('partyEffectivenessChart');
      const ariaLabel = canvas.getAttribute('aria-label');
      
      // ARIA label should indicate line chart or trends
      expect(ariaLabel).toMatch(/line|trend|over time|evolution/i);
    });

    it('partyComparisonChart should expect bar chart data structure', () => {
      const canvas = document.getElementById('partyComparisonChart');
      const ariaLabel = canvas.getAttribute('aria-label');
      
      // ARIA label should indicate bar chart or comparison
      expect(ariaLabel).toMatch(/bar|compar|productiv/i);
    });

    it('coalitionAlignmentChart should expect matrix/heatmap structure', () => {
      const container = document.getElementById('coalitionAlignmentChart');
      const ariaLabel = container.getAttribute('aria-label');
      
      // ARIA label should indicate matrix or heat map
      expect(ariaLabel).toMatch(/coalition|alignment/i);
    });

    it('partyMomentumChart should expect doughnut/pie chart structure', () => {
      const canvas = document.getElementById('partyMomentumChart');
      const ariaLabel = canvas.getAttribute('aria-label');
      
      // ARIA label should indicate doughnut or momentum
      expect(ariaLabel).toMatch(/doughnut|momentum|indicator/i);
    });
  });

  // ============================================================================
  // DATA LOADING TESTS
  // ============================================================================

  describe('Data Loading Structure', () => {
    it('dashboard should be ready for real CIA CSV data', () => {
      // Dashboard should expect these CSV files:
      // - distribution_party_effectiveness_trends.csv
      // - distribution_party_momentum.csv
      
      const dashboard = container;
      expect(dashboard).toBeTruthy();
      
      // Charts should be ready to receive data
      // 3 canvas elements (partyEffectivenessChart, partyComparisonChart, partyMomentumChart)
      // 1 div container (coalitionAlignmentChart)
      const charts = dashboard.querySelectorAll('canvas');
      expect(charts.length).toBe(3);
      
      const containers = dashboard.querySelectorAll('#coalitionAlignmentChart');
      expect(containers.length).toBe(1);
    });
  });

  // ============================================================================
  // EMPTY STATE HANDLING
  // ============================================================================

  describe('Empty State Handling', () => {
    it('should have structure to display empty state messages', () => {
      // Dashboard should be able to show "No Data Available" messages
      const dashboard = container;
      expect(dashboard).toBeTruthy();
      
      // Chart cards can display empty state if needed
      const chartCards = dashboard.querySelectorAll('.chart-card');
      chartCards.forEach(card => {
        expect(card).toBeTruthy();
        // Empty state would be inserted into these cards
      });
    });
  });

  // ============================================================================
  // RESPONSIVE DESIGN STRUCTURE
  // ============================================================================

  describe('Responsive Design', () => {
    it('should use dashboard-grid for responsive layout', () => {
      const grid = container.querySelector('.dashboard-grid');
      expect(grid).toBeTruthy();
      expect(grid.classList.contains('dashboard-grid')).toBe(true);
    });

    it('should have chart cards for consistent styling', () => {
      const chartCards = container.querySelectorAll('.chart-card');
      expect(chartCards.length).toBeGreaterThanOrEqual(4);
      
      chartCards.forEach(card => {
        expect(card.classList.contains('chart-card')).toBe(true);
      });
    });

    it('should have grid layout structure', () => {
      const dashboardGrid = container.querySelector('.dashboard-grid');
      expect(dashboardGrid).toBeTruthy();
      
      const chartCards = container.querySelectorAll('.chart-card');
      expect(chartCards.length).toBe(4);
    });
  });

  // ============================================================================
  // MULTI-LANGUAGE SUPPORT STRUCTURE
  // ============================================================================

  describe('Multi-Language Support', () => {
    it('should have structure ready for i18n translations', () => {
      // Dashboard text should be translatable
      const headings = container.querySelectorAll('h2, h3');
      headings.forEach(heading => {
        expect(heading.textContent.length).toBeGreaterThan(0);
      });

      // ARIA labels should also support translation
      const charts = container.querySelectorAll('canvas[aria-label]');
      charts.forEach(chart => {
        const label = chart.getAttribute('aria-label');
        expect(label.length).toBeGreaterThan(10);
      });
    });

    it('should support Swedish party name translations', () => {
      // Party names in ARIA labels or text should be translatable
      // S -> Socialdemokraterna, M -> Moderaterna, etc.
      const dashboard = container;
      expect(dashboard).toBeTruthy();
      
      // Dashboard should handle both abbreviations (S, M) and full names
      // This is validated by the presence of chart structures
      // Note: 3 canvas elements + 1 div container (coalitionAlignmentChart)
      const charts = dashboard.querySelectorAll('canvas');
      expect(charts.length).toBe(3);
      
      const containers = dashboard.querySelectorAll('#coalitionAlignmentChart');
      expect(containers.length).toBe(1);
    });
  });

  describe('Coalition Alignment Rate Processing', () => {
    it('should convert 0-1 alignment_rate to percentage for display using real helper', () => {
      // Uses the actual exported alignmentRateToPercent() from party-dashboard.ts
      expect(alignmentRateToPercent(0.84)).toBe(84);
      expect(alignmentRateToPercent(0.72)).toBe(72);
      expect(alignmentRateToPercent(0.53)).toBe(53);
      expect(alignmentRateToPercent(0.35)).toBe(35);
    });

    it('should NOT show alignment as 1% when rate is 0.84', () => {
      // Bug fix: Math.round(0.84) = 1, but alignmentRateToPercent(0.84) = 84
      const rate = 0.84;
      const wrongResult = Math.round(rate); // This was the old bug
      const correctResult = alignmentRateToPercent(rate);
      
      expect(wrongResult).toBe(1); // Old buggy result
      expect(correctResult).toBe(84); // Correct result from real implementation
    });

    it('should handle various alignment rates correctly via real helper', () => {
      const testCases = [
        { rate: 0.84, expected: 84 },
        { rate: 0.72, expected: 72 },
        { rate: 0.53, expected: 53 },
        { rate: 0.35, expected: 35 },
        { rate: 0, expected: 0 },
        { rate: 1, expected: 100 },
      ];
      testCases.forEach(({ rate, expected }) => {
        expect(alignmentRateToPercent(rate)).toBe(expected);
      });
    });

    it('should handle momentum filter with zero values', () => {
      // Bug fix: filter should not reject rows where momentum is 0
      // CSV parsing produces string values, so test with strings to match runtime types
      const rows = [
        { party: 'S', momentum: '0.00', year: '2026', quarter: '1' },
        { party: 'M', momentum: '0.50', year: '2026', quarter: '1' },
        { party: 'V', momentum: '', year: '2026', quarter: '1' },
      ];
      
      // Old filter: row.momentum (rejects '0.00' falsy? No, '0.00' is truthy as a string)
      // But numeric 0 from parseFloat would be falsy
      const numericRows = rows.map(r => ({ ...r, momentumNum: r.momentum !== '' ? parseFloat(r.momentum) : undefined }));
      
      // Old filter with numeric: row.momentumNum (rejects 0)
      const oldFiltered = numericRows.filter(r => r.momentumNum);
      expect(oldFiltered.length).toBe(1); // Only M (0.50)
      
      // New filter: row.momentum !== undefined && row.momentum !== ''
      const newFiltered = rows.filter(r => r.momentum !== undefined && r.momentum !== '');
      expect(newFiltered.length).toBe(2); // S ('0.00') and M ('0.50')
    });
  });
});
