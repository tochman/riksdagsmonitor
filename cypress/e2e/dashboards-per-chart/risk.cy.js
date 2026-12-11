/**
 * The Risk dashboard as its board draws it (US-0106 U17, US16.1,
 * AC16.1.1–AC16.1.5), against `vite preview` after a build:
 *
 *  - a free visitor sees the locked view only: the description and what
 *    subscribers get on Risk, and none of the subscriber parts;
 *  - a subscriber sees the summary starting with the prompt sentence, the
 *    four key figures and the party bars, the members with no party among
 *    them;
 *  - a party's bar, opened by keyboard, lists its highest-scoring members
 *    with what raised each score, as settled at plan approval, with profile
 *    links to pages that exist, and links to the explainer;
 *  - the 2 "More charts" sections draw with their values tables;
 *  - no WCAG 2.1 AA issue in the light and dark themes with the drill-down
 *    open, and no page scroll at 360 px.
 *
 * It replaces the per-chart suite of the old module (heat map and
 * distribution chart).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const PATH = '/dashboards/risk.html';
const MAIN = '[data-rm-dashboard="risk"]';
const THEME_KEY = 'riksdagsmonitor-theme';
const LOAD_TIMEOUT = 60000;
// The eight parties and the members with no party.
const PARTY_BARS = 9;
const SOCIAL_DEMOCRATS = 7;
const CSV = '/cia-data/summaries/risk-members.csv';
const CHARTS = [
  { id: 'risk-kinds', title: 'Which warning signs are most common?', rows: 5 },
  { id: 'risk-levels', title: 'How are members spread across risk levels?', rows: PARTY_BARS },
];

/** Wait until a framework section has loaded its data. */
function waitForSection(selector) {
  cy.get(selector, { timeout: LOAD_TIMEOUT }).scrollIntoView();
  cy.get(selector, { timeout: LOAD_TIMEOUT }).should('not.have.attr', 'aria-busy');
}

/** Visit the page as a subscriber, in `theme` when given, and wait for the main view. */
function visitRisk({ theme } = {}) {
  if (theme) {
    cy.stubSubscriber();
    cy.visit(PATH, { onBeforeLoad: (win) => win.localStorage.setItem(THEME_KEY, theme) });
  } else {
    // visitDashboard also tracks network activity, which assertNoConsoleErrors waits on.
    cy.visitDashboard(PATH, 'risk-framework');
  }
  waitForSection(MAIN);
}

/** Wait until every "More charts" section has loaded. */
function waitForMoreCharts() {
  CHARTS.forEach(({ id }) => waitForSection(`[data-rm-dashboard-view="${id}"]`));
}

/** Open the drill-down of bar `index` and wait for its members. */
function openBar(index) {
  cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(index).scrollIntoView().click();
  cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
}

/** Check that a link from the page goes to a page that exists. */
function linksToPageThatExists(href) {
  cy.request({ url: new URL(href, `${Cypress.config('baseUrl')}${PATH}`).pathname, method: 'HEAD' }).its('status').should('eq', 200);
}

describe('Risk dashboard (US16.1)', () => {
  beforeEach(() => {
    cy.clearOfflineCache();
  });

  it('shows a free visitor the locked view only, with what subscribers get on Risk (AC16.1.4)', () => {
    cy.visit(PATH);
    cy.get('[data-rm-gate-offer]', { timeout: LOAD_TIMEOUT }).should('be.visible');
    cy.get('main h1.rm-dashboard-name').should('have.text', 'Risk');
    cy.get('[data-rm-dashboard-summary]').should('have.text', 'Warning signs in members’ records, such as absence, added up per party.');
    cy.get('[data-rm-gate-offer] ul[data-rm-gate-parts] > li').should('have.length', 4);
    cy.get('[data-rm-gate-offer] [data-rm-gate-part="drill"] span')
      .should('have.text', 'Each party’s highest-scoring members and what raised their scores, linked to their profiles.');
    cy.get('[data-rm-gate-dashboard]').should('not.be.visible');
    cy.get('[data-testid="dashboard-bar"]').should('not.exist');
    cy.get('[data-rm-part="summary"], [data-rm-part="key-figures"], [data-rm-part="drill"]').should('not.exist');
  });

  it('shows a subscriber the summary starting with the prompt, four key figures and the party bars (AC16.1.1, AC16.1.3)', () => {
    visitRisk();
    cy.get(`${MAIN} [data-rm-part="summary"]`).invoke('text')
      // The part's text starts with its "In short" heading, then the summary.
      .should('match', /^\s*In short\s*A risk score is a prompt to look closer, not a judgement\./)
      .and('contain', 'Of the parties, Left Party members score highest on average, 30.7; Moderates lowest, 21.2.')
      .and('contain', '2 of 410 members are at high risk.');
    cy.get(`${MAIN} [data-rm-part="key-figures"] .rm-dashboard-figure`).should('have.length', 4);
    cy.get(`${MAIN} [data-testid="dashboard-value-bars"] [data-testid="dashboard-bar"]`).should('have.length', PARTY_BARS);
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).first().invoke('text').should('contain', 'No party (9 members)').and('contain', '32.3');
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(1).invoke('text').should('contain', 'Left Party (V)').and('contain', '30.7');
    cy.get(`${MAIN} .rm-value-bar-compare`).should('not.exist');
    cy.get(`${MAIN} a[data-testid="dashboard-download"]`).should('have.attr', 'href', CSV);
    cy.get(`${MAIN} [data-testid="dashboard-finding"]`).should('have.text', 'Left Party members carry the highest scores, mostly from absence');
    cy.assertNoConsoleErrors();
  });

  it('opens a party’s highest-scoring members by keyboard, with profile links to pages that exist and the explainer link (AC16.1.2)', () => {
    visitRisk();
    cy.get(`${MAIN} [data-testid="dashboard-bar"]`).eq(SOCIAL_DEMOCRATS).focus().type('{enter}');
    cy.get(`${MAIN} [data-rm-part="drill"]`, { timeout: LOAD_TIMEOUT }).should('be.visible').and('have.attr', 'aria-busy', 'false');
    cy.focused().should('match', '[data-rm-part="drill"] h3');
    cy.get(`${MAIN} [data-rm-part="drill"] h3`).invoke('text').should('contain', 'Social Democrats').and('contain', 'members with the highest scores');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).should('have.length', 5);
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li`).first().invoke('text')
      .should('contain', 'Magdalena Andersson (S)').and('contain', 'score 47.3');
    cy.get(`${MAIN} [data-testid="dashboard-drill-items"] li a`).should('have.length', 5).first().invoke('attr', 'href').then((href) => {
      expect(href).to.match(/^\.\.\/profiles\/members\/0\d+\.html$/);
      linksToPageThatExists(href);
    });
    cy.get(`${MAIN} [data-testid="dashboard-drill-full-list"]`)
      .should('have.attr', 'href', '#risk-explainer')
      .and('have.text', 'How the scores are built, by kind of warning sign');
    cy.get('#risk-explainer h2').should('have.text', 'How the scores are built');
    cy.focused().type('{esc}');
    cy.get(`${MAIN} [data-rm-part="drill"]`).should('not.be.visible');
    cy.focused().should('have.attr', 'data-testid', 'dashboard-bar').and('have.attr', 'aria-pressed', 'false');
  });

  CHARTS.forEach(({ id, title, rows }) => {
    it(`draws the "More charts" section "${title}" with its values table (AC16.1.5)`, () => {
      visitRisk();
      const view = `[data-rm-dashboard-view="${id}"]`;
      waitForSection(view);
      cy.get(`${view} > h2[data-rm-part="heading"]`).should('have.text', title);
      cy.get(`${view} [data-rm-part="chart"]`).should('exist');
      cy.get(`${view} [data-rm-part="table"] tbody tr`).should('have.length', rows);
      cy.get(`${view} a[data-testid="dashboard-download"]`).should('have.attr', 'href', CSV);
    });
  });

  ['light', 'dark'].forEach((theme) => {
    it(`has no WCAG 2.1 AA violations in the ${theme} theme, with a drill-down open`, () => {
      visitRisk({ theme });
      cy.get('html').should('have.attr', 'data-theme', theme);
      waitForMoreCharts();
      openBar(SOCIAL_DEMOCRATS);
      cy.get(`${MAIN} [data-testid="dashboard-drill-items"]`).should('be.visible');
      cy.checkPageA11y();
    });
  });

  it('fits 360 px without page scroll', () => {
    cy.viewport(360, 740);
    visitRisk();
    waitForMoreCharts();
    openBar(SOCIAL_DEMOCRATS);
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'page width at 360 px').to.be.at.most(360);
    });
  });
});
