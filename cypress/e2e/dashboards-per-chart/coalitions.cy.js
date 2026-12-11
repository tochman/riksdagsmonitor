/**
 * The Coalitions dashboard as its board draws it (US-0106 U9, US8.1,
 * AC8.1.1–AC8.1.3), against `vite preview` after a build:
 *
 *  - a free visitor sees the locked view only: the description and what
 *    subscribers get, and none of the subscriber parts;
 *  - a subscriber sees the summary, the four key figures and the ten pair
 *    bars, with no period picker (the pairs export adds up all years);
 *  - a pair with splits in the newest session with vote-by-vote records,
 *    opened by keyboard, lists its votes, each linked to the vote; an
 *    Alliance pair, which never split there, shows the empty state with its
 *    reason;
 *  - the 2 "More charts" views, each with its question title and chart;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, the Arabic page right to left, and no page scroll at 360 px.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/coalitions.html';
const MAIN = '[data-rm-dashboard="coalitions"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const PAIR_COUNT = 10;
/** The closest pair, KD and M: an Alliance pair with no split in 2013/14. */
const ALLIANCE_BAR = 0;
/** MP and S, the closest pair on the left, with 147 splits in 2013/14. */
const SPLIT_BAR = 6;
const MORE_VIEWS = [
  { id: 'coalitions-pairs', title: 'Which parties vote alike, in every pair?', csv: 'coalitions-pairs' },
  { id: 'coalitions-blocs', title: 'Which blocs hold together?', csv: 'coalitions-blocs' },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` or at `query` when given, and wait for the main view. */
function visitCoalitions({ theme, query = '' } = {}) {
  if (theme || query) {
    cy.stubSubscriber();
    cy.visit(`${PATH}${query}`, theme ? { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) } : undefined);
  } else {
    // visitDashboard also tracks network activity, which assertNoConsoleErrors waits on.
    cy.visitDashboard(PATH, 'coalitions-framework');
  }
  waitForSection(MAIN);
}

/** Wait until every "More charts" view has loaded. */
function waitForMoreCharts() {
  MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
}

/** Open the drill-down of bar `index` and wait for its votes or its empty state. */
function openBar(index) {
  cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(index).scrollIntoView().click();
  cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
}

describe('Coalitions dashboard (US8.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('shows a free visitor the locked view only, with what subscribers get on Coalitions (AC8.1.2)', () => {
    cy.visit(PATH);
    cy.get('[data-rm-gate-offer]', { timeout: LOAD_TIMEOUT }).should('be.visible');
    cy.get('[data-rm-dashboard-summary]').should('have.text', 'Which parties vote alike, and how often.');
    cy.get('[data-rm-gate-offer] ul[data-rm-gate-parts] > li').should('have.length', 4);
    cy.get('[data-rm-gate-offer] [data-rm-gate-part="drill"] span')
      .should('have.text', 'The votes where a pair split, each linked to the vote.');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-testid="dashboard-bar"]').should('not.exist');
    cy.get('[data-rm-part="summary"], [data-rm-part="key-figures"], [data-rm-part="drill"]').should('not.exist');
  });

  it('shows a subscriber the summary, four key figures and ten pair bars, with no period picker (AC8.1.1)', () => {
    visitCoalitions();
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('match', /voted the same way in \d+\s?% of votes/);
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', PAIR_COUNT);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'KD and M');
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', PAIR_COUNT);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).should('not.exist');
    cy.get(`${MAIN} .rm-value-bar-compare`).should('not.exist');
    cy.get(`${MAIN} a[data-testid="dashboard-download"]`).should('have.attr', 'href', '/cia-data/summaries/coalitions-pairs.csv');
    cy.assertNoConsoleErrors();
  });

  it('opens a pair’s splits by keyboard, each vote linked to the Riksdag, and links every split (AC8.1.1)', () => {
    visitCoalitions();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(SPLIT_BAR).invoke('text').should('contain', 'MP and S');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(SPLIT_BAR).focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(SPLIT_BAR).should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"] h3`).invoke('text').should('contain', '2013/14');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length', 5);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li a`).should('have.length', 5)
      .first().invoke('attr', 'href').should('match', /^https:\/\/data\.riksdagen\.se\//);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /MP (yes|no), S (yes|no)/);
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`).should('have.attr', 'href', '/cia-data/summaries/coalitions-splits.csv');
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  it('gives an Alliance pair, which never split in 2013/14, the empty state with its reason (AC8.1.1)', () => {
    visitCoalitions();
    openBar(ALLIANCE_BAR);
    cy.get(`${MAIN} [data-rm-part="drill"] .rm-drill-empty`).should('be.visible');
    cy.get(`${MAIN} [data-rm-part="drill"] .rm-drill-why`).invoke('text')
      .should('match', /They voted the same way in all \d+ votes of 2013\/14\./)
      .and('match', /Their newest split in the records was on /);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('not.exist');
  });

  MORE_VIEWS.forEach(({ id, title, csv }) => {
    it(`draws the "More charts" view "${title}" with its chart and values table (AC8.1.3)`, () => {
      visitCoalitions();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"]`).should('exist');
      cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length.at.least', 1);
      cy.get(`${view} a[data-testid="dashboard-download"]`).invoke('attr', 'href').then((href) => {
        expect(href).to.equal(`/cia-data/summaries/${csv}.csv`);
        cy.request({ url: href, method: 'HEAD' }).its('status').should('eq', 200);
      });
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitCoalitions({ theme });
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForMoreCharts();
      openBar(SPLIT_BAR);
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('draws the Arabic page right to left with no WCAG 2.1 AA violations', () => {
    visitCoalitions({ query: '?lang=ar' });
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    cy.get('main h1.rm-dashboard-name').invoke('text').should('not.equal', 'Coalitions');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', PAIR_COUNT);
    waitForMoreCharts();
    cy.checkPageA11y();
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitCoalitions();
    waitForMoreCharts();
    openBar(SPLIT_BAR);
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
