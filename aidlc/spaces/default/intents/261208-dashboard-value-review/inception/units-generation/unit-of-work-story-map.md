# Story map: subscriber value review of each dashboard (US-0106)

## Story to unit

| Story | Unit ID | Directory | Reached through |
|---|---|---|---|
| US1.1 | U1 | u1-dashboard-framework | existing: the 14 dashboard pages (`dashboards/*.html`, `politician-dashboard.html`) |
| US1.2 | U1 | u1-dashboard-framework | existing: the 14 dashboard pages (`dashboards/*.html`, `politician-dashboard.html`) |
| US1.3 | U1 | u1-dashboard-framework | existing: the 14 dashboard pages (`dashboards/*.html`, `politician-dashboard.html`) |
| US1.4 | U1 | u1-dashboard-framework | existing: the 14 dashboard pages (`dashboards/*.html`, `politician-dashboard.html`) |
| US1.5 | U2 | u2-profile-foundation |  |
| US1.6 | U1 | u1-dashboard-framework | existing: the local subscriber preview (`builds/local-subscriber-preview.mjs`) and `docs/features/` |
| US2.1 | U3 | u3-honest-data |  |
| US3.1 | U4 | u4-attendance |  |
| US4.1 | U5 | u5-close-votes |  |
| US5.1 | U6 | u6-government-alignment |  |
| US6.1 | U7 | u7-committee-workload |  |
| US7.1 | U8 | u8-parties |  |
| US8.1 | U9 | u9-coalitions |  |
| US9.1 | U10 | u10-committees |  |
| US10.1 | U11 | u11-ministers |  |
| US10.2 | U11 | u11-ministers |  |
| US11.1 | U12 | u12-politician |  |
| US11.2 | U12 | u12-politician |  |
| US12.1 | U13 | u13-election-cycle |  |
| US13.1 | U14 | u14-pre-election |  |
| US14.1 | U15 | u15-seasonal-patterns |  |
| US15.1 | U16 | u16-anomaly-detection |  |
| US16.1 | U17 | u17-risk |  |

## Cross-cutting concerns

These are not stories. They span units and are carried by every unit that touches them, without a row of their own:

| Concern | Source | Carried by |
|---|---|---|
| 14 languages and right-to-left | NFR2 | every unit adding text |
| Accessibility (axe zero violations, light and dark) | NFR1 | every unit with a page |
| Phone width 360 px | NFR3 | every unit with a page |
| Coverage of touched dashboard files | NFR5, requirements [Q7] | every unit |
| Story records (US1.6 process) | FR7.2 | set up in U1, applied at every unit's approval |

## Order of work inside each unit

The team practice is TDD, so every unit follows the same inner order:

1. Write a failing Vitest test, or a Cypress spec for behaviour a visitor sees.
2. Implement until it passes, then refactor.
3. Run targeted tests only.
4. Show it to the maintainer on the local subscriber preview.

Inside the units:

- **U1:** the contract types first, then the builder's dates file and size check, then rendering of the new parts, then the panel states and focus, then Copy, then the locked view list and tokens.
- **U2:** the profile index and person files first, then the page generator, then ProfileView and the gate entries.
- **U3:** the "no invented values" test first, then one module at a time.
- **U4–U17:** the builder module and fixtures first, then the main view, then the drill-down, then each kept "More charts" view (or delete it), then the page, then the maintainer review.

## Coverage verification

- All 23 stories are assigned to a unit, and none is unassigned.
- Every unit, U1 to U17, has at least one row.
- US1.6 is a maintainer process story, assigned to U1, where the preview check and the story-record steps are set up.

## Sources

- stories: `inception/user-stories/stories.md`.
- requirements: `inception/requirements-analysis/requirements.md` (NFR1–NFR5, FR7.2).
- components: `inception/domain-design/components.md`.
- decisions: `inception/domain-design/decisions.md`.
- team-practices: `team.md` Testing Posture (TDD).
- [Q1] `units-generation-questions.md`.

## Assumptions & Open Questions

- None beyond those in `unit-of-work.md`.
