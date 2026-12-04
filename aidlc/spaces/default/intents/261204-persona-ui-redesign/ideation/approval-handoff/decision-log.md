# Decision Log: Persona-led interface redesign (US-0403)

Every decision made during Ideation, in order. The maintainer made all of them (`stakeholder-map.md`: sole decider).

| # | Date | Stage | Decision | Source |
|---|---|---|---|---|
| D1 | 2026-12-04 | Plan | Custom 12-stage plan "ui-redesign", saved as a reusable scope | Plan approval |
| D2 | 2026-12-04 | Plan | Cut Reverse Engineering and Refined Mockups; Rough Mockups must produce real rendered visual directions | Plan change |
| D3 | 2026-12-04 | Intent Capture | The problem is clutter | `intent-statement.md` [Q1] |
| D4 | 2026-12-04 | Intent Capture | All three audiences count equally | `intent-statement.md` [Q2] |
| D5 | 2026-12-04 | Intent Capture | Success: three clicks per audience, WCAG 2.1 AA, 14 languages with RTL | `intent-statement.md` [Q3] |
| D6 | 2026-12-04 | Intent Capture | The maintainer decides alone; no other stakeholders | `stakeholder-map.md` |
| D7 | 2026-12-04 | Intent Capture | Calmer tone, paid features and new dashboards are all part of this work | `intent-statement.md` |
| D8 | 2026-12-04 | Scope Definition | Every existing page is in scope | `scope-document.md` |
| D9 | 2026-12-04 | Scope Definition | Paid analysis is a subscription with accounts and a members' area | `scope-document.md` |
| D10 | 2026-12-04 | Scope Definition | New dashboards use existing CIA data only | `scope-document.md` |
| D11 | 2026-12-04 | Scope Definition | One release, nothing slips, no deadline; foundations first | `scope-document.md`, `intent-backlog.md` |
| D12 | 2026-12-04 | Rough Mockups | Keep only the name; explore civic and friendly directions; light theme default; homepage sections don't name audiences | `rough-mockups-questions.md` |
| D13 | 2026-12-04 | Rough Mockups | Saved for the project: rough mockups are always real rendered pages, never text-only | Project rules |
| D14 | 2026-12-04 | Approval & Handoff | Direction A, The Chamber, goes forward | [Q1] |
| D15 | 2026-12-04 | Approval & Handoff | Scope change: Learn section with lessons kept, added as backlog item 9 | [Q2]; `scope-document.md`, `intent-backlog.md` |
| D16 | 2026-12-04 | Approval & Handoff | Domain Design covers the subscription's design; no extra design stages | [Q3] |
| D17 | 2026-12-04 | Approval & Handoff | Fix the mockup review findings before handoff | [Q4]; `wireframes.md` |

## How the review findings were fixed (D17)

| Finding | Fix |
|---|---|
| R-01 subscription screens missing | Subscribe and members' area screens drawn for Direction A; signed-in header shown |
| R-02 Learn not in scope | Kept as a scope change (D15); Learn screen drawn |
| R-03 RTL, long labels, skip link, theme, contrast | Arabic RTL homepage and German news list drawn; skip link on every page; theme switch kept with a dark palette; contrast table with ratios in `wireframes.md` |
| R-04 sources outside the record | Page sources copied into `ideation/rough-mockups/canvas/` |
| R-05 B's researcher figures | No longer applies: B was not chosen |
| R-06 A's empty state | German news list shows A's empty state with English and Swedish links |
| R-07 page frames and clicks | Table of every page type with its frame, and a click table per audience, in `wireframes.md` |
| R-08 citations | Success measures cited by file (`intent-statement.md`) instead of a bare [Q3] |
| R-09 data source | Assumption added: hemicycle uses seats per party; findings come from existing CIA vote data, with a fallback |
| R-10 mixing A and B | No longer applies: A chosen without a mix |

## Sources

- Initial description: persona-led UI redesign, US-0403 [desc]
- `intent-statement.md`, `stakeholder-map.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`, `approval-handoff-questions.md`

## Assumptions & Open Questions

None.
