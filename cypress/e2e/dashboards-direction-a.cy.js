/**
 * @file cypress/e2e/dashboards-direction-a.cy.js
 * @description The rendered Direction A dashboards (US-0405 U5, US1.8
 * AC1.8.1, AC1.8.2, ADR-002, NFR2): the hub, a free dashboard (attendance),
 * a subscriber dashboard (parties) and the politician dashboard, at 360 and
 * 1600 px, in the light and dark themes:
 *
 *  - Source Serif 4 for headings and Public Sans for text, every section on
 *    the page edges, and no banner image;
 *  - the hub table ruled at 1600 px and stacked with labels at 360 px, the
 *    lock marking subscriber rows, and nothing scrolling sideways;
 *  - the free dashboard draws its charts with no status request, and so
 *    does Close votes, with its seven bars and no axe issue (US-0106 U5),
 *    and Government alignment, with its eight party bars (US-0106 U6),
 *    and Committee workload, with its fifteen committee bars (US-0106 U7);
 *  - signed out, parties shows "For subscribers" with Subscribe, Sign in and
 *    the free links; subscribed, it draws its charts and its CSV download
 *    answers;
 *  - back from sign-in with a cached "signed out", the dashboard shows;
 *  - axe finds no WCAG 2.1 AA issue (contrast, tables, landmarks).
 *
 * Runs against `vite preview`. `/api/*` is stubbed. The chart CSVs are
 * served from the repository's own `cia-data/` (the files the build's
 * postbuild step copies into `dist/`), read once per run, so neither a full
 * build nor the network is needed.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';
const ACCESS_CACHE_KEY = 'rm.access.v1';
const WIDTHS = [360, 1600];
const THEMES = ['light', 'dark'];
const LOAD_TIMEOUT = 60000;

const PAGES = {
  hub: '/dashboard/index.html',
  attendance: '/dashboards/attendance.html',
  parties: '/dashboards/parties.html',
  politician: '/politician-dashboard.html',
};

// US-0106 U5: the free Close votes board, checked on its own (not one of the four page kinds).
const CLOSE_VOTES = '/dashboards/close-votes.html';
// US-0106 U6: the free Government alignment board, likewise.
const GOVERNMENT_ALIGNMENT = '/dashboards/government-alignment.html';
// US-0106 U7: the free Committee workload board, likewise.
const COMMITTEE_WORKLOAD = '/dashboards/committee-workload.html';

const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T12:00:00.000Z', cancelAtPeriodEnd: false, message: null };
const SIGNED_OUT = { available: true, signedIn: false, active: false };

const SERIF = /^["']?Source Serif 4/;
const SANS = /^["']?Public Sans/;

/** Set the computer's colour-scheme setting too, so it agrees with the stored choice (Chromium only). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** The CIA CSVs these four pages read, as paths under `cia-data/` (the `after` hook lists any other). */
const CIA_FILES = [
  'summaries/attendance.csv',
  'summaries/attendance-members.csv',
  'summaries/close-votes.csv',
  'summaries/close-votes-sessions.csv',
  'summaries/government-alignment.csv',
  'summaries/government-alignment-terms.csv',
  'summaries/committee-workload.csv',
  'view_riksdagen_party_summary_sample.csv',
  'party/distribution_party_performance.csv',
  'party/distribution_party_effectiveness_trends.csv',
  'party/distribution_party_momentum.csv',
  'party/distribution_coalition_alignment.csv',
  'voting/distribution_annual_party_votes.csv',
  'politician/view_politician_risk_summary_sample.csv',
  'politician/view_riksdagen_politician_influence_metrics_sample.csv',
  'politician/view_politician_behavioral_trends_sample.csv',
  'politician/distribution_experience_levels.csv',
];

/** Their contents, read once per run; and any CSV a page asked for that is not listed. */
const CIA_DATA = new Map();
const UNSERVED = new Set();

function loadCiaData() {
  CIA_FILES.filter((file) => !CIA_DATA.has(file)).forEach((file) => {
    cy.readFile(`cia-data/${file}`, 'utf8', { log: false }).then((text) => CIA_DATA.set(file, text));
  });
}

/** Answer every CIA CSV request (local, or the GitHub fallback by file name) from the repository's `cia-data/`. */
function serveCiaData() {
  const reply = (req, path) => {
    const key = CIA_DATA.has(path) ? path : [...CIA_DATA.keys()].find((file) => file.endsWith(`/${path}`));
    if (key === undefined) {
      UNSERVED.add(path);
      req.reply({ statusCode: 404, body: '' });
      return;
    }
    req.reply({ statusCode: 200, body: CIA_DATA.get(key), headers: { 'content-type': 'text/csv; charset=utf-8' } });
  };
  cy.intercept({ method: 'GET', pathname: /^\/cia-data\/.+\.csv$/ }, (req) => reply(req, new URL(req.url).pathname.replace(/^\/cia-data\//, '')));
  cy.intercept({ method: 'GET', url: /raw\.githubusercontent\.com\/.+\.csv/ }, (req) => reply(req, new URL(req.url).pathname.split('/').pop()));
}

/** Stub the account calls; `subscribed` picks the answers. The status request is aliased `@status`. */
function stubAccount(subscribed) {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: subscribed } });
  cy.intercept('GET', '/api/subscription-status', { statusCode: 200, body: subscribed ? ACTIVE : SIGNED_OUT }).as('status');
}

/** Visit `path` in `theme` with clean storage, after `prepare(win)`. Stubs must be set before. */
function visit(path, theme, prepare) {
  emulateScheme(theme);
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      win.localStorage.setItem(THEME_KEY, theme);
      if (prepare) prepare(win);
    },
  });
  cy.get('html').should('have.attr', 'data-theme', theme);
  cy.get('main').should('exist');
}

/** Wait until the framework section has finished loading. */
function waitForDashboard() {
  cy.get('[data-rm-dashboard]', { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get('[data-rm-dashboard]', { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Wait until every "More charts" section has finished loading (US-0106 U4: Attendance has 2). */
function waitForMoreCharts() {
  cy.get('[data-rm-dashboard-view]', { timeout: LOAD_TIMEOUT }).should('have.length.at.least', 1)
    .each(($view) => cy.wrap($view).should('not.have.attr', 'aria-busy'));
}

/** The framework's chart has drawn: its canvas carries a description and has a size. */
function expectChartDrawn() {
  cy.get('[data-rm-dashboard] [data-rm-part="chart"] canvas[role="img"]', { timeout: LOAD_TIMEOUT })
    .should(($canvas) => {
      expect($canvas[0].getAttribute('aria-label'), 'chart description').to.match(/\S/);
      expect($canvas[0].width, 'canvas width').to.be.greaterThan(0);
    });
}

const font = (el) => el.ownerDocument.defaultView.getComputedStyle(el).fontFamily;
const isShown = (el) => el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden';

/** The content-box start edge of an element (left in left to right). */
function contentLeft(el) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  return el.getBoundingClientRect().left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
}

/** Visit each page kind, subscribed, and run `check` on each document. */
function eachPage(theme, check) {
  Object.entries(PAGES).forEach(([name, path]) => {
    stubAccount(true);
    visit(path, theme);
    if (name !== 'hub') cy.get('main h1').should('be.visible');
    cy.document().then((doc) => check(doc, name));
  });
}

beforeEach(() => {
  cy.clearOfflineCache();
  loadCiaData();
  serveCiaData();
});

afterEach(() => {
  emulateScheme('');
});

after(() => {
  // Every CSV the pages asked for came from the repository, so a chart that
  // draws drew real data, and a missing file would show here by name.
  expect([...UNSERVED].sort(), 'CSV requests not served from cia-data/').to.deep.equal([]);
});

describe('Direction A dashboards (US-0405 U5)', () => {
  WIDTHS.forEach((width) => {
    THEMES.forEach((theme) => {
      context(`${width} px, ${theme}`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('sets headings in Source Serif 4 and text in Public Sans, with every section on the page edges and no banner (AC1.8.1, AC1.8.2)', () => {
          eachPage(theme, (doc, name) => {
            const main = doc.querySelector('main.rm-page');
            expect(main, `${name} main.rm-page`).not.to.equal(null);
            const h1s = [...doc.querySelectorAll('h1')];
            expect(h1s, `${name} h1`).to.have.length(1);
            expect(font(h1s[0]), `${name} h1`).to.match(SERIF);
            expect(font(main.querySelector('.rm-dashboard-summary, .rm-hub-intro')), `${name} text`).to.match(SANS);
            expect(doc.querySelectorAll('.hero-banner, img[src*="banner"], source[srcset*="banner"]'), `${name} banner`).to.have.length(0);
            const edge = contentLeft(main);
            [...main.children].filter(isShown).forEach((child) => {
              expect(Math.abs(child.getBoundingClientRect().left - edge), `${name} ${child.tagName}.${child.className}`).to.be.at.most(1);
            });
          });
        });

        it('shows the hub as one ruled table, stacked with labels on a phone, the lock on subscriber rows, with no sideways scroll (AC1.8.1)', () => {
          stubAccount(false);
          visit(PAGES.hub, theme);
          cy.get('[data-testid="dashboard-hub-table"]').should('be.visible');
          cy.document().then((doc) => {
            const win = doc.defaultView;
            const table = doc.querySelector('[data-testid="dashboard-hub-table"]');
            const rows = [...table.querySelectorAll('tbody tr')];
            expect(rows, 'rows').to.have.length(14);
            expect(win.getComputedStyle(table).borderTopWidth, 'top rule').to.equal('4px');
            const thead = table.querySelector('thead');
            const firstCell = rows[0].querySelector('td');
            if (width < 600) {
              expect(thead.getBoundingClientRect().height, 'header row hidden visually').to.be.at.most(1);
              expect(win.getComputedStyle(firstCell).display, 'stacked cell').to.equal('grid');
              expect(win.getComputedStyle(firstCell, '::before').content, 'label from data-label').to.equal(`"${firstCell.getAttribute('data-label')}"`);
            } else {
              expect(thead.getBoundingClientRect().height, 'header row shown').to.be.greaterThan(20);
              expect(win.getComputedStyle(firstCell).display, 'table cell').to.equal('table-cell');
            }
            rows.forEach((row) => {
              const access = row.querySelector('td[data-rm-access]');
              const subscribers = access.textContent.trim() === 'Subscribers';
              const lock = access.querySelector('svg');
              expect(Boolean(lock && isShown(lock)), `${row.getAttribute('data-rm-dashboard-slug')} lock`).to.equal(subscribers);
            });
            expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
          });
        });

        it('draws the free dashboard with no status request: 8 bars with values beside them, no period picker, and the year-by-year chart (ADR-002, US-0106 U4)', () => {
          stubAccount(false);
          visit(PAGES.attendance, theme);
          waitForDashboard();
          waitForMoreCharts();
          cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 8)
            .each(($row) => {
              expect($row.find('.rm-value-bar-label').text(), 'party').to.match(/\([A-Z]{1,2}\)$/);
              expect($row.find('.rm-value-bar-value').text(), 'value beside the bar').to.match(/^\d{2}\s?%$/);
            });
          cy.get('[data-rm-dashboard] select').should('not.exist');
          cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
          cy.get('[data-rm-dashboard-view="attendance-years"] [data-rm-part="chart"] canvas[role="img"]')
            .should(($canvas) => expect($canvas[0].width, 'year-by-year canvas width').to.be.greaterThan(0));
          cy.get('[data-testid="attendance-member-input"]').should('be.visible');
          cy.get('@status.all').should('have.length', 0);
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);
        });

        it('draws Close votes free: 7 bars with the margin and yes and no beside them, no period picker, the sessions chart, no sideways scroll and no axe issue (US-0106 U5)', () => {
          stubAccount(false);
          visit(CLOSE_VOTES, theme);
          waitForDashboard();
          waitForMoreCharts();
          cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 7)
            .each(($row) => {
              expect($row.find('.rm-value-bar-value').text(), 'margin beside the bar').to.match(/^\d+$/);
              expect($row.find('.rm-value-bar-detail').text(), 'yes and no beside the margin').to.match(/^yes \d+, no \d+$/);
            });
          cy.get('[data-rm-dashboard] select').should('not.exist');
          cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
          cy.get('[data-rm-dashboard-view="close-votes-sessions"] [data-testid="dashboard-value-bars"] .rm-value-bar-row')
            .should('have.length', 12);
          cy.get('@status.all').should('have.length', 0);
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);
          cy.checkPageA11y();
        });

        it('draws Government alignment free: 8 party bars with the whole percent beside them, no period picker, the finding, the term chart, no sideways scroll and no axe issue (US-0106 U6)', () => {
          stubAccount(false);
          visit(GOVERNMENT_ALIGNMENT, theme);
          waitForDashboard();
          waitForMoreCharts();
          cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 8)
            .each(($row) => {
              expect($row.find('.rm-value-bar-label').text(), 'party').to.match(/\([A-Z]{1,2}\)$/);
              expect($row.find('.rm-value-bar-value').text(), 'value beside the bar').to.match(/^\d{2,3}\s?%$/);
            });
          cy.get('[data-rm-dashboard] [data-rm-part="heading"]')
            .should('have.text', 'In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did');
          cy.get('[data-rm-dashboard] [data-rm-part="data-date"]').should('have.text', 'Data as of June 25, 2014.');
          cy.get('[data-rm-dashboard] select').should('not.exist');
          cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
          cy.get('[data-rm-dashboard-view="government-alignment-terms"] [data-rm-part="chart"] canvas[role="img"]')
            .should(($canvas) => expect($canvas[0].width, 'term chart canvas width').to.be.greaterThan(0));
          cy.get('[data-rm-dashboard-view="government-alignment-terms"] [data-rm-part="table"] tbody tr').should('have.length', 22);
          cy.get('@status.all').should('have.length', 0);
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);
          cy.checkPageA11y();
        });

        it('draws Committee workload free: 15 committee bars with the reports beside them, no UFöU, no period picker, the finding and date, the "More charts" bars with their year picker, no sideways scroll and no axe issue (US-0106 U7)', () => {
          stubAccount(false);
          visit(COMMITTEE_WORKLOAD, theme);
          waitForDashboard();
          waitForMoreCharts();
          cy.get('[data-rm-dashboard] [data-testid="dashboard-value-bars"] .rm-value-bar-row').should('have.length', 15)
            .each(($row) => {
              expect($row.find('.rm-value-bar-label').text(), 'committee').to.match(/\((AU|CU|FiU|FöU|JuU|KrU|KU|MJU|NU|SfU|SkU|SoU|TU|UbU|UU)\)$/);
              expect($row.find('.rm-value-bar-value').text(), 'reports beside the bar').to.match(/^\d+$/);
            });
          cy.get('[data-rm-dashboard]').should('not.contain.text', 'UFöU');
          cy.get('[data-rm-dashboard] [data-rm-part="heading"]')
            .should('have.text', 'The Committee on the Constitution delivered the most reports in 2025: 37');
          cy.get('[data-rm-dashboard] [data-rm-part="data-date"]').should('have.text', 'Data as of December 29, 2025.');
          cy.get('[data-rm-dashboard] select').should('not.exist');
          cy.get('[data-rm-dashboard] [data-rm-part="figures"]').should('not.exist');
          cy.get('[data-rm-dashboard-view="committee-workload-years"] select[data-testid="dashboard-period-select"]').should('have.value', '2025');
          cy.get('[data-rm-dashboard-view="committee-workload-years"] [data-testid="dashboard-value-bars"] .rm-value-bar-detail')
            .should('have.length', 15);
          cy.get('[data-rm-dashboard-view="committee-workload-years"] [data-rm-part="table"] tbody tr').should('have.length', 15);
          cy.get('@status.all').should('have.length', 0);
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);
          cy.checkPageA11y();
        });

        it('signed out, shows "For subscribers" on parties; subscribed, draws its charts and its CSV download answers (ADR-002)', () => {
          stubAccount(false);
          visit(PAGES.parties, theme);
          cy.get('[data-rm-gate-notice]').should('be.visible').and('contain.text', 'For subscribers');
          cy.get('[data-testid="dashboard-gate-subscribe-link"]').should('be.visible');
          cy.get('[data-testid="dashboard-gate-sign-in-link"]').should('be.visible');
          cy.get('[data-testid="dashboard-gate-free-link"]').should('have.length', 4);
          cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
          cy.get('[data-rm-gate-offer]').should('be.visible');
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);

          stubAccount(true);
          visit(PAGES.parties, theme);
          cy.get('[data-rm-gate-dashboard]').should('be.visible');
          cy.get('[data-rm-gate-notice]').should('not.be.visible');
          waitForDashboard();
          expectChartDrawn();
          cy.get('a[data-testid="dashboard-download"]', { timeout: LOAD_TIMEOUT }).should('have.attr', 'download');
          cy.get('a[data-testid="dashboard-download"]').invoke('attr', 'href').then((href) => {
            expect(href).to.match(/\.csv$/);
            cy.window().then((win) => win.fetch(href).then((res) => res.status)).should('equal', 200);
          });
          cy.document().its('documentElement.scrollWidth').should('be.at.most', width);
        });

        it('back from sign-in with a cached "signed out", shows the dashboard and not the notice (U6 review finding)', () => {
          stubAccount(true);
          visit(`${PAGES.politician}?rm-gate=signed-in`, theme, (win) => {
            win.sessionStorage.setItem(ACCESS_CACHE_KEY, JSON.stringify({ result: 'signed-out', at: Date.now() }));
          });
          cy.wait('@status');
          cy.get('[data-rm-gate-dashboard]').should('be.visible');
          cy.get('[data-rm-gate-notice]').should('not.be.visible');
          cy.focused().should('have.attr', 'data-rm-gate-heading');
          cy.location('search').should('equal', '');
        });

        it('has no WCAG 2.1 AA issue for axe, contrast, tables and landmarks included (NFR2)', () => {
          eachPage(theme, (_doc, name) => {
            if (name !== 'hub') waitForDashboard();
            if (name === 'attendance') waitForMoreCharts();
            cy.checkPageA11y();
          });
        });
      });
    });
  });
});
