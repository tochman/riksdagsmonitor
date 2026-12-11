# Requirements: subscriber value review of each dashboard (US-0106)

Built on `intent-statement.md` (`ideation/intent-capture/intent-statement.md`), `scope-document.md` (`ideation/scope-definition/scope-document.md`), the approved boards in `wireframes.md` (`ideation/rough-mockups/wireframes.md`) and `initiative-brief.md`, the code knowledge base (`aidlc/spaces/default/codekb/riksdagsmonitor/`: `business-overview.md`, `architecture.md`, `code-structure.md`, `api-documentation.md` section 7, `code-quality-assessment.md` Dashboard Findings D1–D12), and the answers in `requirements-analysis-questions.md`.

## Sources

- [desc] Initial description: "US-0106: review each of the 14 dashboards one at a time with the maintainer, then update its interface elements and the data it presents so every dashboard adds more value for subscribers. The maintainer goes through every dashboard one at a time."
- [scope] Workflow-selected scope: `ui-redesign`.
- intent-statement: problem, target readers, success measure, free and subscriber split, hub order, out-of-scope list.
- scope-document: the review checklist, how a review works, constraints, value stream.
- wireframes: the approved boards (https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25), the shared dashboard and profile layouts, chart states, phone view, partly free profiles.
- initiative-brief: "The boards are the build reference"; build order shared parts first, then the 14 dashboards in hub order [brief Q1, Q2]; Risk member scores decided in the Risk review [brief Q3].
- codekb: `api-documentation.md` §2 (view contract), §5 (members file), §6 (markup contracts), §7 (CIA exports and data support); `code-quality-assessment.md` D1–D12, TD-21 to TD-30; `architecture.md` Dashboards Layer.
- [Q1]–[Q7] `requirements-analysis-questions.md` in this folder.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/team.md#Testing Posture`: TDD; coverage floor 80/80/70/70, never lowered.

## Intent analysis

Subscribers (journalists and editors, political analysts and public-affairs professionals, researchers and students, engaged citizens before the 2026 election) find that the dashboards show too little they can't get elsewhere, and what they do show is hard to read or act on (intent-statement). The goal is that each of the 14 dashboards passes the maintainer's checklist review: a plain-language summary, quotable key figures with the data date, a trend or comparison, and drill-down from a chart to what is behind it (scope-document). The free dashboards get the readability fixes only. Member and minister profiles are added as the drill-down destinations, partly free (wireframes).

Request type: enhancement of an existing, integrated system (brownfield). Scope: multi-component (dashboard framework, 14 dashboard pages and views, data summaries build step, new profile pages, interface text in 14 languages). Depth: Standard.

## Functional requirements

### FR1 Shared dashboard building blocks

Built once, before any dashboard review, exactly as drawn on the Dashboard and Profile boards, and reused by every dashboard (brief Q1; codekb D1).

- **FR1.1** The dashboard view contract (`src/browser/dashboard-framework/types.ts`) shall carry a summary, key figures with a data date and citation, drill-down items for each chart value, and related-dashboard links, so a view supplies them and the framework renders them (codekb D2). Pass: a view that supplies each part renders it in the board's order; a view that omits an optional part renders without it and without an empty box.
- **FR1.2** Subscriber dashboards shall show an "In short" box of two or three sentences under the name and description, above the key figures (scope-document checklist; wireframes Q6).
- **FR1.3** Subscriber dashboards shall show a row of three or four key figures, each with a one-line meaning, followed by "Data as of <date>. Source: CIA open data" and a "How to cite this" line (scope-document; wireframes Q7).
- **FR1.4** Every chart and every key-figure row shall show the data date as the date of the newest record in the data that chart or row shows [Q4]. Pass: for a chart of session 2023/24 ballots, the date shown is the last `vote_date` in that session's rows, not the extraction date and not today's date.
- **FR1.5** On subscriber dashboards, every bar or column of the main chart shall be a button. Picking one opens a drill-down panel under the chart that lists the members, votes, documents or causes behind it, each as a link, with a Close button and a link to the full list. Picking the same bar again closes it (wireframes Q4).
  - Given a subscriber on a dashboard, when they pick a bar, then the panel opens with that bar's items, the bar states it is pressed, and focus moves to the panel heading.
  - Given the panel is open, when they pick the same bar or Close, then the panel closes and focus returns to the bar.
  - Given a bar with no items behind it, when it is picked, then the panel says there is nothing behind this value and why, rather than showing an empty list.
- **FR1.6** Each chart panel shall have three distinct states besides the loaded state, as drawn on the Chart states board: loading (placeholder bars and a status line), failed (what failed, that the rest of the page works, Try again, and a link to the open data page) and no data for the chosen filter (why, plus a next action). The heading and data date stay in place in every state (wireframes Q5).
  - Given one data file fails to load, when the page renders, then only the charts that need that file show the failed state and every other part of the page renders normally.
- **FR1.7** All 14 dashboards shall get the interface fixes: a one-line description under the name, the main finding written as a sentence heading, the exact value beside each bar, the data date under every chart, the "More charts" titles rewritten as plain questions, and a "More dashboards" section (wireframes, interface fixes).
- **FR1.8** A shared profile layout shall be built as drawn on the Profile board, with its free view (brief Q1; wireframes).

### FR2 Honest data

- **FR2.1** Before the first dashboard review starts, every invented value shall be removed: the random numbers in `risk-dashboard.ts` (including the random "ethics" top 10 beside real member names), the mock fallback in `coalition-dashboard.ts`, the synthetic fallback in `anomaly-detection.ts`, and the "Last updated" that shows today's date in `party-dashboard.ts` [Q3] (codekb D4, TD-21). Pass: no dashboard module calls `Math.random()` to produce a displayed value, no displayed value comes from a hard-coded mock dataset, and a failed load shows the FR1.6 failed state.
- **FR2.2** Findings and default periods built on the per-ballot export shall describe the newest complete session (2023/24) rather than "this session", and the data stays as it is [Q1] (codekb D3). Pass: no finding on these dashboards says "this session" about 2024/25 while that session holds one ballot.
- **FR2.3** A drawn figure that no CIA export supports (questions answered on time, interpellations answered, latest bills from a ministry, a member's latest motions, speeches, constituency, photo) shall be replaced in that dashboard's or profile's review by the nearest figure the data supports, and the replacement shall be shown to the maintainer before it is built [Q2] (codekb §7.3, D7).
- **FR2.4** Every displayed figure shall trace to a named CIA export and column; a figure with a zero or empty denominator shows "n/a", and an unknown value is never shown as 0 (corner checklist: numbers).
- **FR2.5** The Ministers main view shall read the ministry productivity matrix (11 ministries by year) instead of the ministry effectiveness file, which holds one ministry (codekb D5; board "bills per ministry").
- **FR2.6** Per-member figures (Attendance member lookup, profile figures) shall read the member risk summary (410 members) instead of the behavioural trends file (26 members) (codekb D6).

### FR3 Free dashboards (Attendance, Close votes, Government alignment, Committee workload)

- **FR3.1** The four free dashboards shall get the FR1.7 interface fixes and the FR1.6 chart states only. They show no summary box, key figures, comparison or drill-down, and their free or subscriber status does not change (intent-statement Q5; scope-document).
- **FR3.2** Each free dashboard is judged against the interface parts of the checklist and approved by the maintainer before the next dashboard starts (scope-document assumption; intent-statement Q7).

### FR4 Subscriber dashboards (Parties, Coalitions, Committees, Ministers, Politician, Election cycle, Pre-election, Seasonal patterns, Anomaly detection, Risk)

- **FR4.1** Each subscriber dashboard shall show the FR1.2 summary, FR1.3 key figures, a trend or comparison, and the FR1.5 drill-down, built to its approved board; the starting content per dashboard is the board description in `wireframes.md` (scope-document checklist; brief).
- **FR4.2** The comparison form (last-term bar, period or measure switch, or side-by-side columns) and the figures for each dashboard are settled in that dashboard's review with the maintainer; any change from the board that real data forces is shown before it is built (scope-document Q2, Q3; brief).
- **FR4.3** Dashboards are reviewed one at a time in hub order, after the shared building blocks; each is marked done only when the maintainer approves it (intent-statement Q6, Q7; brief Q2).
- **FR4.4** On Risk, the summary shall first say that a score is a prompt to look closer, not a judgement; whether member-level scores are named is decided in the Risk review (wireframes; brief Q3).

### FR5 "More charts"

- **FR5.1** Each older "More charts" chart that the maintainer keeps in its dashboard's review shall be moved into the shared dashboard framework (as a view or view part with the FR1.7 fixes and FR1.6 states); each one the maintainer drops shall be removed with its code [Q6] (codekb D10, TD-25). Pass: after a dashboard is approved, none of its kept charts is drawn by the older module's own rendering, colours, text or loading.

### FR6 Member and minister profiles

- **FR6.1** Every current member of the Riksdag shall have a member profile page, generated at build time as one page per person and language [Q5] (wireframes; codekb D8).
- **FR6.2** Every current minister shall have a minister profile page, generated the same way [Q5].
- **FR6.3** Each profile shall show, free to everyone, the basics: breadcrumb, name, role line, party, constituency or ministry, years in office, and committees and roles (or offices held). Subscribers also see the summary, key figures with data date and citation, the subject bars and latest activity. Non-subscribers see, in their place, the panel "Stats and voting record are for subscribers", listing what a subscriber gets, with Subscribe and Sign in (wireframes, free view). The one free figure drawn on the refined profile boards is also shown to everyone (updated 2026-12-10, refined mockups [Q3] B).
  - Given a visitor without a subscription, when they open a profile, then they see the basics and the subscriber panel, and no subscriber figure is in the page.
  - Given a subscriber, when they open the same profile, then they see the full profile and no subscriber panel.
- **FR6.4** A member's voting record on the profile shall be read through the existing server-checked members' file (`/api/members-file`, `voting-history/<person id>.json`), never from a public file (codekb §5, D9).
- **FR6.5** The Politician dashboard drill-down and the member lists on Parties, Risk and Attendance shall link to the member's profile; the Ministers dashboard shall link to the minister's profile. A name with no profile page (for example a former member) is shown as plain text, not as a broken link (wireframes; corner checklist: dangling reference).
- **FR6.6** A profile field the data does not hold (constituency, photo, questions answered on time, interpellations answered) follows FR2.3 [Q2]; a member with no value for a figure shows "n/a" with a reason, not 0.
- **FR6.7** Person ids shall be handled as opaque strings (leading zeros and length kept) in page names, links and data joins (corner checklist: external ids).

### FR7 Review and record keeping

- **FR7.1** Each dashboard and profile change is built test-first and shown to the maintainer on the local subscriber preview before approval (scope-document, value stream).
- **FR7.2** The story's status in `docs/features/`, its epic's status line and `docs/FEATURES.md` follow the project's story lifecycle rule; the story stays in progress until all 14 dashboards are approved (project rule; intent-statement Q3).

## Non-functional requirements

- **NFR1 Accessibility.** Every new or changed page meets WCAG 2.1 AA: the keyboard order and landmarks drawn for each screen in `wireframes.md`; every bar button and switch option states pressed or not; text contrast at least 4.5:1; no status shown by colour alone; placeholder animation stops when reduced motion is asked for; touch targets at least 44 px at 360 px width. Pass: the Cypress axe check reports zero violations on every changed page in light and dark themes (team rules; wireframes).
- **NFR2 Languages.** All new and changed page text exists in all 14 languages, with right-to-left layout for Arabic and Hebrew, and `check-interface-text` passes [memory:M1] (codekb D11).
- **NFR3 Phone width.** Every changed page works at 360 px as drawn on the Parties phone board: figures stack one per row, bars keep labels and values, the drill-down panel is full width, with no sideways page scroll other than a column row that scrolls by design (wireframes Q5).
- **NFR4 Data size.** No dashboard or profile page downloads a row-level export in the browser. Drill-down and profile data come from files prepared at build time, and no single data file a page fetches is larger than 1 MB (codekb §7.2: the ballot export is 14 MB and the decisions export 11 MB). Lighthouse CI thresholds stay as configured.
- **NFR5 Tests.** Every change follows TDD: a failing Vitest test or Cypress spec first, then the code [memory:M2]. Every dashboard file this work changes or adds is brought into unit coverage when it is touched, at the current floor (lines 80, statements 80, functions 70, branches 70), and the floor is never lowered [Q7]. Per-dashboard work runs targeted tests; the full suite runs once before merge.
- **NFR6 Build time.** With profile pages added, the full CI build stays inside the 90-minute timeout, and the profile generation step reports how many pages it wrote and fails, naming the person id, on a record it cannot render (team rules; Q5).
- **NFR7 Access split.** Subscriber-only dashboard parts render only for a subscriber according to the existing dashboard gate; the member voting record is checked on the server (codekb §5, §6, D9).

## Constraints

- Only the maintainer decides and approves the changes to each dashboard and profile (intent-statement Q7).
- The approved boards are the build reference; any change that real data or code forces is shown to the maintainer before it is built (brief; maintainer's message of 2026-12-08).
- Data comes only from the CIA exports the site already uses (intent-statement Q8; scope-document).
- The dashboard hub page, navigation, pricing, plans and the free or subscriber status of the 14 dashboards stay unchanged (intent-statement Q8).
- Team and project rules: TDD, coverage floor kept, no TypeScript `any`, all 14 language variants, human review and DCO sign-off on AI-assisted code, the change is classified under the Hack23 change rules, and production deploys and releases are the maintainer's (team and project rules).
- No deadline (scope-document Q5).

## Assumptions

- [assumption] Profiles cover current members (about 350) and current ministers (24) only, as the profile question was framed; former members get no profile page and appear as plain text (FR6.5). Reason: [Q5] was asked and answered for current members and ministers.
- [assumption] The CIA exports are public open data, so the dashboard gate controls what is rendered, not who can fetch the CSV files; only the member voting record is protected on the server (codekb §5, §6).
- [assumption] The 1 MB limit in NFR4 is a default chosen from the size of today's summary files; the maintainer can change it.
- [assumption] Exactly which profile fields count as free basics, and the drill-down panel's loading, error and no-data states, are drawn in Refined Mockups (brief, Assumptions).
- [assumption] The orphan scripts `scripts/coalition-dashboard.ts` and `scripts/committees-dashboard.ts` are not edited by this work (codekb D12).

## Out of scope

- New data sources beyond the CIA exports already used, including refreshing the per-ballot export [Q1] (intent-statement Q8).
- Changes to pricing, plans, or which dashboards are free (intent-statement Q8).
- New dashboards (intent-statement Q8).
- Changes to the dashboard hub page and navigation (intent-statement Q8).
- A CSV data download as a checklist item (scope-document Q1).
- Profiles for former members (assumption above).
- Removing the coverage exclusion for dashboard files this work does not touch, and raising the coverage floor [Q7].

## Assumptions & Open Questions

- Open: whether member-level risk scores are named on Risk is decided in the Risk review (brief Q3).
- Open: whether the locked view of a subscriber dashboard mentions the new parts is decided in Refined Mockups (brief, mockups review R-04).
- Open: the replacement figure for each unsupported figure (FR2.3) is decided in that dashboard's or profile's review.
- Open: the comparison form and figures for each subscriber dashboard are decided in its review (FR4.2).
