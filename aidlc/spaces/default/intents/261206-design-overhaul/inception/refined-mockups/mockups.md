# Refined Mockups: US-0405 design overhaul

The refinements are drawn as rendered pages on the Direction A design canvas, https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC, in a new row titled "Direction A: refined (dark theme, phone tables, states, subscriber gate)". [Q7] Two pages from Rough Mockups were corrected where they stand. A copy of each changed page's source is kept in this record under `canvas/`.

Built from `wireframes.md` (wireframes) and `user-flow.md` (user-flow), `stories.md` (stories) and `requirements.md` (requirements).

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Corrections`: "ALWAYS make rough mockups as real rendered visual directions (HTML pages on a private design canvas, built with the frontend-design skill), never text-only wireframes."
- [Q1]–[Q8] `refined-mockups-questions.md` in this folder.

## What was drawn or changed

| Board | File | What it settles | Source |
|---|---|---|---|
| Homepage, dark theme | `A-Home-Dark.dc.html` | The dark palette on the header, Subscribe button and homepage | [Q4] |
| Article, dark theme | `A-Article-Dark.dc.html` | The dark palette on a long reading page with the vote table | [Q4] |
| Wide tables at 360 px | `A-Tables-Phone.dc.html` | Hub, open data downloads, privacy companies and article votes as stacked rows | [Q3] |
| Subscriber dashboard, not subscribed | `A-Dashboard-Gated.dc.html` | What a visitor without a subscription sees on one of the 10 subscriber dashboards | [Q1] [Q8] |
| Members' area and account states | `A-Account-States.dc.html` | Signed out, session ended, subscription ended, service unavailable, and checking | [Q5] |
| Dashboard hub (corrected) | `A-Dashboards-Hub.dc.html` | The drawn split stays: 4 free, 10 marked Subscribers with a lock icon | [Q1] [Q8] |
| Open data (corrected) | `A-OpenData.dc.html` | Licence links to the Riksdag's open data terms; "Last updated" is each file's build date | [Q2] |

The pages drawn in Rough Mockups and earlier stay as they were. Every new text is written in all 14 languages when it is built. [memory:M1]

## Points carried from Rough Mockups, now settled

These are the points that `stories.md` US2.2 AC2.2.2 and `requirements.md` FR3.8 say must be settled before their pages are built. All of them are settled here, in this stage, so they come before any page in Construction (User Stories review R-01).

| Point | Decision | Where |
|---|---|---|
| Tagline | "Sweden's parliament, explained. Open source." (settled at Approval & Handoff) | every board's header |
| Phone views of wide tables | Each row becomes a block: the row heading first, then each column as a label and value. No sideways scrolling. | `A-Tables-Phone` [Q3] |
| Dark mode and the dark Subscribe colour | Ground #15191f, text #eef0f3, links and a filled Subscribe button #8fb0ff with dark text | `A-Home-Dark`, `A-Article-Dark` [Q4] |
| Account states | All four notices plus "checking", in the site's current wording | `A-Account-States` [Q5] |
| Open data placeholders | Licence: the Riksdag's open data terms, with a link. Date: build date, filled in at build time | `A-OpenData` [Q2] |
| Free/subscriber split | As drawn: 4 free, 10 for subscribers, and the gating is built in this work | `A-Dashboards-Hub`, `A-Dashboard-Gated` [Q1] [Q8] |

## Scope change: subscriber dashboards

Today all 13 dashboard pages and the politician dashboard are free. No dashboard is gated: `data-rm-members-label` is only a menu label, and the members' gate in `src/browser/members/gate.ts` guards the members' area only. Scope Definition Q6 said dashboards and billing work exactly as today. You chose to keep the drawn split [Q1] and to gate the 10 dashboards in this work [Q8]. That is a new requirement, and this section records where it came from.

- **Free:** Attendance, Close votes, Government alignment, Committee workload.
- **Subscribers:** Parties, Coalitions, Committees, Ministers, Members (the politician dashboard), Election cycle, Before the election, Seasonal patterns, Unusual activity, Risk indicators.
- **What a visitor without a subscription sees:** the dashboard's name and summary, a "For subscribers" notice with Subscribe and Sign in, what the dashboard offers, and links to the free dashboards (`A-Dashboard-Gated`). Signed-in visitors whose subscription has ended see the "subscription ended" notice instead.
- **For Domain Design to settle:**
  - The dashboard data is published as CSV on the open data page and in the repository. A gate in the browser alone hides the charts but not the data.
  - Domain Design has to decide what is protected (the charts or the data) and where the check runs.
  - It also has to decide whether the open data downloads for those dashboards stay public.

## What counts as a match

When a built page is checked against its board, the maintainer judges the match side by side. There is no fixed list of elements [Q6]. User Stories review R-02 asked for a fixed rule, and this keeps it as an accepted risk. US2.2 remains the place where each difference is agreed or rejected.

## Assumptions & Open Questions

- [assumption] The licence wording links to the Riksdag's own open data page. The maintainer confirms the exact terms before release.
- [assumption] Sizes and dates in the drawings are sample values. The build fills in the real ones.
