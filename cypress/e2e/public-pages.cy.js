/**
 * Cypress E2E - the U4 public pages: the homepage, the news list, an
 * article, Learn, privacy and open data.
 *
 *  - The hemicycle and seat list add up to 349 (AC2.2.1, AC2.2.3).
 *  - The Swedish news list filters by kind (AC3.1.2).
 *  - `?lang=ja` shows the empty states with links on the news list and on
 *    Learn (AC3.2.1, AC3.2.2, AC9.3.1).
 *  - An English article with `?lang=ar` shows the Arabic note (AC3.2.3).
 *  - At 360 px no page scrolls sideways, and side panels stack below the
 *    content (AC1.7.2, AC1.7.3).
 *  - axe reports no WCAG 2.1 AA violations on the whole page.
 *  - Nothing asks for a sign-in: every page shows its full content (AC8.9.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const ARTICLE = '/news/2026-04-19-deep-inspection-en.html';

const PAGES = [
  ['homepage', '/'],
  ['news list', '/news/'],
  ['article', ARTICLE],
  ['Learn', '/learn/index.html'],
  ['lesson', '/learn/2-how-a-bill-becomes-law-en.html'],
  ['privacy', '/privacy.html'],
  ['open data', '/open-data/index.html'],
];

/** Visit with clean storage, so an earlier language choice does not leak. */
function visitClean(path) {
  cy.visit(path, { onBeforeLoad: (win) => win.localStorage.clear() });
  cy.get('main', { timeout: 15000 }).should('exist');
}

describe('Homepage seats', () => {
  it('draws 349 seats, and the seat list adds up to 349 (AC2.2.1, AC2.2.3)', () => {
    visitClean('/');
    cy.get('svg.rm-hemicycle').should('be.visible').find('circle').should('have.length', 349);
    cy.get('.rm-seat-list li').should('have.length.greaterThan', 7).then(($items) => {
      const total = [...$items].reduce((sum, li) => sum + Number((li.textContent.match(/(\d+)\s*$/) ?? ['', '0'])[1]), 0);
      expect(total).to.equal(349);
    });
  });
});

describe('News list', () => {
  it('filters the Swedish list by kind (AC3.1.2)', () => {
    visitClean('/news/index.html?lang=sv');
    cy.get('.article-card', { timeout: 15000 }).should('have.length.greaterThan', 0);
    cy.get('#filter-kinds input[name="kind"][value="retrospective"]').check({ force: true });
    cy.get('.article-card:visible').should('have.length.greaterThan', 0).each(($card) => {
      expect($card.attr('data-type')).to.equal('retrospective');
    });
  });

  it('shows the empty state with article counts for Japanese (AC3.2.1, AC3.2.2)', () => {
    visitClean('/news/index.html?lang=ja');
    cy.get('#no-articles').should('be.visible');
    cy.get('#no-articles a[href="?lang=en"]').invoke('text').should('match', /\(\d+\)/);
    cy.get('#no-articles a[href="?lang=sv"]').invoke('text').should('match', /\(\d+\)/);
  });
});

describe('Learn', () => {
  it('lists five lessons in English and hides the empty state', () => {
    visitClean('/learn/index.html?lang=en');
    cy.get('[data-rm-learn-list="en"]').should('be.visible').find('li').should('have.length', 5);
    cy.get('[data-rm-learn-list="sv"]').should('not.be.visible');
    cy.get('[data-rm-learn-empty]').should('not.be.visible');
  });

  it('lists the Swedish lessons for Swedish', () => {
    visitClean('/learn/index.html?lang=sv');
    cy.get('[data-rm-learn-list="sv"]').should('be.visible').find('li').should('have.length', 5);
    cy.get('[data-rm-learn-list="en"]').should('not.be.visible');
  });

  it('shows the empty state with links for Japanese (AC9.3.1)', () => {
    visitClean('/learn/index.html?lang=ja');
    cy.get('[data-rm-learn-empty]').should('be.visible');
    cy.get('[data-rm-learn-empty] a[href="?lang=en"]').should('be.visible');
    cy.get('[data-rm-learn-empty] a[href="?lang=sv"]').should('be.visible');
    cy.get('[data-rm-learn-list="en"]').should('not.be.visible');
  });
});

describe('Article language note', () => {
  it('shows the Arabic note on an English article with ?lang=ar (AC3.2.3)', () => {
    visitClean(`${ARTICLE}?lang=ar`);
    cy.get('[data-rm-article-language-note]').should('be.visible').and('have.attr', 'lang', 'ar').and('contain.text', 'الإنجليزية');
  });

  it('shows no note when the interface is English', () => {
    visitClean(`${ARTICLE}?lang=en`);
    cy.get('[data-rm-article-language-note]').should('not.be.visible');
  });
});

describe('Public pages at 360 px', () => {
  PAGES.forEach(([name, path]) => {
    it(`${name}: no sideways scrolling (AC1.7.2)`, () => {
      cy.viewport(360, 740);
      visitClean(path);
      cy.window().then((win) => {
        expect(win.document.documentElement.scrollWidth, 'page width').to.be.at.most(win.innerWidth);
      });
    });
  });

  it('news list: the filter panel stacks below the list (AC1.7.3)', () => {
    cy.viewport(360, 740);
    visitClean('/news/');
    cy.get('#articles-grid').then(($list) => {
      cy.get('.rm-news-filters').then(($panel) => {
        expect($panel[0].getBoundingClientRect().top).to.be.greaterThan($list[0].getBoundingClientRect().top);
      });
    });
  });

  it('news list: the filter panel sits beside the list from 600 px', () => {
    cy.viewport(1280, 800);
    visitClean('/news/');
    cy.get('#articles-grid').then(($list) => {
      cy.get('.rm-news-filters').then(($panel) => {
        const list = $list[0].getBoundingClientRect();
        const panel = $panel[0].getBoundingClientRect();
        expect(panel.top).to.be.lessThan(list.bottom);
        expect(panel.left === list.left).to.equal(false);
      });
    });
  });
});

describe('Accessibility and access', () => {
  PAGES.forEach(([name, path]) => {
    it(`${name}: axe reports no WCAG 2.1 AA violations`, () => {
      visitClean(path);
      cy.checkPageA11y();
    });

    it(`${name}: shows its full content without signing in (AC8.9.1)`, () => {
      visitClean(path);
      cy.get('main h1').should('be.visible');
      cy.get('main').find('form[action*="sign-in"], [data-rm-sign-in-required]').should('not.exist');
    });
  });

  it('dark theme: the homepage bands pass axe too', () => {
    cy.visit('/', { onBeforeLoad: (win) => { win.localStorage.clear(); win.localStorage.setItem('riksdagsmonitor-theme', 'dark'); } });
    cy.get('main[data-rm-home]', { timeout: 15000 }).should('exist');
    cy.checkPageA11y();
  });
});
