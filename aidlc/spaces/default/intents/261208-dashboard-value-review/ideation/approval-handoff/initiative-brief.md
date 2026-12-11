# Initiative Brief: subscriber value review of each dashboard (US-0106)

Compiled from `intent-statement.md`, `stakeholder-map.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`, `user-flow.md` and the answers in `approval-handoff-questions.md`.

## Sources

- [desc] Initial description: review each of the 14 dashboards one at a time and update its interface elements and the data it presents, so every dashboard adds more value for subscribers.
- [scope] Workflow-selected scope: `ui-redesign`.
- intent-statement, stakeholder-map (intent-capture); scope-document, intent-backlog (scope-definition); wireframes, user-flow and the design canvas https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25 (rough-mockups).
- [Q1]–[Q3] `approval-handoff-questions.md` in this folder; the maintainer's message of 2026-12-08: "make sure you follow these mock closely. we want to avoid rework".

## Intent and problem

From a subscriber's point of view the dashboards show too little that a subscriber can't get elsewhere, and what they do show is hard to read or act on (intent-statement). The readers are journalists and editors, political analysts and public-affairs professionals, researchers and students, and engaged citizens ahead of the 2026 election (intent-statement, stakeholder-map). The maintainer alone decides and approves each change (stakeholder-map).

## Market validation

No market research stage ran for this scope. The value case rests on the maintainer's judgement against the review checklist (scope-document).

## Feasibility and risk highlights

No feasibility stage ran. Known risks, carried from the mockups review:

- **Data support:** some drawn figures may not exist in the current CIA exports (for example "questions answered on time"). Such a figure is dropped or replaced in that dashboard's review, with the maintainer's approval (user-flow Flow 3; wireframes).
- **Naming individuals on Risk:** whether member-level risk scores are shown is decided in the Risk review [Q3].
- **Rework:** avoided by building to the approved boards, and by building the shared parts once, first [Q1].

## Scope boundary

- **In:** all 14 dashboards in hub order. The 4 free dashboards get interface fixes only; the 10 subscriber dashboards get interface fixes plus added data. Each is judged against the checklist: plain-language summary, quotable key figures with the data date, a trend or comparison, and drill-down (scope-document).
- **Added at the mockups stage:** member and minister profiles as the drill-down destinations of the Politician and Ministers dashboards, partly free: the basics are free, and the stats and voting records are for subscribers (wireframes).
- **Out:** new data sources, pricing and plan changes, new dashboards, and hub and navigation changes. The one exception to the free-set rule is the profiles (scope-document; wireframes).

## Concept visuals

The approved design canvas https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25 holds 25 boards: the 14 dashboards, the shared dashboard layout, a 360 px phone view, chart states, the shared profile layout, and the member and minister profiles in subscriber and free views (wireframes).

**The boards are the build reference.** Refined Mockups and Construction follow them closely: layout, sections, order, wording style and states as drawn. Any change that real data or code forces is shown to the maintainer before it is built. Sample names and figures are replaced by real data.

## Team plan

AI agents build, and the maintainer reviews, approves, merges, deploys and releases (team rules). No team-formation stage ran. The build order is:

1. Shared building blocks, built exactly as drawn on the Dashboard and Profile boards: summary box, key-figure row with data date and citation line, drill-down panel, chart states, and the profile layout with its free view [Q1].
2. The 14 dashboards in hub order, reusing those parts. The member profile is built in the Politician review and the minister profile in the Ministers review [Q2].
3. When all are approved, the maintainer merges and releases.

## Go/no-go recommendation

**Go.** The scope, the checklist and the visual reference are approved, the order is fixed, and the open questions sit with named reviews.

## Assumptions & Open Questions

- [assumption] Exactly which profile fields count as free basics is settled in Refined Mockups (wireframes).
- [assumption] Refined Mockups draws the loading, error and no-data states of the drill-down panel and key-figure row. They follow the drawn chart-panel states (mockups review R-02).
- Open: whether member-level risk scores are shown is decided in the Risk review [Q3].
- Open: whether the locked view of a subscriber dashboard should mention the new parts is decided in Refined Mockups (mockups review R-04).
