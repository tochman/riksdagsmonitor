# Epic 01: Parliament dashboards

Interactive dashboards that show how Sweden's parties, members, committees and ministers act in the Riksdag. They are built from the Citizen Intelligence Agency (CIA) data exports in `cia-data/`, drawn in the browser by the code in `src/browser/`, and refreshed every night.

**Stories:** US-0101 to US-0108

**Status (2026-12-18):** 📋 Planned (6 of 8 stories done; US-0107, re-enabling the baked CIA stats once the CIA app runs again, and US-0108, easier access to member and minister profiles, are planned)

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

**US-0106: Subscriber value review of each dashboard** ✅ Done

- **As a** subscriber
- **in order to** get clear value for my subscription from every dashboard
- **I would like to** see each dashboard present more useful data and clearer interface elements than the free version
- **Epic:** 01 Parliament dashboards
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given each of the 14 dashboards, when the maintainer reviews it one at a time, then its findings (data shown, interface elements, subscriber value) are recorded and agreed before any change
  - [x] Given a reviewed subscriber dashboard, when a subscriber opens it, then it shows the agreed added data and interface changes that the free version does not
  - [x] Given a changed dashboard, when it loads, then it keeps the Direction A design, the 14 interface languages and WCAG 2.1 AA
- **Notes:** Raised by the maintainer on 2026-12-08 after viewing the subscriber dashboards on the local subscriber preview. They want to go through every dashboard one at a time, review it, and update its interface elements and the data it presents, so each one adds more value for subscribers.
- **Progress:** Committees ✅ approved by the maintainer on 2026-12-08 (rebuilt on the dashboard framework from its refined board; five old charts removed); Election cycle ✅ approved by the maintainer on 2026-12-08 (same framework, each year of the term against the same year last term; five old charts removed); Pre-election ✅ approved by the maintainer on 2026-12-09 (same framework, each election autumn since 2002 against a usual autumn, with a Votes/Documents switch; old status cards and charts removed); Seasonal patterns ✅ approved by the maintainer on 2026-12-09 (same framework, each quarter of 2025 against the average since 2002; old filters and charts removed, no "More charts" because no week-level data exists); Anomaly detection ✅ approved by the maintainer on 2026-12-09 (same framework, how far each unusual quarter stood from normal since 2020 or 2002, with a timeline of every quarter; alert banner, filters and old charts removed); Profile foundation ✅ approved by the maintainer on 2026-12-09 (one page per current member and minister, 373 in all, with the free basics and free figure in the page and the subscriber part behind the dashboard gate; the subscriber figures follow with Ministers and Politician); Attendance ✅ approved by the maintainer on 2026-12-09 (free board: each party's attendance in 2025 with the value beside each bar, a member lookup on the member risk summary, and each party's attendance year by year since 2002; the session picker and key figures removed); Close votes ✅ approved by the maintainer on 2026-12-09 (free board: the seven closest votes of session 2013/14, the newest with full vote-by-vote records, each margin with yes and no beside it, votes where fewer than half the members voted yes or no left out and counted in the note, and close votes session by session since 2002/03; the session picker and key figures removed); Government alignment ✅ approved by the maintainer on 2026-12-10 (free board: each party's share of votes with the government parties in session 2013/14, 479 counted votes, the finding comparing the most-aligned opposition party with the largest, and alignment term by term for 2002–2014; the session picker and key figures removed, page renamed Government alignment in all 14 languages); Committee workload ✅ approved by the maintainer on 2026-12-10 (free board: reports each of the 15 standing committees published in 2025, Constitution first with 37, UFöU left off, data date 29 December 2025, and documents received against reports delivered per committee by year; the year picker and key figures removed, TU renamed Transport and Communications in 13 languages); Parties ✅ approved by the maintainer on 2026-12-10 (subscriber board: each party's share of votes won in 2025 against 2021 with a summary, four key figures, a year picker, the members who voted against the party line behind each bar as plain-text names, and three "More charts" since 2002; the old Parties module and its four charts removed); Coalitions ✅ approved by the maintainer on 2026-12-10 (subscriber board: how often each pair of parties voted alike over all years, top 10 of 28 pairs, with a summary and four key figures, the 2013/14 votes where a pair split behind each bar, and two "More charts": every pair, and the agreement inside the government and the opposition per session 2002/03–2013/14; the old Coalitions module, its five charts and the unused coalition script removed); Ministers ✅ approved by the maintainer on 2026-12-10 (subscriber board: government bills each of the 11 ministries sent to the Riksdag in 2025 or 2024, 216 in 2025 with Finance first on 65, a summary and four key figures, the ministers in each ministry that year with their bills as a minister and a link to their profile, and two "More charts": bills per ministry since 2015 and the ministers with the most bills; the minister profiles gained their free figure, summary, four key figures and ministry bars; the old ministry module and its four charts removed); Politician ✅ approved by the maintainer on 2026-12-11 (subscriber board: the ten serving members highest on documents, votes cast or absence in the last year, with a summary and four key figures, each member's year in figures behind each bar with a link to their profile, and three "More charts": members by documents, a member lookup, and members by years in the Riksdag; the 349 member profiles gained their summary, four key figures and attendance bars against the party and the chamber; member names on Attendance and Parties now link to profiles; the old Politician module, its charts and the demo banner removed); Risk ✅ approved by the maintainer on 2026-12-11 (subscriber board: the summary first says a score is a prompt to look closer, not a judgement; each party's average risk score over serving members and substitutes, members with no party as a ninth bar, four key figures, the five highest-scoring members per party with what raised each score and a link to their profile, and two "More charts": warnings by kind and members per risk level; the old Risk module, its heat map, banner and hidden cards, which read the scores on a 0–10 scale, removed). All 14 dashboards are approved, and the final build and test run passed on 2026-12-11 (full unit suite with coverage above the floor, full Cypress suite in Chromium, zero accessibility violations); the story is ✅ Done.
- **Later fix (2026-12-18):** the CIA refresh of 2026-12-18 gave one member a fifth risk level, `MINIMAL`, which failed the build. The maintainer chose to show it as its own level, lowest first: the Risk board and "How are members spread across risk levels?" add a Minimal column, bar series, range and party-line count whenever a member has it, in all 14 languages, and stay as before when no member does.
- **Dependencies:** US-0405.

**US-0107: Re-enable baked CIA stats once the CIA app runs again** 📋 Planned

- **As a** visitor
- **in order to** see current CIA figures on the dashboards as soon as a page loads
- **I would like to** have the deploy bake the latest CIA stats into the pages again, once the CIA app is running
- **Epic:** 01 Parliament dashboards
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [ ] Given the CIA app is running again and publishing its exports, when the nightly refresh (US-0101) runs, then current CIA data reaches `cia-data/` through a merged pull request
  - [ ] Given current CIA data, when the deploy build runs, then the "Bake CIA stats into start-page HTML" step in `.github/workflows/deploy-netlify.yml` runs again (its `if: false` line removed) and makes at least one substitution
  - [ ] Given a deployed dashboard, when it loads, then its stat figures show the baked CIA values, not placeholders
- **Notes:** Switched off on 2026-12-14 during the move to Netlify (US-0906), because the CIA app is not running. With no CIA stats to bake, `scripts/bake-stats-html.ts` made no substitutions in any of the 13 dashboard pages and failed the build on purpose (deploy run 49317476905). The step stays in the workflow with `if: false`, so turning it back on is a one-line change. Since US-0106 the dashboards carry no `data-stat-id` placeholders, so re-enabling it may also need the placeholders (or a new target for the script) brought back. `deploy-s3.yml` has the same step and is unused.
- **Dependencies:** The CIA app running again; US-0101; US-0906.

**US-0108: Easier access to member and minister profiles from the dashboards** 📋 Planned

- **As a** visitor to the Politician and Ministers dashboards
- **in order to** look into one member or minister without hunting for them
- **I would like to** find and open the profile of any serving member or current minister straight from those dashboards
- **Epic:** 01 Parliament dashboards
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given the Politician dashboard, when it loads, then a search by name that suggests every serving member with their party sits near the top of the page, not only under "More charts", and picking a name opens that member's profile
  - [ ] Given the Ministers dashboard, when it loads, then a search by name that suggests every current minister with their ministry sits near the top of the page, and picking a name opens that minister's profile
  - [ ] Given either dashboard, when the visitor wants to browse rather than search, then a list of every serving member (by party) or every current minister (by ministry), each linked to their profile, is one click away
  - [ ] Given a member or minister named anywhere on either dashboard (a bar, its details, a summary or a key figure), when the visitor selects the name, then their profile opens
  - [ ] Given a visitor without a subscription, when they use the search or the list, then they reach the free basic profile, and the detailed data on it stays behind the paywall
  - [ ] Given a member or minister with no profile page, when they appear in the search or the list, then the name shows without a link and nothing leads to a missing page
  - [ ] Given a keyboard or screen-reader user on a phone or a desktop, when they use the search and the list, then every step works without a mouse, meets WCAG 2.1 AA and reads correctly in all 14 interface languages, right to left included
- **Notes:** Added on 2026-12-18 as part of the work on the visitor experience. Today a profile is reached from the Politician dashboard only through the ten members behind each bar or the "Look up a member" chart under "More charts", and from the Ministers dashboard only through the ministers listed behind each ministry's bar. There is no minister search and no list of all profiles: 349 member pages under `profiles/members/` and 24 minister pages under `profiles/ministers/`. Decided by the maintainer on 2026-12-18: the search, the list and each member's and minister's basic profile are free, and the detailed data stays behind the paywall, as on the profile pages today (US-0106). Both dashboards are subscriber boards, so the search and the list must be reachable without a subscription. The layout is decided with rough mockups first. The existing member lookup (`src/browser/dashboard-views/existing/politician-lookup.ts`) and `profilePath()` in `src/browser/dashboard-views/summaries/profiles.ts` can be reused.
- **Dependencies:** US-0106.
