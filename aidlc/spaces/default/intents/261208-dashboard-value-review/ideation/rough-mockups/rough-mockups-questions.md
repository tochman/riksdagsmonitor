# Rough Mockups Questions: subscriber value review of each dashboard (US-0106)

## Sources

- [desc] Initial description: the maintainer wants to review each of the 14 dashboards one at a time and update its interface elements and the data it presents, so every dashboard adds more value for subscribers.
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Corrections`: "ALWAYS make rough mockups as real rendered visual directions (HTML pages on a private design canvas, built with the frontend-design skill), never text-only wireframes."
- Upstream: `intent-statement.md` (intent-statement), `scope-document.md` (scope-document) and `intent-backlog.md` (intent-backlog). The scope document's review checklist asks each subscriber dashboard for a plain-language summary at the top, quotable key figures with the date of the data, trends over time or comparisons, and drill-down from a chart to the members, votes or documents behind it. Free dashboards get interface fixes only.

Background for these questions (not a source): today each dashboard page shows its name (h1), one headline finding with the main chart (h2), a "More charts" section and "More dashboards" links; subscriber dashboards also carry a "What you get with this dashboard" panel. The Direction A canvas "Riksdagsmonitor design directions" (https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC) already holds the generic dashboard pattern (A-Dashboard) and the hub.

## Q1. [Design] What should the mockups in this stage cover?

Each dashboard is reviewed one at a time later, so these mockups set the shared look the reviews start from.

A. One shared dashboard pattern with every checklist part (summary, key figures with data date, trend or comparison, drill-down), drawn on Parties, the first subscriber dashboard in hub order; plus Attendance, the first free dashboard, with interface fixes only
B. A mockup for each of the 14 dashboards now
C. Only the shared pattern, on a generic dashboard with sample data
D. Only Attendance, the first dashboard in hub order, since each dashboard is reviewed in its turn
X. Other (please specify)

[Answer]: B

## Q2. [Design] Where should the mockups go?

A. On the existing Direction A canvas, in a new row below the pages already drawn, so they sit beside the current dashboard pattern
B. On a new canvas of their own for this review
C. On the existing canvas, replacing the old A-Dashboard pattern
D. No preference
X. Other (please specify)

[Answer]: B

## Q3. [Design] How should trends over time and comparisons be shown?

The checklist asks for trends (this term vs last) or comparisons (party vs party).

A. Controls on the main chart: a period switch (this term, last term, since 2010) and a "compare with" picker
B. A separate "Over time" section under the main chart with its own line chart
C. Small multiples: one small chart per party or member, on the same scale
D. No preference; decide per dashboard in its review
X. Other (please specify)

[Answer]: D

## Q4. [Design] What happens when a subscriber picks a bar or point in a chart (drill-down)?

A. A panel opens under the chart listing the members, votes or documents behind it, each a link to its source or the politician page
B. It goes to another page (the politician dashboard, or the vote on riksdagen.se)
C. A "Show the data behind this chart" table under every chart, filtered by what was picked
D. No preference
X. Other (please specify)

[Answer]: A

## Q5. [Design] Which screen sizes and states should be drawn?

A. Each mockup at desktop width in English, plus a 360 px phone view of the subscriber dashboard, plus the loading, error and "no data" states of one chart panel
B. Desktop only, English only, the populated state only
C. Desktop and phone for every mockup, and every state
D. As A, plus the subscriber dashboard as a non-subscriber sees it (the locked state)
X. Other (please specify)

[Answer]: A

## Q6. [Product] How should the plain-language summary at the top look?

A. Two or three sentences in a ruled box under the dashboard name, above the main chart: what the dashboard shows and why it matters now
B. The existing headline finding (h2) kept, with two or three bullets under it
C. A side panel beside the main chart on wide screens, above it on phones
D. No preference
X. Other (please specify)

[Answer]: D

## Q7. [Product] How should the key figures a journalist can quote be shown?

A. A row of three or four figures, each with a one-line meaning, and one "Data as of <date>, source: CIA open data" line under the row
B. A short list of findings as sentences, numbers in bold, each with a "copy with source" button
C. Both: the figure row, and a "How to cite this" line with the dashboard name, data date and link
D. No preference
X. Other (please specify)

[Answer]: D
