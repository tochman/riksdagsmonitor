# Epic 07: Quality and testing

The checks that keep the site working: unit and contract tests with a coverage floor, end-to-end tests in a real browser, type checks, linting and performance audits. New work is written test-first.

**Stories:** US-0701 to US-0705

**Status (2026-12-04):** 📋 Planned (3 of 5 stories done; 2 planned)

---

**US-0701: Unit tests with a coverage floor** ✅ Done, Released in v0.0.1

- **As a** maintainer
- **in order to** change code without breaking it
- **I would like to** have Vitest unit and contract tests that must keep coverage above a set floor
- **Epic:** 07 Quality and testing
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given a pull request, when CI runs `npm run test:coverage`, then coverage below 80% lines and statements or 70% functions and branches fails the build
  - [x] Given a change, when the type checks and ESLint run, then any error fails the build
- **Notes:** The floor is never lowered to make a build pass.
- **Dependencies:** None.

**US-0702: End-to-end tests** ✅ Done, Released in v0.0.1

- **As a** maintainer
- **in order to** know the pages work in a real browser
- **I would like to** run Cypress tests against the built site
- **Epic:** 07 Quality and testing
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the built site, when `npm run e2e` runs, then the homepage, dashboards, news, sitemap and accessibility specs pass
- **Notes:** Runs in sharded form during a release.
- **Dependencies:** None.

**US-0703: Performance and HTML audits** ✅ Done, Released in v0.0.1

- **As a** visitor
- **in order to** get fast, valid pages
- **I would like to** have every change audited with Lighthouse, HTMLHint and a link checker
- **Epic:** 07 Quality and testing
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given a pull request, when CI runs, then Lighthouse CI, HTMLHint and linkinator report on the changed pages
- **Notes:** None.
- **Dependencies:** None.

**US-0704: Dashboards in unit coverage** 📋 Planned

- **As a** maintainer
- **in order to** trust the largest part of the browser code
- **I would like to** count the browser dashboards in unit coverage and raise the floor
- **Epic:** 07 Quality and testing
- **Priority:** Medium
- **Complexity:** L
- **Acceptance Criteria:**
  - [ ] Given `vitest.config.js`, when the dashboard entries are removed from the coverage exclusions, then coverage stays above the floor
  - [ ] Given the dashboards are covered, when the work is done, then the floor is raised above 80/80/70/70
- **Notes:** Agreed during practices discovery in December 2026.
- **Dependencies:** None.

**US-0705: Formatting rules in ESLint** 📋 Planned

- **As a** contributor
- **in order to** not argue about formatting
- **I would like to** have the existing code style enforced by ESLint stylistic rules
- **Epic:** 07 Quality and testing
- **Priority:** Low
- **Complexity:** S
- **Acceptance Criteria:**
  - [ ] Given ESLint, when it runs, then 2-space indentation, single quotes, semicolons and `.js` import extensions are enforced
- **Notes:** The project does not use Prettier.
- **Dependencies:** None.
