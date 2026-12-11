/**
 * The Parties dashboard as its board draws it (US-0106 U8, US7.1,
 * AC7.1.1–AC7.1.4), against `vite preview` after a build:
 *
 *  - a free visitor sees the locked view only: the description and what
 *    subscribers get, and none of the subscriber parts;
 *  - a subscriber sees the summary, the four key figures, the eight party
 *    bars each with its thin bar for the same year last term, and the year
 *    picker;
 *  - a party's drill-down opened by keyboard lists the members who voted
 *    against the party line, each linked to their profile, or marked as a
 *    former member with no profile (US-0106 U12, AC11.2.5);
 *  - the 3 "More charts" views, each with its question title and chart;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, the Arabic page right to left, and no page scroll at 360 px.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/parties.html';
const MAIN = '[data-rm-dashboard="parties"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
const COMPARE_YEARS = 4;
const PARTY_COUNT = 8;
const MORE_VIEWS = [
  { id: 'parties-history', title: 'How has each party done since 2002?', csv: 'parties-performance' },
  { id: 'parties-presence', title: 'How often is each party present?', csv: 'attendance' },
  { id: 'parties-gaining', title: 'Who is gaining ground?', csv: 'parties-performance' },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` or at `query` when given, and wait for the main view. */
function visitParties({ theme, query = '' } = {}) {
  if (theme || query) {
    cy.stubSubscriber();
    cy.visit(`${PATH}${query}`, theme ? { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) } : undefined);
  } else {
    // visitDashboard also tracks network activity, which assertNoConsoleErrors waits on.
    cy.visitDashboard(PATH, 'parties-framework');
  }
  waitForSection(MAIN);
}

/** Wait until every "More charts" view has loaded. */
function waitForMoreCharts() {
  MORE_VIEWS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
}

describe('Parties dashboard (US7.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('shows a free visitor the locked view only, with what subscribers get on Parties (AC7.1.2)', () => {
    cy.visit(PATH);
    cy.get('[data-rm-gate-offer]', { timeout: LOAD_TIMEOUT }).should('be.visible');
    cy.get('[data-rm-dashboard-summary]').should('have.text', 'How each party has voted and won votes, this term and the last.');
    cy.get('[data-rm-gate-offer] ul[data-rm-gate-parts] > li').should('have.length', 4);
    cy.get('[data-rm-gate-offer] [data-rm-gate-part="comparison"] span')
      .should('have.text', 'Each party’s share of votes won, this year against the same year last term.');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-testid="dashboard-bar"]').should('not.exist');
    cy.get('[data-rm-part="summary"], [data-rm-part="key-figures"], [data-rm-part="drill"]').should('not.exist');
  });

  it('shows a subscriber the summary, four key figures and eight bars with the same year last term (AC7.1.1)', () => {
    visitParties();
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text').should('match', /on the winning side of .+ of votes in \d{4}/);
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', PARTY_COUNT);
    cy.get(`${MAIN} [data-rm-part="table"] tbody tr`).should('have.length', PARTY_COUNT);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"] option`).should('have.length', 3);
    cy.get(`${MAIN} [data-testid="dashboard-period-select"]`).invoke('val').then((year) => {
      const compareYear = Number(year) - COMPARE_YEARS;
      cy.get(`${MAIN} .rm-value-bar-compare`).should('have.length', PARTY_COUNT);
      cy.get(`${MAIN} .rm-value-bar-compare-value`).first().invoke('text')
        .should('match', new RegExp(`^${compareYear} \\(last term\\): \\d`));
    });
    cy.assertNoConsoleErrors();
  });

  it('opens a party’s members who voted against the party line by keyboard, each linked to their profile or marked as a former member (AC7.1.4, AC11.2.5)', () => {
    visitParties();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().focus().type('{enter}');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().should('have.attr', 'aria-pressed', 'true');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"]`).invoke('text')
      .should('match', /\d+ members, current and former, have voted against the party line at least once\./);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length.within', 1, 3);
    // US-0106 U12 (AC11.2.5): a member with a profile links to it; a former member stays plain text.
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).each(($li) => {
      const link = $li.find('a');
      if (link.length > 0) expect(link.attr('href')).to.match(/^\.\.\/profiles\/members\/0\d+\.html$/);
      else expect($li.text()).to.contain('former member, no profile');
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li .rm-drill-detail`).first().invoke('text')
      .should('match', /votes? against the party/);
    cy.get(`${MAIN} [data-rm-part="drill"] .rm-drill-link a`).should('have.attr', 'href', '/politician-dashboard.html');
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  MORE_VIEWS.forEach(({ id, title, csv }) => {
    it(`draws the "More charts" view "${title}" with its chart and values table (AC7.1.3)`, () => {
      visitParties();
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
      visitParties({ theme });
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForMoreCharts();
      cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('draws the Arabic page right to left with no WCAG 2.1 AA violations', () => {
    visitParties({ query: '?lang=ar' });
    cy.get('html').should('have.attr', 'dir', 'rtl').and('have.attr', 'lang', 'ar');
    cy.get('main h1.rm-dashboard-name').should('have.text', 'الأحزاب');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).should('have.length', PARTY_COUNT);
    waitForMoreCharts();
    cy.checkPageA11y();
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitParties();
    waitForMoreCharts();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().scrollIntoView().click();
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
