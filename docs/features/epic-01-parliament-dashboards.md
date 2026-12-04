# Epic 01: Parliament dashboards

Interactive dashboards that show how Sweden's parties, members, committees and ministers act in the Riksdag. They are built from the Citizen Intelligence Agency (CIA) data exports in `cia-data/`, drawn in the browser by the code in `src/browser/`, and refreshed every night.

**Stories:** US-0101 to US-0105

**Status (2026-12-04):** ✅ Done (5 of 5 stories done)

---

**US-0101: Nightly CIA data refresh** ✅ Done, Released in v0.8.45

- **As a** visitor
- **in order to** see current figures
- **I would like to** have the dashboard data refreshed from CIA every night
- **Epic:** 01 Parliament dashboards
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given CIA has published new CSV exports, when `update-cia-csv-data.yml` runs at 03:30 UTC, then the changed files in `cia-data/` arrive as a pull request
  - [x] Given a refreshed CSV, when the contract tests run, then a missing or renamed column fails the build
- **Notes:** The data reaches production only after the pull request is merged and the maintainer runs a deploy.
- **Dependencies:** The CIA project's published exports.

**US-0102: CIA overview dashboard** ✅ Done, Released in v0.0.1

- **As a** citizen or journalist
- **in order to** get an overview of parliament at a glance
- **I would like to** see party performance, influential members, voting heat maps and risk alerts on one page
- **Epic:** 01 Parliament dashboards
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the CSV files in `cia-data/`, when I open `dashboard/index.html`, then the charts are drawn from those files without a third-party CDN
  - [x] Given a data file fails to load, when the page renders, then the affected chart shows an error state instead of breaking the page
- **Notes:** Shared chart and data-loading code is also published in the npm package (US-0903).
- **Dependencies:** US-0101.

**US-0103: Specialised dashboards** ✅ Done, Released in v0.3.0

- **As a** journalist or researcher
- **in order to** study one aspect of parliament in depth
- **I would like to** open a dedicated dashboard for parties, coalitions, committees, election cycle, seasonal patterns, pre-election monitoring, anomaly detection, ministers and risk
- **Epic:** 01 Parliament dashboards
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the nine dashboards, when I open `dashboards/<slug>.html`, then each page shows its own charts and links to the other eight
  - [x] Given the risk dashboard, when it loads, then members are scored against the 45 risk rules
  - [x] Given a phone-sized screen, when I open a dashboard, then the charts fit without horizontal scrolling
- **Notes:** The dashboard code dates from v0.3.0. Each dashboard got its own page in v0.9.4.
- **Dependencies:** US-0101.

**US-0104: Politician career dashboard** ✅ Done, Released in v0.0.1

- **As a** voter
- **in order to** judge how my representatives work
- **I would like to** look up the career and productivity of each of the 349 members
- **Epic:** 01 Parliament dashboards
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the politician data, when I open `politician-dashboard.html`, then I can find a member and see their career and productivity figures
- **Notes:** None.
- **Dependencies:** US-0101.

**US-0105: Homepage dashboard hub** ✅ Done, Released in v0.0.1

- **As a** first-time visitor
- **in order to** find the right dashboard quickly
- **I would like to** see the coalition status and links to every dashboard on the homepage
- **Epic:** 01 Parliament dashboards
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given the homepage, when it loads, then it shows the current coalition status and a hub section linking to all nine dashboards
- **Notes:** The homepage is part of the planned redesign (US-0403).
- **Dependencies:** US-0103.
