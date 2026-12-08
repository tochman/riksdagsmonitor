# Refined Mockups Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- Upstream: `wireframes.md` (wireframes) "Points to settle in Refined Mockups", its review findings R-02 to R-05, `stories.md` (stories) US2.2 AC2.2.2 and review findings R-01 and R-02, `requirements.md` (requirements) FR3.8.
- Checked in the repo on 2026-12-06:
  - `dashboards/` holds 13 dashboard pages, and none is gated. `data-rm-members-label` is only the menu label, and the members' gate (`src/browser/members/gate.ts`) guards the members' area only.
  - `open-data/index.html` states no licence.

## Q1. [Design] The hub mockup marks 4 dashboards free and 10 for subscribers, but today all 13 are free. What should the hub show?

A. No access column: all dashboards are free, as today
B. An access column showing "Free" on every row, ready for later gating
C. Keep the drawn split (this would change behaviour, which the scope rules out)
D. No preference
X. Other (please specify)

[Answer]: C

## Q2. [Design] The open data page names no licence, and the mockup has a `[Licence]` placeholder and placeholder dates. What goes in those columns?

A. Licence: the Riksdag's open data terms for the source data, with a link. "Last updated": the date each file was built, filled in at build time
B. Drop the licence column; keep "last updated" from build time
C. Drop both columns
D. No preference
X. Other (please specify)

[Answer]: A

## Q3. [Design] How should wide tables (hub, open data downloads, privacy companies, article vote table) look at 360 px?

A. Each row becomes a stacked block (label: value), with the row heading first; no sideways scrolling
B. The table scrolls sideways inside its own box, with the first column fixed
C. Less important columns are hidden on phones
D. No preference
X. Other (please specify)

[Answer]: A

## Q4. [Design] What should dark mode look like? (No page has been drawn dark yet; the dark Subscribe colour is a must-have.)

A. Ink ground #15191f with off-white text, a lighter civic blue for links and actions, the same fine rules in a muted grey, and a filled light-blue Subscribe button; drawn for the header, homepage and one article
B. A pure black ground with white text
C. A dark blue-grey ground
D. No preference
X. Other (please specify)

[Answer]: A

## Q8. [Product] Follow-up to Q1: keeping the drawn split means 10 of today's free dashboards would need a subscription. Scope Definition Q6 said data, dashboards, billing and alerts work exactly as today. How should this be settled?

A. Change the scope: gate the 10 dashboards in this work (signed-out or unsubscribed visitors see the members' notice), with the 4 drawn as free staying free
B. Show the split on the hub only as a plan, and gate the dashboards in a separate piece of work later; until then the hub shows them all as free
C. Drop the access column after all (Q1 A)
D. No preference
X. Other (please specify)

[Answer]: A

## Q5. [Design] Which extra account and members' states should be drawn? (They already exist in the code as notices.)

A. All four: signed out, sign-in link expired, no subscription or a lapsed one, and service unavailable, each as a notice in the Direction A style
B. Only signed out and expired link
C. None; the text notices are enough
D. No preference
X. Other (please specify)

[Answer]: A

## Q6. [Design] What counts as "matches the mockup" when a page is checked? (User Stories review R-02)

A. A side-by-side at 360 px and 1600 px, comparing a fixed list: layout order, type (family, size, weight), content width and edges, spacing between sections, colours, rules and table style. Any difference not on your agreed list fails
B. Your judgement alone, no fixed list
C. Automated screenshot comparison with a tolerance
D. No preference
X. Other (please specify)

[Answer]: B

## Q7. [Design] How should these refinements be shown?

A. Drawn as rendered pages on the Direction A canvas (dark views, 360 px views of the table pages, account states, the corrected hub and open data), plus the written specs
B. Written specs only, no new drawings
C. Drawings only for dark mode and the phone tables
D. No preference
X. Other (please specify)

[Answer]: A
