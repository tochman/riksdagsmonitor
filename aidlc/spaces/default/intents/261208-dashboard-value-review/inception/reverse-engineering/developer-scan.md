# Developer Code Scan: dashboards, profiles and their data (US-0106)

Conversation language: English. Focused scan at commit `5e1141860464b7215e1f0afc279873f4404ce7df` (2026-12-08), working tree as on disk. Only code and data were read; no tests, builds or programs of the project were run. Data files were read by header line, row count and a few targeted greps, never opened whole.

## Developer Code Scan Results

### Scan Coverage

- **Analyzed deeply**:
  - `dashboards/` (13 pages; `attendance.html` and `parties.html` read in full as the free and subscriber templates, the other 11 checked against them by search)
  - `dashboard/` (`index.html` hub table and sections, `styles.css` size)
  - `politician-dashboard.html`
  - `src/browser/dashboards/` (`access-policy.ts` and `gate.ts` in full; `party-dashboard.ts` init, `politician-dashboard.ts` data loading, `risk-dashboard.ts` data transforms read; the rest by header, data sources and searches)
  - `src/browser/dashboard-framework/` (`types.ts`, `mount.ts`, `load.ts`, `lazy-view.ts`, `render.ts` in full; `chart.ts`, `model.ts`, `periods.ts`, `values-table.ts` by exports)
  - `src/browser/dashboard-views/` (`shared.ts`, `existing/common.ts`, `existing/parties.ts`, `pages/attendance.ts` in full; every other view by header and data sources)
  - `src/browser/cia/csv-contracts.ts`
  - `src/browser/members/access.ts`
  - `src/browser/members/gate.ts`
  - `scripts/build-dashboard-summaries/`
  - `scripts/build-dashboard-summaries.ts`
  - `cia-data/` (every tracked CSV by header and row count, `data-manifest.json`, `extraction_summary_report.csv`, `production-stats.json`, latest dates in the ballot and decision exports)
- **Skimmed only**:
  - `src/browser/cia/` (other modules: `sources.ts`, `data-loader.ts` headers)
  - `src/browser/members/` (other modules: headers of `voting-history.ts`, `forecasts.ts`, `hub.ts`, `briefings.ts`, `saved-searches.ts`)
  - `scripts/coalition-dashboard/`, `scripts/coalition-dashboard.ts`, `scripts/committees-dashboard/`, `scripts/committees-dashboard.ts` (headers and references)
  - `scripts/load-cia-stats.ts` (header and workflow use)
  - Outside the snapshot set: `src/browser/main.ts`, `src/browser/cia-entry.ts`, `scripts/build-members-content/` (header), `supabase/functions/_shared/members/paths.ts`, `src/browser/i18n/locales/en.json` (namespace sizes), `vitest.config.js` (coverage excludes), `package.json` (versions, prebuild), `tests/` and `cypress/e2e/` (file names only)
- **Left out**: `node_modules/`, `dist/`, `coverage/`, `docs/api/`, `docs/coverage/` (generated), `.thadeus/`, AI-DLC's own install and workspace

### Packages Found

- `riksdagsmonitor` (single npm package, v1.0.102) — static site plus browser library — TypeScript — the dashboards are browser modules under `src/browser/`, built by Vite; data comes from `cia-data/` CSVs.
- Dashboard modules, by role:
  - `src/browser/dashboards/` — the 11 older chart modules (one `init()` each, "More charts"), `stats-loader.ts`, plus the subscriber gate (`access-policy.ts`, `gate.ts`) added by US-0405 U6.
  - `src/browser/dashboard-framework/` — the shared dashboard section (finding, period control, key figures with change, main chart with "What this shows", values table, CSV download; loading, no-data and load-failure states).
  - `src/browser/dashboard-views/` — 15 view definitions: 4 new views (`attendance`, `close-votes`, `government-alignment`, `committee-workload`, with page entries in `pages/`) and 11 framework sections of the older dashboards and the hub (`existing/`), plus the summary builders and parsers (`summaries.ts`).
  - `src/browser/members/` — members' area pages; `access.ts` is the access result both the dashboard gate and members pages read.
  - `scripts/build-dashboard-summaries/` — prebuild step writing `cia-data/summaries/*.csv`.

### Build System

- **Type**: npm with Vite 8.3.6 (multi-page), `tsx` for scripts, `tsc` type checks.
- **Config Files**: `package.json`, `vite.config.js`, `tsconfig.browser.json`, `tsconfig.scripts.json`, `vitest.config.js`, `cypress.config.js`, `knip.json`.
- **Build Dependencies**: `prebuild` step 13 runs `npx tsx scripts/build-dashboard-summaries.ts`, which reads five CIA exports and writes five summaries; the views load those at run time. `scripts/build-members-content/` (nightly workflow `nightly-members-content.yml`, 04:30 UTC) builds the subscriber-only voting histories and forecasts into a private Supabase bucket.

### APIs Discovered

- Static CSV contract — `cia-data/**` served same-origin at `/cia-data/...`, falling back to `raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/<file>` — 143 tracked CSVs; about 50 read by dashboards. Column contracts for the older dashboards in `src/browser/cia/csv-contracts.ts` (29 contracts, slug-grouped).
- Summary CSVs — `cia-data/summaries/{government-alignment,close-votes,attendance,attendance-members,committee-workload}.csv` — 5 files written by the prebuild, read by the 4 free views.
- `GET /api/subscription-status` — read through `members/access.ts` `readAccess` (cached 5 min in `sessionStorage` `rm.access.v1`) — the dashboard gate's only call.
- `GET /api/members-file?path=voting-history/index.json | voting-history/<person id>.json | forecasts.json` and `GET /api/members-briefings` — server-checked members' files (`members/gate.ts` `openGate`, allow-list in `supabase/functions/_shared/members/paths.ts`).
- Page markup contracts — `[data-rm-gate="<slug>"]` with `data-rm-gate-heading|status|notice|sign-in|dashboard|free|offer`; `[data-rm-dashboard="<view id>"]` with `h2[data-rm-part="heading"]`, `p[data-rm-part="lead"]`; container ids per `DASHBOARD_ACCESS`; `?period=` and `?rm-gate=signed-in` query parameters.

### Frameworks & Libraries

- chart.js — 4.6.1 (dev and optional peer) — every dashboard chart; the framework views register it without D3
- chartjs-plugin-annotation — 3.1.0 — older dashboards
- d3 — 7.9.2 — older dashboards (coalition network, heat maps), hub charts
- papaparse — 5.7.0 — CSV parsing through `shared/data-loader.ts`
- i18next — `^27.2.10` — interface texts (`dashboardViews`, `dashboardFramework`, `dashboardGate`, `dashboardHub`, `dashboards`, `politicians` namespaces)
- vitest — 5.1.0, happy-dom 21.0.4 — unit tests
- cypress — 16.5.0 (the code KB said 16.2.1) — end-to-end

### Test Coverage

- **Test Directories**: `tests/dashboard-framework/` (12 files), `tests/dashboard-views/` (6), `tests/dashboard-summaries/` (2), `tests/members/` (4), `tests/public-pages/dashboard-*.test.ts` (gate, gate page, gate wiring, gate texts, access policy, Direction A pages, hub), `tests/cia-*.test.ts` (7), `tests/{party,risk,coalition,committees}-dashboard.test.js`, `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/load-cia-stats.test.ts`; `cypress/e2e/dashboards-per-chart/` (11 specs plus `csv-contracts.cy.js`), `dashboard-framework.cy.js`, `dashboard-page.cy.js`, `dashboards-direction-a.cy.js`, `all-dashboards.cy.js`, `politician-dashboard.cy.js`, `members.cy.js`.
- **Test Frameworks**: Vitest, Cypress.
- **Coverage Config**: present (`vitest.config.js`, v8, 80/80/70/70). `src/browser/dashboards/**` is excluded from unit coverage as a whole, which also removes the tested `gate.ts` and `access-policy.ts` from the figure.

### Code Quality Indicators

- **Linting**: ESLint flat config, blocking in CI; one `eslint-disable` in the scanned set (`seasonal-patterns.ts:43`, d3 global typing). No TODO, FIXME or HACK markers in the scanned code.
- **CI/CD**: `javascript-testing.yml`, `quality-checks.yml`, `test-dashboard.yml` (path-filtered Cypress), `update-cia-csv-data.yml` (03:30 UTC CIA refresh PR), `nightly-members-content.yml`.
- **Documentation**: strong module headers on the new code (gate, framework, views, summaries) naming stories and acceptance criteria; the older chart modules carry marketing-style `@intelligence`/`@business` headers that overstate the data (for example "50+ years").

### Technical Debt Signals

- **Fabricated values on the Risk dashboard.** `src/browser/dashboards/risk-dashboard.ts:236` gives each member a score per "rule" by adding `Math.random()` noise to their one risk score; `:673-674` draws a 90-day "anomaly" series entirely from `Math.random()`; `:787` invents a 60-90 "crisis resilience" score per party (the real `distribution_crisis_resilience.csv` exists and is unused); `:851` builds a trend from a sine wave plus noise; `:906` picks the "ethics concerns" top 10 with `|| Math.random() > 0.5` and prints real member names beside the invented score through `innerHTML` (`:916`).
- **Mock fallbacks** in `coalition-dashboard.ts` (`generateMock*Data`, `useMockData`) and a synthetic fallback in `anomaly-detection.ts:281-389`, labelled with `showDataSourceDisclaimer`.
- **Misleading "last updated" stamps.** `party-dashboard.ts:1201` writes today's date (`new Date().toLocaleDateString()`) as "Last updated", with an inline style; the same pattern exists in other older modules. The framework section shows no data date at all (no `dataDate`, "as of" or citation field in `dashboard-framework/types.ts`).
- **Stale ballot-level export.** `cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv` (14 MB) ends at vote date 2025-02-26; session 2024/25 holds one ballot. The four free views read summaries of it, so "this session" is 2024/25 with `party_votes=1` (`summaries/attendance.csv`, `government-alignment.csv`), and no 2025/26 session exists. The yearly exports reach 2026 (`party/distribution_annual_party_votes.csv`, `voting/distribution_annual_ballots.csv`) and the committee decisions reach 2026-05-28.
- **Thin or single-snapshot exports behind subscriber views.** `distribution_ministry_effectiveness.csv` covers only Kulturdepartementet (the Ministers framework view says so in its header); `pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv` has 3 data rows; `politician/view_politician_behavioral_trends_sample.csv` has 26 members, which is all the attendance member lookup can find; `coalition/distribution_coalition_alignment.csv` has no period column, so "against last term" cannot come from it.
- **Politician page says it shows demo data.** `politician-dashboard.html` opens with a `role="alert"` "Work In Progress - Demo Data" banner, although the module reads real CIA CSVs.
- **Duplication.** `politician-dashboard.ts:155-230` has its own CSV parser and fetch loop beside `shared/data-loader.ts`; every older module has its own `PARTY_COLORS` map (different colours per file) and its own translation tables (for example `coalition-loader.ts` 14 language blocks) beside i18next's `dashboards` namespace (44 KB in `en.json`).
- **Large files.** `ministry-dashboard.ts` 1,313 lines, `party-dashboard.ts` 1,220, `anomaly-detection.ts` 1,220, `committees-dashboard.ts` 1,109, `risk-dashboard.ts` 1,019.
- **`innerHTML` with data**: 32 uses across 11 older modules (for example `risk-dashboard.ts:916` with member names and parties).
- **Orphan IIFE dashboards** `scripts/coalition-dashboard.ts` (1,223) and `scripts/committees-dashboard.ts` (1,369) with their folders: no page loads them; only configs (`tsconfig.*`, `knip.json`, `vitest.config.js`) and generated docs reference them.
- **Stale manifest.** `cia-data/data-manifest.json` says `lastUpdated: 2026-02-18`, 69 files, and lists fields that no longer match the CSVs (for example `performance_score` for `distribution_party_performance.csv`); the CIA extraction ran 2026-08-30 (`extraction_summary_report.csv`, `production-stats.json` `generated_at`).
- **No profile pages exist.** There is no member or minister profile route, page, generator or module; no photo or portrait data in the exports.

## Data support for the drawn boards (which figures exist in the current exports)

| Board figure (wireframes) | Supported by | Verdict |
|---|---|---|
| Free boards: exact values, data date | summaries (values); data date only derivable from the latest `vote_date` / `year` in each source | Values yes; data date must be added to the framework; ballot-based boards will show early 2025 |
| Parties: votes won by government side, votes recorded, party shift, members voting against party | `summaries/government-alignment.csv`; `party/distribution_annual_party_votes.csv` (to 2026); `party/view_riksdagen_party_longitudinal_performance_sample.csv` (win rate per semester); `voting/view_riksdagen_voting_anomaly_detection_sample.csv` (`total_rebellions` per member, 1,065 rows) | Yes, with term comparison from yearly/semester files |
| Coalitions: pairs against last term; votes where S and C split | ballot export (per-party yes/no per ballot) — derivable in the prebuild; the alignment CSV has no period | Derivable to Feb 2025 only |
| Committees: busiest, how often the chamber follows; latest reports | `committee/distribution_annual_committee_documents.csv`, `view_riksdagen_committee_decisions.csv` (title, report, `decision_type`, `winner`, to 2026-05-28), `committee/view_committee_productivity_sample.csv` (`avg_approval_rate`) | Yes |
| Ministers: bills per ministry against last term; questions answered on time; latest bills | `ministry/distribution_ministry_productivity_matrix.csv` (11 ministries, by year, to 2026); no answer timing anywhere; no bill titles by ministry | Bills per ministry yes; "answered on time" and "latest bills" not supported |
| Politician: ten most active by motions, questions, speeches; latest motions | `view_riksdagen_party_role_member_sample.csv` (`total_motions`, `total_written_questions`, `total_interpellations` per party-role holder); no speeches; no per-member document list | Motions and questions yes (party-role holders, 302 rows); speeches and latest motions not supported |
| Election cycle: columns per year, same year last term; subjects that took most votes | `election-cycle/view_election_cycle_comparative_analysis_sample.csv` (25 years); ballot export (`org`, `title`) | Yes; subjects only to Feb 2025 |
| Pre-election: autumn before each election since 2005; four closest votes of autumn 2025 | `pre-election/view_riksdagen_q4_election_year_comparison_sample.csv` (24 years); `summaries/close-votes.csv` | Columns yes; autumn 2025 closest votes no (ballot export ends Feb 2025) |
| Seasonal: columns per quarter, average vs 2026; busiest weeks | `seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv` (87 quarters); weeks derivable from ballot `vote_date` | Quarters yes; weeks to Feb 2025 only |
| Anomaly: distance from normal per quarter; what drove a quarter | `seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv` (z-scores, 25 rows) | Yes for z-scores; drivers only as the z-score components |
| Risk: average per party vs last term; members with highest scores and their signs; 45 rules | `distribution_risk_by_party.csv` (snapshot); `risk/view_risk_score_evolution_sample.csv` (30 rows); `politician/view_politician_risk_summary_sample.csv` (violation counts by category, 331 serving) | Party average yes, "last term" thin; member signs yes by category; no rule-level data |
| Member profile: party, constituency, first elected, attendance, votes against party, motions, questions, votes by subject, roles over time, latest activity | `view_riksdagen_politician_sample.csv` (born year, gender, days served, current assignments); `view_riksdagen_politician_experience_summary_sample.csv` (`roles_json`, `knowledge_areas_json`); risk summary (`annual_absence_rate`, `annual_rebel_rate`, `annual_vote_count`, `documents_last_year`); anomaly (`total_rebellions`); party-role file (motions, questions); members' voting history (server-checked, per vote) | Basics, figures and roles yes; constituency and photo not in exports; votes by subject only from the members' voting history; latest motions not supported |
| Minister profile: ministry, time in office, bills, questions answered on time, interpellations answered, bills passed | `view_riksdagen_goverment_role_member_sample.csv` (ministry, from/to, `total_propositions`, `total_government_bills`, 24 active); `ministry/view_ministry_decision_impact_sample.csv` (approval by ministry code) | Ministry, dates, bills yes; answers on time and interpellations answered not supported |

## Handoff Summary

- **Intent-relevant finding**: Every dashboard already runs on one shared section (`src/browser/dashboard-framework/render.ts`, fixed order finding → period → key figures → chart with "What this shows" → table → CSV) driven by a small `DashboardView` contract (`dashboard-framework/types.ts`), and the 10 subscriber pages already sit behind one gate (`src/browser/dashboards/gate.ts`, tiers in `access-policy.ts`). The board parts the intent needs (summary box, data date with citation, drill-down panel, chart states, related links) map to additions in that contract and renderer, built once. The main blockers are data, not code: the ballot-level export stops at 2025-02-26, several subscriber views read thin snapshots, and four drawn figures have no source ("questions answered on time", "interpellations answered", "latest bills/motions", "speeches"). No profile code exists.
- **Risks / follow-up**:
  - Risk dashboard prints invented per-rule scores and a random "ethics concerns" list beside real member names (`risk-dashboard.ts:236`, `:906-916`); with the open question on naming individuals, this must be removed in the Risk review whatever is decided.
  - The dashboard gate is a product gate only: every CSV stays public (`access-policy.ts` header). Profile "stats" read from public CSVs can be hidden in the UI but not protected; the voting record can be protected because it already comes through the server-checked `members-file` endpoint.
  - The free boards' data date will read early 2025 until the CIA ballot export is refreshed upstream; new data sources are out of scope, so this needs the maintainer's decision.
  - Moving content out of the older modules affects the Cypress per-chart specs and `csv-contracts.ts`, which pin today's canvases and columns.
