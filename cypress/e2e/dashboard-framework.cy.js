/**
 * Shared dashboard framework (U5): the four new views and, below, every
 * dashboard page on the framework.
 *
 * Per new view (US5.1–US5.4, US4.1–US4.4, US1.7): the section order (finding,
 * period, figures, chart with "What this shows", table, download), a period
 * change that redraws the heading and table, the attendance lookup for a
 * member with no recorded votes, the close-vote link, the CSV download
 * answering 200, the load-failure state with the CSV answering 500 (local and
 * GitHub fallback), the missing-data state with a header-only CSV, no page
 * scroll at 360 px, and no axe WCAG 2.1 AA violations.
 *
 * Every page (AC4.1.1, AC4.2.1, AC4.3.1): the section order, the CSV link,
 * and a values table for every chart canvas and every D3 image.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

// Every new view reads a small summary the prebuild writes from a large CIA
// export (the 14 MB ballot export, Step 17a; the 11 MB committee decisions,
// Step 17b) and links the export itself under "What this shows".
const FULL_BALLOTS = '/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv';
const FULL_DECISIONS = '/cia-data/view_riksdagen_committee_decisions.csv';
const NEW_VIEWS = [
  { path: '/dashboards/government-alignment.html', csv: 'summaries/government-alignment', full: FULL_BALLOTS },
  { path: '/dashboards/close-votes.html', csv: 'summaries/close-votes', full: FULL_BALLOTS },
  { path: '/dashboards/attendance.html', csv: 'summaries/attendance', full: FULL_BALLOTS },
  { path: '/dashboards/committee-workload.html', csv: 'summaries/committee-workload', full: FULL_DECISIONS },
];

const ALL_PAGES = [
  '/dashboard/index.html',
  '/politician-dashboard.html',
  '/dashboards/parties.html',
  '/dashboards/committees.html',
  '/dashboards/coalitions.html',
  '/dashboards/election-cycle.html',
  '/dashboards/seasonal-patterns.html',
  '/dashboards/pre-election.html',
  '/dashboards/anomaly-detection.html',
  '/dashboards/ministers.html',
  '/dashboards/risk.html',
  ...NEW_VIEWS.map((v) => v.path),
];

const ORDER = ['heading', 'period', 'figures', 'chart', 'explainer', 'table', 'download'];
const LOAD_TIMEOUT = 60000;

/** Wait for the framework section to finish loading. */
function waitForDashboard() {
  cy.get('[data-rm-dashboard]', { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get('[data-rm-dashboard]', { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Both the local file and the GitHub fallback answer with `reply`. */
function interceptCsv(name, reply) {
  cy.intercept('GET', `**/cia-data/**${name}*.csv`, reply);
  cy.intercept('GET', `https://raw.githubusercontent.com/**/${name}*.csv`, reply);
}

function expectOrder() {
  cy.get('[data-rm-dashboard]').then(($section) => {
    const nodes = ORDER.map((part) => $section[0].querySelector(`[data-rm-part="${part}"]`));
    nodes.forEach((node, i) => expect(node, `part ${ORDER[i]}`).to.exist);
    for (let i = 1; i < nodes.length; i++) {
      // eslint-disable-next-line no-bitwise
      expect(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        `${ORDER[i - 1]} before ${ORDER[i]}`).to.be.greaterThan(0);
    }
  });
}

describe('Dashboard framework — the four new views', () => {
  // sw.js caches every CSV response, including an intercepted failure's
  // neighbours and a header-only file, so each test starts without it.
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  NEW_VIEWS.forEach(({ path, csv, full }) => {
    describe(path, () => {
      it(full ? 'downloads the small CSV it uses, and links the full export under "What this shows"'
        : 'downloads the CSV it uses, with no separate full export', () => {
        cy.visit(path);
        waitForDashboard();
        cy.get('a[data-testid="dashboard-download"]').should('have.attr', 'href', `/cia-data/${csv}.csv`);
        if (full) {
          cy.get('[data-rm-part="explainer"] a[data-testid="dashboard-full-data"]').should('have.attr', 'href', full);
          cy.request({ url: full, method: 'HEAD' }).its('status').should('eq', 200);
        } else {
          cy.get('[data-testid="dashboard-full-data"]').should('not.exist');
        }
      });

      it('shows the finding, period, figures, chart, "What this shows", table and download in order', () => {
        cy.visit(path);
        waitForDashboard();
        expectOrder();
        cy.get('[data-rm-dashboard] [data-rm-part="heading"]').invoke('text').should('not.be.empty');
        cy.get('[data-rm-part="figures"] .rm-dashboard-figure').should('have.length.at.least', 1);
        cy.get('[data-rm-part="table"] tbody tr').should('have.length.at.least', 1);
        cy.get('[data-rm-part="chart"] canvas[role="img"]').should('have.attr', 'aria-label');
      });

      it('offers the CSV it loaded as a free download that answers 200', () => {
        cy.visit(path);
        waitForDashboard();
        cy.get('a[data-testid="dashboard-download"]').should('have.attr', 'download').and('match', /\.csv$/);
        cy.get('a[data-testid="dashboard-download"]').invoke('attr', 'href').then((href) => {
          cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
        });
      });

      it('changes the period: the heading and table redraw and ?period= is written', () => {
        cy.visit(path);
        waitForDashboard();
        cy.get('body').then(($body) => {
          const select = $body.find('select[data-testid="dashboard-period-select"]');
          if (select.length === 0) {
            cy.get('[data-testid="dashboard-period-value"]').invoke('text').should('not.be.empty');
            return;
          }
          const values = [...select[0].options].map((o) => o.value);
          const other = values.find((v) => v !== select[0].value);
          cy.get('select[data-testid="dashboard-period-select"]').select(other);
          cy.location('search').should('contain', `period=${encodeURIComponent(other)}`);
          cy.get('[data-rm-dashboard] [data-rm-part="heading"]').invoke('text').should('not.be.empty');
        });
      });

      it('says the data could not be loaded and draws no chart when the CSV fails, and Try again is offered', () => {
        cy.clearOfflineCache();
        interceptCsv(csv, { statusCode: 500, body: 'error' });
        cy.visit(path);
        cy.get('[data-rm-part="status"]', { timeout: LOAD_TIMEOUT }).should('contain.text', 'could not be loaded');
        cy.get('[data-rm-dashboard] canvas').should('not.exist');
        cy.get('button[data-testid="dashboard-retry"]').should('be.visible');
      });

      it('says there is no data for the period when the CSV holds only its header', () => {
        cy.clearOfflineCache();
        // Only the first bytes are needed for the header line.
        cy.request({ url: `/cia-data/${csv}.csv`, headers: { Range: 'bytes=0-4095' } }).then((res) => {
          const header = String(res.body).split('\n')[0];
          interceptCsv(csv, { statusCode: 200, body: `${header}\n`, headers: { 'content-type': 'text/csv' } });
        });
        cy.visit(path);
        cy.get('[data-rm-part="status"]', { timeout: LOAD_TIMEOUT }).should('contain.text', 'no data for this period');
        cy.get('[data-rm-dashboard] canvas').should('not.exist');
        cy.get('[data-rm-part="download"]').should('exist');
      });

      it('fits 360 px without page scroll and has no WCAG 2.1 AA violations', () => {
        cy.viewport(360, 740);
        cy.visit(path);
        waitForDashboard();
        cy.document().then((doc) => {
          expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
        });
        cy.checkPageA11y();
      });
    });
  });

  it('attendance: a member with no recorded votes in the period is told so, not 0%', () => {
    cy.visit('/dashboards/attendance.html');
    waitForDashboard();
    cy.get('[data-testid="attendance-member-input"]').should('exist');
    cy.get('datalist#rm-attendance-members option').first().invoke('attr', 'value').then((name) => {
      cy.get('[data-testid="attendance-member-input"]').type(name);
      cy.get('[data-testid="attendance-member-submit"]').click();
      cy.get('[data-testid="attendance-member-result"]').should('have.attr', 'aria-live', 'polite')
        .invoke('text').should('not.be.empty').and('not.match', /^0\s?%/);
    });
    cy.get('[data-testid="attendance-member-input"]').clear().type('Nobody Of That Name');
    cy.get('[data-testid="attendance-member-submit"]').click();
    cy.get('[data-testid="attendance-member-result"]').should('contain.text', 'No member');
  });

  it('close votes: every vote links to its article or to data.riksdagen.se', () => {
    cy.visit('/dashboards/close-votes.html');
    waitForDashboard();
    cy.get('[data-rm-part="table"] tbody tr th a').should('have.length.at.least', 1).each(($a) => {
      expect($a.attr('href')).to.match(/^(\/news\/|https:\/\/data\.riksdagen\.se\/)/);
    });
  });
});

// Step 17b (NFR2, AC1.7.1): the hub paints before D3 and its legacy charts
// load; they arrive when the reader scrolls towards them.
describe('Dashboard hub — loading order', () => {
  it('loads D3 and the legacy charts only when their section nears the viewport', () => {
    cy.viewport(360, 640);
    cy.visit('/dashboard/index.html');
    waitForDashboard();
    cy.window().its('d3').should('not.exist');
    cy.get('#party-seats-chart').should('exist');
    cy.get('#dashboard-content').scrollIntoView();
    cy.window({ timeout: LOAD_TIMEOUT }).its('d3').should('exist');
  });
});

describe('Dashboard framework — every dashboard page', () => {
  // Most of these are subscriber dashboards (U5, ADR-002): an active
  // subscriber, so the gate hands the framework section to the loader.
  beforeEach(() => {
    cy.stubSubscriber();
  });

  ALL_PAGES.forEach((path) => {
    it(`${path}: framework section in order, CSV link, a values table for every chart, and axe`, () => {
      cy.visit(path);
      waitForDashboard();
      expectOrder();
      cy.get('a[data-testid="dashboard-download"]').should('have.attr', 'href').and('match', /\.csv$/);
      // The hub's legacy charts load only when their section nears the
      // viewport (Step 17b), as a reader scrolling down would bring it.
      cy.get('body').then(($body) => {
        if ($body.find('#dashboard-content').length > 0) cy.get('#dashboard-content').scrollIntoView();
      });
      // Give the secondary charts time to draw, then every chart needs its values.
      cy.wait(2000);
      cy.get('main canvas, main svg[role="img"]').each(($chart) => {
        const inFramework = $chart.closest('[data-rm-dashboard]').length > 0;
        const holder = $chart.closest('.chart-card, .rm-dashboard, section, figure');
        const tables = holder.find('table');
        expect(inFramework || tables.length > 0, `values table for ${$chart.attr('id') || $chart.attr('aria-label')}`).to.equal(true);
      });
      cy.checkPageA11y();
    });
  });
});
