/**
 * @file cypress/e2e/design-foundation.cy.js
 * @description Rendered checks for the Direction A foundation (US-0405 U1):
 * fonts (US1.1 AC1.1.1), shared edges (AC1.1.2), the light ground and ink
 * (AC1.1.3),
 * no scan-line background in dark (US1.2 AC1.2.3), and the site's stored
 * choice winning over the computer's setting (US1.11 AC1.11.2).
 *
 * Runs on the homepage, one generated article, one dashboard and one static
 * page, at 360 and 1600 px, against `vite preview`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const THEME_KEY = 'riksdagsmonitor-theme';

/** Each page with the selector of its main content box (the one that lines up with the frame). */
const PAGES = [
  { name: 'homepage', path: '/', content: '.rm-home-hero.rm-wrap' },
  { name: 'article', path: '/news/2026-06-13-realtime-monitor-en.html', content: 'article.rm-article' },
  { name: 'dashboard', path: '/dashboards/parties.html', content: 'main.rm-page' },
  { name: 'static page', path: '/privacy.html', content: 'main .rm-page' },
];

const WIDTHS = [360, 1600];

/** Set the computer's colour-scheme setting (Chromium only, as the specs run). */
function emulateScheme(value) {
  return cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  }), { log: false });
}

/** Visit with a stored theme choice (or none). */
function visitWithTheme(path, stored) {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.clear();
      if (stored) win.localStorage.setItem(THEME_KEY, stored);
    },
  });
  cy.get('main', { timeout: 15000 }).should('exist');
}

/** The content-box inline edges of an element. */
function contentEdges(el) {
  const rect = el.getBoundingClientRect();
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  return {
    left: rect.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
    right: rect.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
  };
}

/** The computed values that make up how the page looks, for a theme comparison. */
function snapshot(doc) {
  const win = doc.defaultView;
  const pick = (el, props) => (el ? props.map((p) => `${p}=${win.getComputedStyle(el).getPropertyValue(p)}`).join(';') : 'missing');
  const colourProps = ['color', 'background-color', 'border-top-color', 'background-image'];
  return {
    theme: doc.documentElement.getAttribute('data-theme'),
    html: pick(doc.documentElement, ['color-scheme']),
    body: pick(doc.body, colourProps),
    heading: pick(doc.querySelector('h1'), colourProps),
    link: pick(doc.querySelector('main a[href]'), colourProps),
    header: pick(doc.querySelector('.rm-frame-header'), colourProps),
    footer: pick(doc.querySelector('.rm-frame-footer'), colourProps),
  };
}

afterEach(() => {
  emulateScheme('');
});

describe('Design foundation (US-0405 U1)', () => {
  PAGES.forEach((page) => {
    WIDTHS.forEach((width) => {
      context(`${page.name} at ${width} px`, () => {
        beforeEach(() => {
          cy.viewport(width, 900);
        });

        it('uses Source Serif 4 for headings, never hyphenated, and Public Sans for text (AC1.1.1)', () => {
          emulateScheme('light');
          visitWithTheme(page.path, 'light');
          cy.get('h1').first().then(($h) => {
            const cs = getComputedStyle($h[0]);
            expect(cs.fontFamily, 'heading font').to.match(/^["']?Source Serif 4/);
            expect(cs.hyphens, 'heading hyphens').to.equal('none');
          });
          cy.get('body').then(($b) => {
            expect(getComputedStyle($b[0]).fontFamily, 'text font').to.match(/^["']?Public Sans/);
          });
          cy.get('main p').first().then(($p) => {
            expect(getComputedStyle($p[0]).fontFamily, 'paragraph font').to.match(/^["']?Public Sans/);
          });
        });

        it('lines the main content up with the header and footer (AC1.1.2)', () => {
          emulateScheme('light');
          visitWithTheme(page.path, 'light');
          cy.document().then((doc) => {
            const header = contentEdges(doc.querySelector('.rm-frame-header-inner'));
            const content = contentEdges(doc.querySelector(page.content));
            const footer = contentEdges(doc.querySelector('.rm-frame-footer-inner'));
            expect(Math.abs(content.left - header.left), `content left ${content.left} vs header ${header.left}`).to.be.at.most(1);
            expect(Math.abs(content.right - header.right), `content right ${content.right} vs header ${header.right}`).to.be.at.most(1);
            expect(Math.abs(footer.left - header.left), `footer left ${footer.left} vs header ${header.left}`).to.be.at.most(1);
            expect(Math.abs(footer.right - header.right), `footer right ${footer.right} vs header ${header.right}`).to.be.at.most(1);
          });
        });

        it('has a white ground with ink #15191f in light (AC1.1.3)', () => {
          emulateScheme('light');
          visitWithTheme(page.path, 'light');
          cy.get('body').then(($b) => {
            const cs = getComputedStyle($b[0]);
            expect(cs.backgroundColor, 'ground').to.equal('rgb(255, 255, 255)');
            expect(cs.color, 'ink').to.equal('rgb(21, 25, 31)');
          });
        });

        it('shows no scan-line or pattern background in dark (AC1.2.3)', () => {
          emulateScheme('dark');
          visitWithTheme(page.path, 'dark');
          cy.document().then((doc) => {
            const win = doc.defaultView;
            expect(doc.documentElement.getAttribute('data-theme')).to.equal('dark');
            [doc.documentElement, doc.body].forEach((el) => {
              ['', '::before', '::after'].forEach((pseudo) => {
                const cs = win.getComputedStyle(el, pseudo || null);
                expect(cs.backgroundImage, `${el.tagName}${pseudo} background`).to.equal('none');
              });
            });
          });
        });

        it('looks exactly as in light when the computer is dark and the stored choice is light (AC1.11.2)', () => {
          emulateScheme('light');
          visitWithTheme(page.path, 'light');
          cy.document().then((doc) => {
            const light = snapshot(doc);
            emulateScheme('dark');
            visitWithTheme(page.path, 'light');
            cy.document().then((darkDoc) => {
              expect(snapshot(darkDoc)).to.deep.equal(light);
            });
          });
        });
      });
    });
  });
});
