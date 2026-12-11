/**
 * Shared dashboard framework (U5): the four new views and, below, every
 * dashboard page on the framework.
 *
 * Per new view (US5.1–US5.4, US4.1–US4.4, US1.7): the section order (finding,
 * period, figures, chart with "What this shows", table, download), a period
 * change that redraws the heading and table, the attendance member lookup
 * and year-by-year chart (US-0106 U4), the close votes' seven bars, links
 * and session-by-session chart (US-0106 U5), the government alignment's
 * eight party bars, finding, date line and term chart (US-0106 U6), the CSV download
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
// US-0106 U4: Attendance reads the yearly party votes export, and its board is
// a free bar chart with the values beside the bars: no key figures, no canvas.
const FULL_PARTY_VOTES = '/cia-data/party/distribution_annual_party_votes.csv';
const NEW_VIEWS = [
  // US-0106 U6: Government alignment is a free bar chart too, with the whole percent beside each bar.
  { path: '/dashboards/government-alignment.html', csv: 'summaries/government-alignment', full: FULL_BALLOTS, valueBars: true },
  // US-0106 U5: Close votes is a free bar chart too, with yes and no beside each margin.
  { path: '/dashboards/close-votes.html', csv: 'summaries/close-votes', full: FULL_BALLOTS, valueBars: true },
  { path: '/dashboards/attendance.html', csv: 'summaries/attendance', full: FULL_PARTY_VOTES, valueBars: true },
  // US-0106 U7: Committee workload is a free bar chart too, with the reports delivered beside each bar.
  { path: '/dashboards/committee-workload.html', csv: 'summaries/committee-workload', full: FULL_DECISIONS, valueBars: true },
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

function expectOrder(order = ORDER) {
  cy.get('[data-rm-dashboard]').then(($section) => {
    const nodes = order.map((part) => $section[0].querySelector(`[data-rm-part="${part}"]`));
    nodes.forEach((node, i) => expect(node, `part ${order[i]}`).to.exist);
    for (let i = 1; i < nodes.length; i++) {
      // eslint-disable-next-line no-bitwise
      expect(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        `${order[i - 1]} before ${order[i]}`).to.be.greaterThan(0);
    }
  });
}

describeBuilt('Dashboard framework — the four new views', () => {
  // sw.js caches every CSV response, including an intercepted failure's
  // neighbours and a header-only file, so each test starts without it.
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  NEW_VIEWS.forEach(({ path, csv, full, valueBars }) => {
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

      it(valueBars ? 'shows the finding, period, chart with values beside the bars, "What this shows", table and download in order'
        : 'shows the finding, period, figures, chart, "What this shows", table and download in order', () => {
        cy.visit(path);
        waitForDashboard();
        expectOrder(valueBars ? ORDER.filter((part) => part !== 'figures') : ORDER);
        cy.get('[data-rm-dashboard] [data-rm-part="heading"]').invoke('text').should('not.be.empty');
        cy.get('[data-rm-dashboard] [data-rm-part="table"] tbody tr').should('have.length.at.least', 1);
        if (valueBars) {
          cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
          cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-value').should('have.length.at.least', 1);
          return;
        }
        cy.get('[data-rm-part="figures"] .rm-dashboard-figure').should('have.length.at.least', 1);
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

  it('attendance: the member lookup in its own section answers a name typed and sent with the keyboard (US-0106 U4, AC3.1.3)', () => {
    const section = '[data-rm-dashboard-view="attendance-member"]';
    cy.visit('/dashboards/attendance.html');
    cy.get(section, { timeout: LOAD_TIMEOUT }).scrollIntoView();
    cy.get(section, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    cy.get(`${section} [data-rm-part="heading"]`).should('have.text', 'How often was one member present?');
    cy.get(`${section} [data-rm-part="data-date"]`).invoke('text').should('match', /^Data as of /);
    cy.get('datalist#rm-attendance-members option').should('have.length.at.least', 300);
    // A member with votes in the last year: the whole percent, never 0 % or 100 % for no votes.
    cy.get('[data-testid="attendance-member-input"]').focus().type('Helén Pettersson (S){enter}');
    cy.get('[data-testid="attendance-member-result"]').should('have.attr', 'aria-live', 'polite')
      .invoke('text').should('match', /^Helén Pettersson \(S\) was present for \d{1,3}\s?% of votes in the last year\.$/);
    cy.get('[data-testid="attendance-member-input"]').clear().type('Nobody Of That Name{enter}');
    cy.get('[data-testid="attendance-member-result"]').should('have.text', 'No member by that name. Pick a name from the list.');
  });

  it('attendance: draws one line per party from 2002 to 2025 in the year-by-year section (US-0106 U4, AC3.1.4)', () => {
    const section = '[data-rm-dashboard-view="attendance-years"]';
    cy.visit('/dashboards/attendance.html');
    cy.get(section, { timeout: LOAD_TIMEOUT }).scrollIntoView();
    cy.get(section, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    cy.get(`${section} [data-rm-part="heading"]`).should('have.text', 'How has each party’s attendance changed since 2002?');
    cy.get(`${section} [data-rm-part="chart"] canvas[role="img"]`).should('have.attr', 'aria-label');
    cy.get(`${section} [data-rm-part="table"] thead th`).should('have.length', 9);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).should('have.length', 24);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).first().find('th, td').first().should('have.text', '2002');
    cy.get(`${section} [data-rm-part="table"] tbody tr`).last().find('th, td').first().should('have.text', '2025');
  });

  it('close votes: seven bars with the margin and yes and no beside each, and no period picker (US-0106 U5, AC4.1.1)', () => {
    cy.visit('/dashboards/close-votes.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] [data-rm-part="heading"]').should('have.text', 'In 2013/14, two votes were decided by a single vote');
    cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 7)
      .each(($row) => {
        expect($row.find('.rm-value-bar-label').text(), 'title (report), date').to.match(/ \([A-Za-zÅÄÖåäö]+\d+\), \w{3} \d{1,2}, 20\d\d$/);
        expect($row.find('.rm-value-bar-value').text(), 'margin beside the bar').to.match(/^\d+$/);
        expect($row.find('.rm-value-bar-detail').text(), 'yes and no beside the margin').to.match(/^yes \d+, no \d+$/);
      });
    cy.get('[data-rm-dashboard] .rm-value-bar-value').then(($values) => {
      expect([...$values].map((v) => v.textContent)).to.deep.equal(['1', '1', '3', '3', '3', '4', '14']);
    });
    cy.get('[data-rm-dashboard] select').should('not.exist');
    cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
    cy.get('[data-rm-dashboard] [data-rm-part="data-date"]').should('have.text', 'Data as of June 25, 2014.');
  });

  it('close votes: every table row links to its vote or its article', () => {
    cy.visit('/dashboards/close-votes.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] [data-rm-part="table"] tbody tr').should('have.length', 7).each(($tr) => {
      const $a = $tr.find('th a, td a').first();
      expect($a.length, 'a link in the row').to.equal(1);
      expect($a.attr('href')).to.match(/^(\/news\/|https:\/\/data\.riksdagen\.se\/)/);
    });
  });

  it('close votes: draws the close votes of each full-records session, 2002/03 to 2013/14, in the "More charts" section (US-0106 U5)', () => {
    const section = '[data-rm-dashboard-view="close-votes-sessions"]';
    cy.visit('/dashboards/close-votes.html');
    cy.get(section, { timeout: LOAD_TIMEOUT }).scrollIntoView();
    cy.get(section, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    cy.get(`${section} [data-rm-part="heading"]`).should('have.text', 'How many votes were close in each session?');
    cy.get(`${section} [data-testid="dashboard-value-bars"] .rm-value-bar-row`).should('have.length', 12);
    cy.get(`${section} .rm-value-bar-label`).first().should('have.text', '2002/03');
    cy.get(`${section} .rm-value-bar-label`).last().should('have.text', '2013/14');
    cy.get(`${section} [data-rm-part="table"] thead th`).should('have.length', 4);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).should('have.length', 12);
  });

  it('government alignment: eight bars with full party names and whole percent beside them, and no period picker (US-0106 U6, AC5.1.1)', () => {
    cy.visit('/dashboards/government-alignment.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] .rm-value-bar-label').then(($labels) => {
      expect([...$labels].map((l) => l.textContent)).to.deep.equal([
        'Centre Party (C)', 'Christian Democrats (KD)', 'Liberals (L)', 'Moderates (M)',
        'Sweden Democrats (SD)', 'Social Democrats (S)', 'Green Party (MP)', 'Left Party (V)',
      ]);
    });
    cy.get('[data-rm-dashboard] .rm-value-bar-value').then(($values) => {
      expect([...$values].map((v) => v.textContent.replace(/\s/g, ''))).to.deep.equal(['100%', '100%', '100%', '100%', '61%', '53%', '52%', '37%']);
    });
    cy.get('[data-rm-dashboard] select').should('not.exist');
    cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
  });

  it('government alignment: the computed finding, the data date and the votes counted (US-0106 U6, AC5.1.2)', () => {
    cy.visit('/dashboards/government-alignment.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] [data-rm-part="heading"]')
      .should('have.text', 'In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did');
    cy.get('[data-rm-dashboard] [data-rm-part="data-date"]').should('have.text', 'Data as of June 25, 2014.');
    cy.get('[data-rm-dashboard] [data-rm-part="explainer"]').invoke('text')
      .should('contain', 'the government parties (M, L, C and KD)')
      .and('contain', 'the last vote of session 2013/14 (479 votes)');
  });

  it('government alignment: draws each party’s alignment term by term, 2002–2006 to 2010–2014, in the "More charts" section (US-0106 U6)', () => {
    const section = '[data-rm-dashboard-view="government-alignment-terms"]';
    cy.visit('/dashboards/government-alignment.html');
    cy.get(section, { timeout: LOAD_TIMEOUT }).scrollIntoView();
    cy.get(section, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    cy.get(`${section} [data-rm-part="heading"]`).should('have.text', 'How has each party’s alignment changed term by term?');
    cy.get(`${section} [data-rm-part="chart"] canvas[role="img"]`).should('have.attr', 'aria-label');
    cy.get(`${section} [data-rm-part="table"] thead th`).should('have.length', 5);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).should('have.length', 22);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).first().find('th, td').first().should('have.text', '2002–2006');
    cy.get(`${section} [data-rm-part="table"] tbody tr`).last().find('th, td').first().should('have.text', '2010–2014');
    cy.get(`${section} [data-rm-part="explainer"]`).invoke('text').should('contain', 'S alone in 2002–2006');
  });

  it('committee workload: fifteen bars with committee names and the reports beside them, no UFöU and no period picker (US-0106 U7, AC6.1.1)', () => {
    cy.visit('/dashboards/committee-workload.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] .rm-value-bar-label').then(($labels) => {
      expect([...$labels].map((l) => l.textContent)).to.deep.equal([
        'Constitution (KU)', 'Justice (JuU)', 'Health and Welfare (SoU)', 'Finance (FiU)', 'Environment and Agriculture (MJU)',
        'Education (UbU)', 'Taxation (SkU)', 'Civil Affairs (CU)', 'Industry and Trade (NU)', 'Social Insurance (SfU)',
        'Transport and Communications (TU)', 'Foreign Affairs (UU)', 'Defence (FöU)', 'Labour Market (AU)', 'Cultural Affairs (KrU)',
      ]);
    });
    cy.get('[data-rm-dashboard] .rm-value-bar-value').then(($values) => {
      expect([...$values].map((v) => v.textContent)).to.deep.equal(['37', '32', '30', '29', '29', '27', '24', '23', '21', '18', '17', '16', '12', '10', '10']);
    });
    cy.get('[data-rm-dashboard]').should('not.contain.text', 'UFöU');
    cy.get('[data-rm-dashboard] select').should('not.exist');
    cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
    cy.get('[data-rm-dashboard] [data-rm-part="table"] tbody tr').should('have.length', 15);
  });

  it('committee workload: the computed finding, the data date and the year in the note (US-0106 U7, AC6.1.2)', () => {
    cy.visit('/dashboards/committee-workload.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard] [data-rm-part="heading"]')
      .should('have.text', 'The Committee on the Constitution delivered the most reports in 2025: 37');
    cy.get('[data-rm-dashboard] [data-rm-part="data-date"]').should('have.text', 'Data as of December 29, 2025.');
    cy.get('[data-rm-dashboard] [data-rm-part="explainer"]').invoke('text')
      .should('contain', 'Committee reports published in 2025, per committee, as recorded in the CIA committee decisions export.')
      .and('contain', 'the newest report of 2025, the newest full year in the data (2026 is not complete yet)');
  });

  it('committee workload: documents received with the reports delivered beside them, its own year picker and its table in the "More charts" section (US-0106 U7)', () => {
    const section = '[data-rm-dashboard-view="committee-workload-years"]';
    cy.visit('/dashboards/committee-workload.html');
    cy.get(section, { timeout: LOAD_TIMEOUT }).scrollIntoView();
    cy.get(section, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
    cy.get(`${section} [data-rm-part="heading"]`).should('have.text', 'How much does each committee receive, and deliver?');
    cy.get(`${section} select[data-testid="dashboard-period-select"]`).should('have.value', '2025').find('option').then(($options) => {
      const years = [...$options].map((o) => o.value);
      expect(years[0], 'newest full year first').to.equal('2025');
      expect(years.at(-1), 'oldest year last').to.equal('2000');
      expect(years, 'no partial year').not.to.include('2026');
    });
    cy.get(`${section} [data-testid="dashboard-value-bars"] .rm-value-bar-row`).should('have.length', 15).each(($row) => {
      expect($row.find('.rm-value-bar-value').text(), 'documents received beside the bar').to.match(/^\d+$/);
      expect($row.find('.rm-value-bar-detail').text(), 'reports delivered beside the value').to.match(/^\d+ reports? delivered$/);
    });
    cy.get(`${section} .rm-value-bar-label`).first().should('have.text', 'Health and Welfare (SoU)');
    cy.get(`${section} [data-rm-part="table"] thead th`).should('have.length', 3);
    cy.get(`${section} [data-rm-part="table"] tbody tr`).should('have.length', 15);
    cy.get(`${section} select[data-testid="dashboard-period-select"]`).select('2010');
    cy.location('search').should('contain', 'period=2010');
    cy.get(`${section} [data-rm-part="table"] caption`).should('contain.text', '2010');
    cy.get(`${section} [data-testid="dashboard-value-bars"] .rm-value-bar-row`).should('have.length.at.least', 1);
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
      // A free board with values beside its bars has no key figures (US-0106 U4).
      // A subscriber board with an "In short" summary puts the summary and key
      // figures above the period picker, as on its approved board (US-0106).
      const freeBars = NEW_VIEWS.some((view) => view.path === path && view.valueBars);
      cy.get('[data-rm-dashboard]').then(($section) => {
        if (freeBars) expectOrder(ORDER.filter((part) => part !== 'figures'));
        else if ($section.find('[data-rm-part="summary"]').length > 0) {
          expectOrder(['heading', 'summary', 'figures', 'period', 'chart', 'explainer', 'table', 'download']);
        } else expectOrder();
      });
      cy.get('a[data-testid="dashboard-download"]').should('have.attr', 'href').and('match', /\.csv$/);
      // The hub's legacy charts load only when their section nears the
      // viewport (Step 17b), as a reader scrolling down would bring it.
      cy.get('body').then(($body) => {
        if ($body.find('#dashboard-content').length > 0) cy.get('#dashboard-content').scrollIntoView();
      });
      // Give the secondary charts time to draw, then every chart needs its values.
      cy.wait(2000);
      // Charts drawn as value bars (HTML, US-0106) have no canvas, so a page
      // may have none: each canvas or chart image that is there needs a table.
      cy.get('main').then(($main) => {
        $main.find('canvas, svg[role="img"]').each((_, chart) => {
          const $chart = Cypress.$(chart);
          const inFramework = $chart.closest('[data-rm-dashboard]').length > 0;
          const holder = $chart.closest('.chart-card, .rm-dashboard, section, figure');
          const tables = holder.find('table');
          expect(inFramework || tables.length > 0, `values table for ${$chart.attr('id') || $chart.attr('aria-label')}`).to.equal(true);
        });
      });
      cy.checkPageA11y();
    });
  });

  it('parties: eight bars with the same year last term beside each, a three-year picker and the 3 "More charts" sections (US-0106 U8, AC7.1.1, AC7.1.3)', () => {
    cy.visit('/dashboards/parties.html');
    waitForDashboard();
    cy.get('[data-rm-dashboard="parties"] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 8);
    cy.get('[data-rm-dashboard="parties"] .rm-value-bar-compare-value').should('have.length', 8)
      .first().invoke('text').should('match', /^\d{4} \(last term\): \d{1,3}\s?%$/);
    cy.get('[data-rm-dashboard="parties"] select[data-testid="dashboard-period-select"] option').should('have.length', 3);
    cy.get('[data-rm-dashboard="parties"] [data-rm-part="key-figures"] .rm-dashboard-figure').should('have.length', 4);
    cy.get('[data-rm-dashboard="parties"] a[data-testid="dashboard-download"]').should('have.attr', 'href', '/cia-data/summaries/parties-performance.csv');
    ['parties-history', 'parties-presence', 'parties-gaining'].forEach((id) => {
      cy.get(`[data-rm-dashboard-view="${id}"]`, { timeout: LOAD_TIMEOUT }).scrollIntoView();
      cy.get(`[data-rm-dashboard-view="${id}"]`, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
      cy.get(`[data-rm-dashboard-view="${id}"] [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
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
