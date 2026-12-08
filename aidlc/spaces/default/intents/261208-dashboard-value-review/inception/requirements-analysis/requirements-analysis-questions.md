# Requirements Analysis Questions: subscriber value review of each dashboard (US-0106)

The questions below come from what the code scan found (`aidlc/spaces/default/codekb/riksdagsmonitor/api-documentation.md` section 7, `code-quality-assessment.md` Dashboard Findings D1–D12) set against the approved boards (`ideation/rough-mockups/wireframes.md`) and scope (`ideation/scope-definition/scope-document.md`). Everything else the requirements need is already settled in those documents and is not asked again.

## Q1. [Product owner] Ballot data that stops in February 2025

The per-ballot export ends on 2025-02-26, so session 2024/25 holds a single ballot. That one file feeds all four free dashboards (attendance, close votes, government alignment) and the boards' "votes where two parties split", "closest votes of autumn 2025" and "busiest weeks" drill-downs. The boards were drawn with "this session" wording. How should the dashboards handle it?

A. Show the real data date on every chart and word findings for the newest complete session (2023/24), not "this session"; leave the data as it is
B. Refresh that export from the CIA project as part of this work (the same source, just newer), and fall back to option A only if the refresh is not possible
C. Drop figures and drill-downs that rely on that export from the boards where the data is too old
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] Drawn figures that no export supports

These figures on the boards have no data in the CIA exports the site uses: questions answered on time and interpellations answered (Ministers and the minister profile), latest bills from a ministry, a member's latest motions, speeches (Politician switch), constituency and photo (member profile). New data sources are out of scope. What should happen to each?

A. In that dashboard's review, replace each one with the nearest figure the data does support, and show you the replacement before it is built
B. Remove each one with no replacement
C. Keep the space and show "Not available yet" in its place
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Invented values shown as real data

Three subscriber dashboards show made-up numbers today. Risk uses random numbers, including a random "ethics" top 10 next to real member names. Coalitions and Anomaly detection fall back to mock or synthetic data when a file fails to load. Parties shows today's date as "Last updated". When should these be removed?

A. All at once, as the first piece of work, before any dashboard review starts
B. In each dashboard's own review, in hub order
C. All at once, after the shared building blocks are built and before the first subscriber dashboard review (Parties)
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Which date "Data as of" shows

Each chart and key-figure row carries "Data as of <date>". Two dates exist: the newest record in the chart's own data (for example 26 Feb 2025 for ballots), and the date the CIA data was extracted (30 Aug 2026). Which should a reader see?

A. The newest record date in that chart's data
B. The CIA extraction date
C. Both: "Data to 26 Feb 2025, extracted 30 Aug 2026"
X. Other (please specify)

[Answer]: A

## Q5. [Developer] How profile pages are published

There are about 350 current members and 24 ministers, and every page exists in 14 languages. A profile can be a page generated per person at build time (good for search engines and sharing, but about 5,000 more pages and a longer build), or one page per language that reads the person from the address (`/members/profile/?id=…`, fast to build, but search engines see one page).

A. One generated page per person and language
B. One page per language that reads the person from the address
C. Generated pages for current members and ministers; former ones use the single page
X. Other (please specify)

[Answer]: A

## Q6. [Developer] The older "More charts" on each dashboard

Most "More charts" come from older chart modules (five files over 1,000 lines, with their own colours, text and loading) rather than the shared dashboard framework. The boards keep them under renamed, plain-question titles. How should they change?

A. Move each one that survives its dashboard's review into the shared framework, and remove the ones you drop
B. Keep the older modules and restyle them in place (new titles, data date, exact values)
C. Decide per chart in each dashboard's review
X. Other (please specify)

[Answer]: A

## Q7. [Quality engineer] Test coverage for the dashboard code

The team has decided to bring the browser dashboards into unit coverage and raise the floor. Today `src/browser/dashboards/**` is excluded from coverage, including the gate files that already have tests. What should this work do?

A. Bring every dashboard file this work changes or adds into coverage as it is touched, at the current floor (80/80/70/70)
B. Remove the whole dashboards exclusion at the start and raise the floor now
C. Leave coverage settings alone in this work
X. Other (please specify)

[Answer]: A
