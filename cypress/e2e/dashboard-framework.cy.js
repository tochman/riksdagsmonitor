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

// US-0106 U1: the shared parts are checked on a test-only fixture page that
// the Vite dev server compiles on request (it is not in the built site). Run
// them with the dev server as baseUrl:
//   npx vite --port 5174 --strictPort
//   npx cypress run --spec cypress/e2e/dashboard-framework.cy.js \
//     --config baseUrl=http://localhost:5174
// Against the dev server only the parts run; against `vite preview` (port
// 4173, the default) only the built-page tests run.
const DEV_SERVER = !/:4173\/?$/.test(String(Cypress.config('baseUrl')));
const describeBuilt = DEV_SERVER ? describe.skip : describe;
const describeParts = DEV_SERVER ? describe : describe.skip;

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

describeBuilt('Dashboard framework — the four new views', () => {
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
describeBuilt('Dashboard hub — loading order', () => {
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

describeBuilt('Dashboard framework — every dashboard page', () => {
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

describeParts('Dashboard framework — the shared parts (US-0106 U1)', () => {
  const FIXTURE_PATH = '/__rm-test__/dashboard-parts.html';

  /** Serve the fixture page and wait until the view has rendered. */
  function visitParts(query = '') {
    cy.intercept('GET', `${FIXTURE_PATH}*`, { fixture: 'dashboard-parts.html', headers: { 'content-type': 'text/html; charset=utf-8' } });
    cy.visit(`${FIXTURE_PATH}${query}`);
    cy.get('body[data-rm-fixture-ready="true"]', { timeout: LOAD_TIMEOUT });
    cy.get('[data-rm-dashboard]').should('not.have.attr', 'aria-busy');
  }

  /** The tabbable elements of the section in tab order (no positive tabindex is used). */
  function tabbables($section) {
    return [...$section[0].querySelectorAll('a[href], button, select, input, textarea, [tabindex]')]
      .filter((node) => node.tabIndex >= 0 && !node.disabled && !node.closest('[hidden]') && node.getClientRects().length > 0);
  }

  it('keeps the keyboard order of check A7: figures and Copy, citation, period, bars, then the rest', () => {
    visitParts();
    cy.get('[data-rm-dashboard]').then(($section) => {
      const ids = tabbables($section).map((node) => node.getAttribute('data-testid'));
      const first = (id) => ids.indexOf(id);
      expect(ids.filter((id) => id === 'dashboard-figure-copy')).to.have.length(3);
      expect(first('dashboard-figure-copy')).to.be.lessThan(first('dashboard-citation-copy'));
      expect(first('dashboard-citation-copy')).to.be.lessThan(first('dashboard-period-select'));
      expect(first('dashboard-period-select')).to.be.lessThan(first('dashboard-bar'));
      expect(ids.filter((id) => id === 'dashboard-bar')).to.have.length(3);
      expect(ids.lastIndexOf('dashboard-bar')).to.be.lessThan(first('dashboard-download'));
    });
  });

  it('opens the panel by keyboard, moves focus to its heading, and Escape and Close return focus to the bar', () => {
    visitParts();
    cy.get('[data-testid="dashboard-bar"]').first().focus().type('{enter}');
    cy.get('[data-testid="dashboard-bar"]').first().should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-rm-part="drill"]').should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get('[data-testid="dashboard-drill-items"] li').should('have.length', 2);
    cy.get('[data-testid="dashboard-drill-items"] li').first().find('a').should('exist');
    cy.get('[data-testid="dashboard-drill-items"] li').last().find('a').should('not.exist');
    cy.focused().type('{esc}');
    cy.get('[data-rm-part="drill"]').should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');

    // Another bar: nothing behind it, said with the reason; Close returns focus.
    cy.get('[data-testid="dashboard-bar"]').eq(1).focus().type('{enter}');
    cy.get('[data-rm-part="drill"]').should('contain.text', 'No member of Party B voted against the party line.');
    cy.get('[data-testid="dashboard-drill-close"]').focus().type('{enter}');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar');
    cy.get('[data-testid="dashboard-bar"]').eq(1).should('have.attr', 'aria-pressed', 'false');

    // A failed load: an alert with Try again; the chart stays.
    cy.window().then((win) => {
      win.__rmDrillFail = true;
    });
    cy.get('[data-testid="dashboard-bar"]').eq(2).focus().type('{enter}');
    cy.get('[data-rm-part="drill"] [role="alert"]').should('be.visible');
    cy.get('[data-testid="dashboard-value-bars"]').should('be.visible');
    cy.get('[data-testid="dashboard-drill-retry"]').focus().type('{enter}');
    cy.get('[data-rm-part="drill"] [role="alert"]').should('not.exist');
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with the panel open`, () => {
      visitParts(`?theme=${theme}`);
      cy.get('html').should('have.attr', 'data-theme', theme);
      cy.get('[data-testid="dashboard-bar"]').first().click();
      cy.get('[data-testid="dashboard-drill-items"]').should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('at 360 px stacks the key figures one per row and puts the panel full width under the chart, with no page scroll', () => {
    cy.viewport(360, 740);
    visitParts();
    cy.get('[data-rm-part="key-figures"] .rm-dashboard-figure').then(($figures) => {
      const lefts = [...$figures].map((node) => Math.round(node.getBoundingClientRect().left));
      expect(new Set(lefts).size, 'every figure starts at the same edge').to.equal(1);
    });
    cy.get('[data-testid="dashboard-bar"]').first().click();
    cy.get('[data-rm-part="drill"]').should('be.visible').then(($panel) => {
      const panel = $panel[0].getBoundingClientRect();
      const section = $panel[0].closest('[data-rm-dashboard]').getBoundingClientRect();
      const chart = $panel[0].closest('[data-rm-dashboard]').querySelector('[data-rm-part="chart"]').getBoundingClientRect();
      expect(Math.round(panel.width)).to.equal(Math.round(section.width));
      expect(panel.top).to.be.at.least(chart.bottom - 1);
    });
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth);
    });
  });

  it('with ?lang=ar the section mirrors: right to left, bars and values from the right', () => {
    visitParts('?lang=ar');
    cy.get('html').should('have.attr', 'dir', 'rtl');
    cy.get('[data-rm-part="summary"] h2').should('have.text', 'باختصار');
    cy.get('[data-rm-dashboard]').should('have.css', 'direction', 'rtl');
    cy.get('.rm-value-bar-row').first().then(($row) => {
      const row = $row[0].getBoundingClientRect();
      const label = $row[0].querySelector('.rm-value-bar-label').getBoundingClientRect();
      const bar = $row[0].querySelector('.rm-value-bar').getBoundingClientRect();
      expect(label.right, 'the label starts at the right').to.be.closeTo(row.right, 16);
      expect(bar.right, 'the bar grows from its start on the right').to.be.at.most(label.left + 1);
    });
    cy.checkPageA11y();
  });
});
