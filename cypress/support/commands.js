/**
 * Cypress Custom Commands
 * 
 * Reusable commands for E2E testing
 * 
 * @author Hack23 AB
 * @license Apache-2.0
 */

/**
 * Wait for dashboard to load
 */
Cypress.Commands.add('waitForDashboard', (dashboardId) => {
  cy.get(`#${dashboardId}`).should('be.visible');
  cy.get(`#${dashboardId} canvas, #${dashboardId} svg`).should('exist');
});

/**
 * Check accessibility
 */
Cypress.Commands.add('checkA11y', () => {
  // Basic accessibility checks
  cy.get('[role]').should('have.attr', 'role');
  cy.get('img').should('have.attr', 'alt');
  cy.get('canvas[role="img"]').should('have.attr', 'aria-label');
});

/**
 * Test responsive design at different viewports
 */
Cypress.Commands.add('testResponsive', (selector) => {
  const viewports = [
    { width: 320, height: 568, name: 'Mobile' },
    { width: 768, height: 1024, name: 'Tablet' },
    { width: 1280, height: 720, name: 'Desktop' },
    { width: 1920, height: 1080, name: 'Large Desktop' }
  ];
  
  viewports.forEach(viewport => {
    cy.viewport(viewport.width, viewport.height);
    cy.log(`📱 Testing ${viewport.name} (${viewport.width}x${viewport.height})`);
    cy.get(selector).should('be.visible');
  });
});

/**
 * Wait for Chart.js to render
 *
 * Verifies that:
 *   1. The canvas exists and is visible
 *   2. The bundled `main.ts` actually executed and Chart.js attached a
 *      chart instance to the canvas (`Chart.getChart(canvas)` returns
 *      truthy). A bare `canvas.width > 0` check is NOT sufficient — the
 *      default canvas dimensions are 300×150 even when no JS has run,
 *      so it would pass even when `<script src="/src/browser/main.ts">`
 *      404s in production (the bug fixed in this PR).
 */
Cypress.Commands.add('waitForChart', (canvasId) => {
  cy.get(`#${canvasId}`).should('be.visible');
  // Wait for Chart.js to attach an instance — proves main.ts loaded,
  // the lazy dashboard module was imported, CSV data was fetched, and
  // a chart was actually drawn (not just a default-sized empty canvas).
  cy.window({ timeout: 10000 }).should((win) => {
    const Chart = win.Chart;
    expect(Chart, 'window.Chart from main.ts bundle').to.exist;
    const canvas = win.document.getElementById(canvasId);
    expect(canvas, `<canvas id="${canvasId}">`).to.exist;
    const instance = Chart.getChart(canvas);
    expect(instance, `Chart.js instance attached to #${canvasId}`).to.exist;
  });
});

/**
 * Strong per-chart data validation.
 *
 * Goes beyond `waitForChart` by asserting that the rendered Chart.js
 * instance actually has data flowing through it (a real CSV was
 * fetched, parsed, and mapped onto chart datasets). This catches the
 * silent-failure mode where Chart.js is loaded but the dashboard
 * loader threw before populating the chart — leaving an empty axis.
 *
 * @param {string} canvasId  - HTML id of the <canvas>
 * @param {object} [opts]
 * @param {number} [opts.minDatasets=1] - minimum number of datasets
 * @param {number} [opts.minDataPoints=1] - minimum total data points
 *                                          across all datasets
 * @param {string} [opts.chartType] - optional expected Chart.js type
 *                                    (`bar`, `line`, `doughnut`, …)
 */
Cypress.Commands.add('expectChartHasData', (canvasId, opts = {}) => {
  const minDatasets = opts.minDatasets ?? 1;
  const minDataPoints = opts.minDataPoints ?? 1;
  cy.get(`#${canvasId}`).should('be.visible');
  cy.window({ timeout: 15000 }).should((win) => {
    const Chart = win.Chart;
    expect(Chart, `window.Chart attached for #${canvasId}`).to.exist;
    const canvas = win.document.getElementById(canvasId);
    expect(canvas, `<canvas id="${canvasId}">`).to.exist;
    const instance = Chart.getChart(canvas);
    expect(instance, `Chart.js instance on #${canvasId}`).to.exist;

    if (opts.chartType) {
      expect(instance.config.type, `Chart type for #${canvasId}`).to.equal(opts.chartType);
    }

    const datasets = (instance.data && instance.data.datasets) || [];
    expect(datasets.length, `datasets on #${canvasId}`).to.be.gte(minDatasets);

    const totalPoints = datasets.reduce((sum, ds) => {
      const arr = Array.isArray(ds.data) ? ds.data : [];
      return sum + arr.length;
    }, 0);
    expect(totalPoints, `total data points across datasets on #${canvasId}`).to.be.gte(
      minDataPoints,
    );
  });
});

/**
 * Wait for D3 visualization to render
 */
Cypress.Commands.add('waitForD3', (containerId) => {
  cy.get(`#${containerId} svg`).should('exist');
  // Wait for SVG to have actual content (elements)
  cy.get(`#${containerId} svg`).should(($svg) => {
    expect($svg.children().length).to.be.greaterThan(0);
  });
});

/**
 * Strong D3 visualization validation: asserts that the container
 * holds an <svg> with renderable child shapes (rect/circle/path/g
 * descendants), proving D3 actually loaded data and bound it.
 *
 * @param {string} containerId
 * @param {object} [opts]
 * @param {number} [opts.minChildren=1]
 * @param {number} [opts.minShapes=0] minimum rect/circle/path nodes
 */
Cypress.Commands.add('expectD3Rendered', (containerId, opts = {}) => {
  const minChildren = opts.minChildren ?? 1;
  const minShapes = opts.minShapes ?? 0;
  cy.window({ timeout: 15000 }).should((win) => {
    expect(win.d3, 'window.d3 attached by register-globals').to.exist;
  });
  cy.get(`#${containerId}`).scrollIntoView();
  cy.get(`#${containerId} svg`, { timeout: 15000 }).should(($svg) => {
    expect($svg.length, `<svg> rendered under #${containerId}`).to.be.gte(1);
    expect($svg[0].children.length, `<svg> children for #${containerId}`).to.be.gte(minChildren);
    if (minShapes > 0) {
      const shapes = $svg[0].querySelectorAll('rect, circle, path, line, text');
      expect(shapes.length, `shape nodes under #${containerId}`).to.be.gte(minShapes);
    }
  });
});

/**
 * Assert a stat-card element has been populated with a real value
 * (not a placeholder like `—`, `--`, `…`, or `Loading…`).
 *
 * @param {string} elementId
 * @param {RegExp} [pattern] optional regex the populated text must match
 */
Cypress.Commands.add('expectStatPopulated', (elementId, pattern) => {
  cy.get(`#${elementId}`, { timeout: 15000 }).should(($el) => {
    const text = ($el.text() || '').trim();
    expect(text.length, `#${elementId} populated`).to.be.gte(1);
    expect(text, `#${elementId} not a placeholder`).not.to.match(
      /^(?:—|-+|…|\.{3}|loading\b|laddar\b|N\/A|--)$/i,
    );
    if (pattern) {
      expect(text, `#${elementId} matches ${pattern}`).to.match(pattern);
    }
  });
});

/**
 * Wait until window.Chart and (optionally) window.d3 have been
 * registered by the cia-entry/main-bundle bootstrap. Use this BEFORE
 * any chart-specific assertion to fail fast when a tree-shaking
 * regression silently drops Chart.js from the bundle (the bug fixed
 * in this PR).
 */
Cypress.Commands.add('waitForGlobals', (opts = {}) => {
  const needD3 = opts.d3 !== false;
  const needPapa = opts.papa !== false;
  cy.window({ timeout: 15000 }).should((win) => {
    expect(win.Chart, 'window.Chart registered by bundle').to.exist;
    if (needD3) {
      expect(win.d3, 'window.d3 registered by bundle').to.exist;
    }
    if (needPapa) {
      expect(win.Papa, 'window.Papa registered by bundle').to.exist;
    }
  });
});

/**
 * Answer the account calls as an active subscriber (US-0405 U5, ADR-002).
 * The 10 subscriber dashboards hand their charts to the lazy loader only
 * after the subscriber gate says "subscribed", so chart specs stub this
 * before they visit one. Free dashboards and the hub never ask.
 */
Cypress.Commands.add('stubSubscriber', () => {
  cy.intercept('GET', '/api/session', { statusCode: 200, body: { signedIn: true } });
  cy.intercept('GET', '/api/subscription-status', {
    statusCode: 200,
    body: { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2099-01-01T00:00:00.000Z', cancelAtPeriodEnd: false, message: null },
  });
});

/**
 * Visit a dashboard page (`/dashboards/<slug>.html` or
 * `/dashboard/index.html` for the CIA hub) AND scroll the dashboard
 * container into view so the IntersectionObserver-based lazy loader
 * (main.ts → loadDashboard) fires. Required before `waitForChart` on
 * any /dashboards/* spec page because charts are below the fold in
 * headless 1280×720.
 *
 * The visitor is an active subscriber ({@link stubSubscriber}), so the
 * subscriber dashboards show their charts (U5).
 *
 * @param {string} path  full URL path (e.g. `/dashboards/parties.html`)
 * @param {string} containerId dashboard root container to scroll into view
 */
Cypress.Commands.add('visitDashboard', (path, containerId) => {
  cy.stubSubscriber();
  cy.visit(path, {
    onBeforeLoad(win) {
      let pendingRequests = 0;
      const markRequestStart = () => {
        pendingRequests += 1;
      };
      const markRequestEnd = () => {
        pendingRequests = Math.max(0, pendingRequests - 1);
        win.__rdmLastNetworkActivityAt = Date.now();
      };

      win.__rdmLastNetworkActivityAt = Date.now();
      Object.defineProperty(win, '__rdmPendingRequests', {
        configurable: true,
        get() {
          return pendingRequests;
        },
      });

      if (typeof win.fetch === 'function') {
        const originalFetch = win.fetch.bind(win);
        win.fetch = (...args) => {
          markRequestStart();
          return originalFetch(...args).finally(markRequestEnd);
        };
      }

      const xhrProto = win.XMLHttpRequest && win.XMLHttpRequest.prototype;
      if (xhrProto && typeof xhrProto.send === 'function') {
        const originalSend = xhrProto.send;
        xhrProto.send = function (...args) {
          markRequestStart();
          let settled = false;
          const settle = () => {
            if (settled) {
              return;
            }
            settled = true;
            markRequestEnd();
          };
          this.addEventListener('loadend', settle);
          this.addEventListener('error', settle);
          this.addEventListener('abort', settle);
          this.addEventListener('timeout', settle);
          return originalSend.apply(this, args);
        };
      }

      const consoleErrors = [];
      const originalError = win.console.error.bind(win.console);
      win.__rdmConsoleErrors = consoleErrors;
      cy.stub(win.console, 'error')
        .callsFake((...args) => {
          consoleErrors.push(args);
          originalError(...args);
        })
        .as('consoleError');
    },
  });
  if (containerId) {
    cy.get(`#${containerId}`, { timeout: 15000 }).should('exist').scrollIntoView();
  }
});

function formatDashboardConsoleErrorArgument(arg) {
  if (
    arg &&
    typeof arg === 'object' &&
    typeof arg.name === 'string' &&
    typeof arg.message === 'string'
  ) {
    return `${arg.name}: ${arg.message}`;
  }
  if (typeof arg === 'string') {
    return arg;
  }
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

Cypress.Commands.add('assertNoConsoleErrors', () => {
  cy.window({ timeout: 15000 }).should((win) => {
    const pendingRequests = Number(win.__rdmPendingRequests || 0);
    const lastActivity = Number(win.__rdmLastNetworkActivityAt || Date.now());
    const idleForMs = Date.now() - lastActivity;
    expect(pendingRequests, 'dashboard pending network requests').to.equal(0);
    expect(idleForMs, 'dashboard network idle for >=300ms').to.be.gte(300);
  });
  cy.window().then((win) => {
    const messages = (win.__rdmConsoleErrors || []).map((args) =>
      args.map(formatDashboardConsoleErrorArgument).join(' '),
    );
    expect(messages, 'dashboard console.error messages').to.deep.equal([]);
  });
});

/**
 * Assert the page's `#theme-toggle` button (the frame's theme switch,
 * wired by `src/browser/frame/theme-switch.ts` since U2; formerly
 * `/js/theme-toggle.js`) successfully flips
 * `document.documentElement[data-theme]` between `dark` and `light`.
 *
 * Regression guard for the dashboard-build-script bug where
 * `dashboards/*.html` shipped without the trailing `<script>(function(){
 * inject('/js/theme-toggle.js', false); ... })()</script>` bootstrap, so
 * the toggle button rendered but had no click handler and dark/light
 * mode switching was silently broken on all 9 × 14 = 126 dashboard
 * pages.
 *
 * Call after the page has finished loading (the bootstrap injects
 * theme-toggle.js with `defer`, so we wait for the button to expose
 * its `aria-pressed` state — set inside the IIFE's `applyTheme()` —
 * before clicking).
 */
Cypress.Commands.add('expectThemeToggleWorks', () => {
  // The button must exist regardless of bootstrap presence — it is in
  // the static header markup.
  cy.get('#theme-toggle', { timeout: 15000 }).should('exist');

  // `/js/theme-toggle.js` is injected with `defer`, so it runs after
  // DOMContentLoaded. The handler sets `aria-pressed` on the button
  // during init; use that as the readiness signal.
  cy.get('#theme-toggle', { timeout: 15000 }).should(($button) => {
    const pressed = $button.attr('aria-pressed');
    expect(pressed, 'theme-toggle aria-pressed').to.match(/^(true|false)$/);
  });

  // Capture initial theme (the anti-flash snippet always sets one).
  cy.document().then((doc) => {
    const initial = doc.documentElement.getAttribute('data-theme');
    expect(initial, 'initial data-theme').to.be.oneOf(['dark', 'light']);
    const expected = initial === 'dark' ? 'light' : 'dark';

    cy.get('#theme-toggle').click();
    cy.document()
      .its('documentElement')
      .should(($el) => {
        expect($el.getAttribute('data-theme'), `after first click → ${expected}`).to.equal(expected);
      });

    // Toggle back to verify symmetry (click handler is idempotent).
    cy.get('#theme-toggle').click();
    cy.document()
      .its('documentElement')
      .should(($el) => {
        expect($el.getAttribute('data-theme'), `after second click → ${initial}`).to.equal(initial);
      });
  });
});

/**
 * Assert no severity-`error` console messages were emitted while
 * loading a dashboard. Pair with `cy.visit(...,{onBeforeLoad})` to
 * stub `console.error` if you need to enforce zero-error budgets.
 */
Cypress.Commands.add('stubConsoleError', () => {
  cy.visit('/', {
    onBeforeLoad(win) {
      cy.stub(win.console, 'error').as('consoleError');
    },
  });
});

/**
 * Remove the service worker and its caches for the site's origin, so the
 * next visit fetches its CSVs from the network and `cy.intercept` sees them.
 * `sw.js` serves `/cia-data/*.csv` stale-while-revalidate, so a CSV cached by
 * an earlier test would otherwise bypass an intercepted failure or empty
 * file (U5). Chromium browsers only (Chrome and Electron), as the specs run.
 */
Cypress.Commands.add('clearOfflineCache', () => {
  cy.wrap(Cypress.automation('remote:debugger:protocol', {
    command: 'Storage.clearDataForOrigin',
    params: {
      origin: Cypress.config('baseUrl'),
      storageTypes: 'service_workers,cache_storage',
    },
  }), { log: false });
});

/**
 * Intercept and stub API calls
 */
Cypress.Commands.add('stubCIAData', () => {
  cy.intercept('GET', '**/cia-data/**/*.csv', {
    statusCode: 200,
    body: 'Year,Quarter,Ballot\n2024,Q1,1000\n2024,Q2,1100'
  }).as('ciaData');
  
  cy.intercept('GET', '**/raw.githubusercontent.com/**', {
    statusCode: 200,
    body: 'Year,Quarter,Ballot\n2024,Q1,1000\n2024,Q2,1100'
  }).as('githubData');
});

/**
 * Test language switcher
 */
Cypress.Commands.add('switchLanguage', (langCode) => {
  cy.get('select[data-rm-language-select]').first().select(langCode);
  cy.url().should('include', `lang=${langCode}`);
});

/**
 * Check for console errors
 */
Cypress.Commands.add('checkConsoleErrors', () => {
  cy.window().then((win) => {
    cy.spy(win.console, 'error');
  });
});

/**
 * Run axe-core (WCAG 2.1 A and AA rules) on the Direction A frame — the
 * header, skip link and footer — and fail listing every violation
 * (AC1.2.4). axe-core is injected from `node_modules` (no CDN). cypress-axe
 * is not used: its peer range stops at Cypress 15 and this project runs
 * Cypress 16.
 */
Cypress.Commands.add('checkFrameA11y', () => {
  runAxe(
    '[data-rm-frame]',
    { include: [['header[data-rm-frame="header"]'], ['footer[data-rm-frame="footer"]'], ['[data-rm-frame-item="skip"]']] },
    'axe WCAG 2.1 AA violations in the frame',
  );
});

/**
 * Run axe-core (WCAG 2.1 A and AA rules) on the whole page and fail listing
 * every violation (U4 public pages).
 */
Cypress.Commands.add('checkPageA11y', () => {
  runAxe(null, null, 'axe WCAG 2.1 AA violations');
});

/**
 * Inject axe-core and run it on `context` (the whole document when null).
 * Colour transitions inside `animated` (every animation when null) are
 * jumped to their end first, so axe measures the settled theme rather than
 * a colour halfway between themes.
 */
function runAxe(animated, context, label) {
  cy.document({ log: false }).then((doc) => {
    doc.getAnimations().forEach((animation) => {
      const target = animation.effect && animation.effect.target;
      // An endless animation (a pulsing marker, a spinner) has no end to jump
      // to and is not a theme transition, so it is left running.
      const timing = animation.effect && animation.effect.getComputedTiming();
      if (timing && timing.endTime === Infinity) return;
      if (!animated || (target && target.closest && target.closest(animated))) animation.finish();
    });
  });
  cy.readFile('node_modules/axe-core/axe.min.js', { log: false }).then((source) => {
    // Dashboards keep the main thread busy drawing charts, so axe can take
    // longer than the default 5 s there.
    cy.window({ log: false }).then({ timeout: 30000 }, (win) => {
      // An inline <script> rather than eval: the pages' CSP allows
      // 'unsafe-inline' but not 'unsafe-eval'.
      if (!win.axe) {
        const script = win.document.createElement('script');
        script.textContent = source;
        win.document.head.appendChild(script);
      }
      return win.axe.run(
        context ?? win.document,
        { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } },
      );
    }).then((results) => {
      const summary = results.violations.map(
        (v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary}`).join('; ')}`,
      );
      expect(summary, label).to.deep.equal([]);
    });
  });
}

/**
 * Test back-to-top button
 */
Cypress.Commands.add('testBackToTop', () => {
  cy.scrollTo('bottom');
  cy.wait(500);
  cy.get('.back-to-top').should('be.visible');
  cy.get('.back-to-top').click();
  cy.window().its('scrollY').should('equal', 0);
});
