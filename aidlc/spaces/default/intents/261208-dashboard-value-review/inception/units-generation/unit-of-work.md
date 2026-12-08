# Units of work: subscriber value review of each dashboard (US-0106)

17 units, one per story group, with the shared group split into the dashboard framework and the profile foundation [Q1]. Every unit is code inside the one static site, so every unit is **embedded**: it is built by the site's prebuild and Vite build, and ships through the maintainer's existing deploy (`deploy-s3.yml`, dispatched by the maintainer). Components are those in `inception/domain-design/components.md`.

This file describes what each unit is and owns. It names no build order. The approved order is shared parts first, then the dashboards in hub order (requirements FR4.3); it is applied when Construction starts, within the dependencies in `unit-of-work-dependency.md`.

## Unit index

| Unit ID | Directory | Name | Kind | Stories | Size |
|---|---|---|---|---|---|
| U1 | u1-dashboard-framework | Dashboard framework parts | library | US1.1, US1.2, US1.3, US1.4, US1.6 | XL |
| U2 | u2-profile-foundation | Profile foundation | ui | US1.5 | L |
| U3 | u3-honest-data | Honest data | ui | US2.1 | M |
| U4 | u4-attendance | Attendance (free) | ui | US3.1 | S |
| U5 | u5-close-votes | Close votes (free) | ui | US4.1 | S |
| U6 | u6-government-alignment | Government alignment (free) | ui | US5.1 | S |
| U7 | u7-committee-workload | Committee workload (free) | ui | US6.1 | S |
| U8 | u8-parties | Parties | ui | US7.1 | L |
| U9 | u9-coalitions | Coalitions | ui | US8.1 | L |
| U10 | u10-committees | Committees | ui | US9.1 | L |
| U11 | u11-ministers | Ministers and the minister profile | ui | US10.1, US10.2 | XL |
| U12 | u12-politician | Politician and the member profile | ui | US11.1, US11.2 | XL |
| U13 | u13-election-cycle | Election cycle | ui | US12.1 | M |
| U14 | u14-pre-election | Pre-election | ui | US13.1 | M |
| U15 | u15-seasonal-patterns | Seasonal patterns | ui | US14.1 | M |
| U16 | u16-anomaly-detection | Anomaly detection | ui | US15.1 | L |
| U17 | u17-risk | Risk | ui | US16.1 | L |

Every unit needs a Construction design pass. As a `library`, U1 owes no screen design. The `ui` units follow their refined boards.

## Unit definitions

### U1 · u1-dashboard-framework (library)

- **Description:** the shared parts every dashboard and profile reuses.
- **Components:** DashboardFramework (contract and rendering), DashboardDataBuilder (dates file, size check, all-or-nothing write), DashboardAccessGate (the locked-view "what you get" list), and the new design tokens.
- **Owns and delivers:**
  - The optional view parts: summary, data date, citation, comparison, drill-down and related links.
  - Copy and Copy citation.
  - The drill-down panel with its three states, its focus rules and the toggle.
  - Chart states, and exact values beside bars.
  - Interface texts for all of these in 14 languages.
  - The dates file and its rule, and the 1 MB check on every prepared file.
  - The locked view's list.
  - The placeholder, comparison and party tokens.
  - US1.6: the local subscriber preview check and the story-record updates used by every later review.
  - The shared build and registry files split into one module per dashboard, found by a file pattern: `scripts/build-dashboard-summaries/build.ts`, `dashboard-views/summaries.ts`, `dashboard-views/index.ts` and `existing/common.ts`. Later units then add their own files and edit none of these.
  - As its first change, the requirement text updates agreed in Inception (FR2.2, FR6.1, FR6.2, FR6.3), so the build reference and the requirements agree.
- **Boundaries:** changes no dashboard's content. The four existing free views keep working unchanged.
- **Notes and constraints:**
  - Test-first: Vitest for every new part, plus the Cypress axe, tab-order and right-to-left specs.
  - Bring the framework files it changes into coverage at 80/80/70/70 (requirements [Q7]).
  - Render through DOM methods only.

### U2 · u2-profile-foundation (ui)

- **Description:** the shared profile layout with its free view, and the build that writes profile pages.
- **Components:** ProfilePageGenerator, ProfileView, DashboardDataBuilder (profile index, person figure files), DashboardAccessGate (profile entries).
- **Owns and delivers:**
  - One page per current member and minister (domain-design [Q5]), with the free part in HTML and labels translated in the browser.
  - The subscriber container, filled by ProfileView after the gate, and the voting record tab through `/api/members-file`.
  - The profile index.
  - Pages added to the Vite page sets and the sitemap.
  - A page count report, and a failure naming the person id on a bad record (NFR6).
- **Boundaries:** the dashboard-specific figures on each profile are filled in U11 (ministers) and U12 (members). U2 delivers the layout, the free basics, the free figure slot and the gate.
- **Notes and constraints:**
  - Person ids are opaque strings (FR6.7).
  - Keep the build inside its timeout.
  - The voting record is never read from a public file (FR6.4).

### U3 · u3-honest-data (ui)

- **Description:** removes every invented value before any dashboard review.
- **Components:** LegacyChartModules.
- **Owns and delivers:**
  - In `risk-dashboard.ts`: no `Math.random()` values, and no random "ethics" list.
  - In `coalition-dashboard.ts` and `anomaly-detection.ts`: no mock or synthetic fallback.
  - In `party-dashboard.ts`: no "Last updated" set to today.
  - A failed load in these modules shows the framework's existing failed state.
- **Boundaries:** removes and replaces with the failed state only. No redesign; the charts move later in their own units.
- **Notes and constraints:** add a test that fails when any dashboard module produces a displayed value from `Math.random()` or a hard-coded mock (FR2.1 pass criterion).

### U4–U7 · free dashboards (ui)

- **Description:** the interface fixes only, as drawn on each free board (FR3.1).
- **Components:** DashboardViews (the existing free view), DashboardDataBuilder (that dashboard's prepared files and date).
- **Owns and delivers:**
  - A one-line description, the finding as a sentence, the exact values and the data date.
  - "More charts" titles as questions, the chart states, and "More dashboards".
  - U4 also moves the member lookup onto the member risk summary (FR2.6). Member names stay plain text; U12 adds the profile links (AC3.1.5, AC11.2.5).
- **Boundaries:** no summary, key figures, comparison or drill-down. The tier stays free.
- **Notes and constraints:** approved by the maintainer on the local preview before the unit closes (FR3.2).

### U8–U17 · subscriber dashboards (ui)

- **Description:** one dashboard's review: its board, then the maintainer's decisions on figures and comparison form (FR4.2).
- **Components:**
  - DashboardViews: the main view, plus one view per kept "More charts" chart.
  - DashboardDataBuilder: that dashboard's module, with its summaries and drill-down item sets.
  - LegacyChartModules: the charts moved or deleted, and the module deleted when it is empty.
- **Owns and delivers:**
  - The summary, three or four key figures, the comparison, the drill-down and the moved charts (FR4.1, FR5.1).
  - Replaced figures shown to the maintainer before they are built (FR2.3).
  - U11 also fills the minister profile's figures, and U12 the member profile's figures (US10.2, US11.2). U12 also turns the member names on Attendance and Parties into profile links (AC11.2.5).
  - U11 and U12 are sized XL because each carries a dashboard review plus one profile's figures. The profile layout, page generation and gate are already in U2, so neither profile is split into a unit of its own.
  - U17 also starts its summary with "a prompt to look closer, not a judgement" (FR4.4).
- **Boundaries:** only that dashboard's page, view files, builder module and older module.
- **Notes and constraints:**
  - The test-first view tests run against fixtures.
  - Each older module file the unit touches comes into coverage.
  - Only targeted tests run during the unit.
  - Approved on the local preview before it closes (FR4.3).

## Sources

- components: `inception/domain-design/components.md` (seven components, file contracts).
- decisions: `inception/domain-design/decisions.md` ADR-001 to ADR-007, domain-design [Q5].
- requirements: `inception/requirements-analysis/requirements.md` FR1–FR7, NFR1–NFR7, requirements [Q7].
- stories: `inception/user-stories/stories.md` (16 groups).
- team-practices: `team.md` (TDD, coverage floor, maintainer deploys).
- [Q1] `units-generation-questions.md`.

## Assumptions & Open Questions

- [assumption] Size marks are relative (S to XL), for comparing units, not for scheduling.
- [assumption] Interface text keys are added under each dashboard's own prefix, so the shared language files are not a code dependency.
