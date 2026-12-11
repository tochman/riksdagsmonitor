# User Stories: subscriber value review of each dashboard (US-0106)

Built from `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR7), the personas in `personas.md`, the approved boards (`ideation/rough-mockups/wireframes.md`) and the answers in `user-stories-questions.md`: grouped in build order [Q1], one story per dashboard [Q2], subscriber dashboards' own criteria settled in each review [Q3], four reader personas plus the maintainer [Q4]. Code context: codekb `business-overview.md`, `component-inventory.md` (Dashboard Framework and Views, Subscriber Access Gates, Dashboard Summaries Builder, CIA Data Exports).

## Applies to every story

These come from the non-functional requirements and team rules; each story is done only when they hold for what it changes:

- WCAG 2.1 AA, keyboard order and landmarks as drawn, axe zero violations in light and dark (NFR1).
- All new or changed page text in 14 languages, RTL for Arabic and Hebrew, `check-interface-text` passes (NFR2).
- Works at 360 px as drawn on the phone board (NFR3).
- No page fetches a row-level export or any data file over 1 MB (NFR4).
- Built test-first; every touched dashboard file brought into coverage at 80/80/70/70 (NFR5).
- Subscriber-only parts render only for subscribers through the existing gate (NFR7).
- Every displayed figure names its CIA export file and column in its view, and a test fails when that column is missing (FR2.4).
- Built to the approved board; any change real data forces is shown to the maintainer first (requirements, Constraints).

## Group 1: Shared building blocks (Must Have)

The shared blocks are built in the dashboard framework and the profile layout, and each is tested there with a fixture view or fixture profile: sample data shaped like a real export. A shared-block story is done when its part works on that fixture. Whether a given dashboard or profile page shows the part is checked in that page's own story.

### US1.1 Summary and key figures with date and citation

As a journalist (P1), I want a short summary and three or four quotable key figures with the data date and a citation line at the top of a subscriber dashboard, so that I can quote it correctly under deadline.

- **AC1.1.1** Given a subscriber dashboard view that supplies a summary and key figures, when the page renders for a subscriber, then the "In short" box sits under the name and description, followed by the figure row, each figure with a one-line meaning, then "Data as of <date>. Source: CIA open data" and a "How to cite this" line, in the board's order.
- **AC1.1.2** Given a view that supplies no summary, when it renders, then no empty "In short" box appears.
- **AC1.1.3** Given figures from session 2023/24 ballots, when the date line renders, then it shows the last `vote_date` in that data, not the extraction date or today's date.
- **AC1.1.4** Given a free visitor on a subscriber dashboard, when the page renders, then the summary and key figures are not shown.
- Priority: Must. Requirements: FR1.1, FR1.2, FR1.3, FR1.4. Depends on: none.

### US1.2 Drill-down from a chart

As an analyst (P2), I want to pick a bar on a subscriber dashboard's main chart and see the members, votes or documents behind it, so that I can check what drives a number without leaving the page.

- **AC1.2.1** Given a subscriber on a fixture view, when they pick a bar, then a panel opens under the chart listing that bar's items, with Close and a link to the full list; the bar states it is pressed and focus moves to the panel heading.
- **AC1.2.5** Given a drill-down item, when it renders, then it is a link only when the view supplies a destination that exists (a member or minister profile once built, or the Riksdag's own page for that vote or document); otherwise it is plain text. Each dashboard's review names the destination for its item types.
- **AC1.2.2** Given the panel is open, when they pick the same bar again or Close, then the panel closes and focus returns to the bar.
- **AC1.2.3** Given a bar with nothing behind it, when it is picked, then the panel says there is nothing behind this value and why.
- **AC1.2.4** Given the drill-down data, when the page loads it, then it comes from a file prepared at build time no larger than 1 MB.
- Priority: Must. Requirements: FR1.1, FR1.5, NFR4. Depends on: none.

### US1.3 Chart states

As an engaged citizen (P4), I want a chart that is loading, failed or empty to tell me what happened and what I can do, so that I am never left with a blank panel.

- **AC1.3.1** Given a chart's data is loading, when the panel renders, then it shows placeholder bars and a status line, marked busy, and the animation stops under reduced motion.
- **AC1.3.2** Given one data file fails, when the page renders, then only the charts that need it show what failed, that the rest of the page works, Try again and a link to the open data page; every other part renders normally.
- **AC1.3.3** Given the chosen filter has no data, when the panel renders, then it says why and offers a next action.
- **AC1.3.4** Given any of these states, when it shows, then the chart heading and data date stay in place.
- Priority: Must. Requirements: FR1.6. Depends on: none.

### US1.4 Readable dashboard pattern

As a researcher (P3), I want every dashboard to say in one line what it shows, state its finding as a sentence and give exact values and dates, so that I can read it without guessing.

- **AC1.4.1** Given a fixture view that supplies a description, a finding and chart values, when the framework renders it, then it shows the one-line description under the name, the finding as a sentence heading, the exact value beside each bar and the data date under every chart.
- **AC1.4.2** Given a fixture view with "More charts" and related dashboards, when it renders, then each "More charts" title comes from the view as a plain question and a "More dashboards" section follows.
- **AC1.4.3** Given a value with a zero or empty denominator, when it renders, then it shows "n/a", and an unknown value is never shown as 0.
- **AC1.4.4** Given a fixture view whose figure names an export column that is missing from the data, when its test runs, then the test fails naming the file and column.
- Priority: Must. Requirements: FR1.7, FR2.4. Depends on: none.

### US1.5 Shared profile layout with a free view

As an engaged citizen (P4), I want a profile page that shows anyone the basics about a person and tells me what a subscription adds, so that I can find out who someone is without paying.

- Tested on a fixture profile (sample person data), before any real profile page exists.
- **AC1.5.1** Given a profile, when a free visitor opens it, then they see breadcrumb, name, role line, party, constituency or ministry, years in office and committees and roles (or offices held), then the panel "Stats and voting record are for subscribers" listing what subscribers see, with Subscribe and Sign in.
- **AC1.5.2** Given a free visitor, when the profile renders, then the one free figure drawn on the profile boards is the only figure in the page; no other subscriber figure, summary, subject bar or activity item is in it (updated 2026-12-10, refined mockups [Q3] B).
- **AC1.5.3** Given a subscriber, when they open the same profile, then they see the summary, key figures with data date and citation, subject bars and latest activity, and no subscriber panel.
- **AC1.5.4** Given a visitor whose subscription status is still being checked or cannot be read, when the profile renders, then only the basics show until access is confirmed.
- Priority: Must. Requirements: FR1.8, FR6.3, NFR7. Depends on: none.

### US1.6 Review on the local preview and story records (maintainer process story)

This story holds the review loop that every dashboard story goes through; it has no reader-facing output of its own.

As the maintainer (P5), I want each dashboard built test-first and shown to me on the local subscriber preview before I approve it, with the feature docs kept current, so that I approve what will ship and the record matches.

- **AC1.6.1** Given a dashboard's changes are built, when they are ready, then they are shown on the local subscriber preview and the dashboard is marked done only after the maintainer approves it.
- **AC1.6.2** Given work on US-0106 is under way, when any dashboard is approved, then the story stays 🚧 In progress in its status marker, epic status line and `docs/FEATURES.md` until all 14 are approved.
- **AC1.6.3** Given a change that real data or code forces away from the board, when it is found, then it is shown to the maintainer before it is built.
- Priority: Must. Requirements: FR7.1, FR7.2, FR4.3. Depends on: none.

## Group 2: Honest data (Must Have)

### US2.1 No invented values

As the maintainer (P5), I want every invented value removed before any dashboard review, so that no subscriber is shown a made-up number as data.

- **AC2.1.1** Given the Risk, Coalitions, Anomaly detection and Parties dashboards, when this story is done, then no displayed value comes from `Math.random()` or a hard-coded mock or synthetic dataset, and Parties shows no "Last updated" with today's date.
- **AC2.1.2** Given a data file for one of these dashboards fails to load, when the page renders, then that chart shows the failed state (US1.3), not fallback data.
- **AC2.1.3** Given a part that has no real source left after removal, when the page renders, then the part is not shown rather than shown empty or with placeholder numbers.
- Priority: Must. Requirements: FR2.1. Depends on: US1.3.

## Group 3: Attendance (free)

### US3.1 Readable Attendance

As an engaged citizen (P4), I want Attendance to tell me plainly how often each party was present, for a session with real data, so that I can trust what I read.

- **AC3.1.1** Given the page renders, then it follows the readable pattern (US1.4) and chart states (US1.3) and shows no summary box, key figures, comparison or drill-down.
- **AC3.1.2** Given the ballot data ends in February 2025, when the finding and default period render, then they describe session 2023/24, not "this session".
- **AC3.1.3** Given the member lookup, when a member is searched, then it reads the member risk summary (410 members), not the 26-member file.
- **AC3.1.4** Given the page, when it renders, then its description, finding, exact values, data dates and renamed "More charts" titles appear as in US1.4.
- **AC3.1.5** Given the page is reviewed, when the maintainer approves it, then it is marked done. (Member-name links to profiles are added later by US11.2.)
- Priority: Must. Requirements: FR3.1, FR3.2, FR2.2, FR2.6. Depends on: US1.3, US1.4.

## Group 4: Close votes (free)

### US4.1 Readable Close votes

As a journalist (P1), I want Close votes to list the votes decided by the smallest margins, for a session with real data, so that I can find the tight decisions quickly.

- **AC4.1.1** Given the page renders, then it follows the readable pattern and chart states and shows no summary, key figures, comparison or drill-down.
- **AC4.1.2** Given the ballot data ends in February 2025, when the finding and default period render, then they describe session 2023/24.
- **AC4.1.3** Given votes with equal margins, when they are listed, then they appear in a stated, stable order.
- **AC4.1.4** Given the page is reviewed, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR3.1, FR3.2, FR2.2. Depends on: US1.3, US1.4.

## Group 5: Government alignment (free)

### US5.1 Readable Government alignment

As a researcher (P3), I want Government alignment to state how often each party voted with the government parties, with the period it covers, so that I can cite it.

- **AC5.1.1** Given the page renders, then it follows the readable pattern and chart states and shows no summary, key figures, comparison or drill-down.
- **AC5.1.2** Given the ballot data ends in February 2025, when the finding and default period render, then they describe session 2023/24.
- **AC5.1.3** Given the page is reviewed, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR3.1, FR3.2, FR2.2. Depends on: US1.3, US1.4.

## Group 6: Committee workload (free)

### US6.1 Readable Committee workload

As an engaged citizen (P4), I want Committee workload to show how many reports each committee delivered, with exact values and the data date, so that I can see who does the work.

- **AC6.1.1** Given the page renders, then it follows the readable pattern and chart states and shows no summary, key figures, comparison or drill-down.
- **AC6.1.2** Given the newest year in the data, when the data date renders, then it is the newest record date in that data.
- **AC6.1.3** Given the page is reviewed, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR3.1, FR3.2, FR1.4. Depends on: US1.3, US1.4.

## Groups 7–16: Subscriber dashboards

Every subscriber dashboard story starts from its board in `wireframes.md`. Its own figures, comparison form and drill-down content are settled with the maintainer in its review and added to the story as criteria before they are built [Q3] (requirements FR4.2). The criteria below hold now for each.

### US7.1 Parties (Group 7)

As an analyst (P2), I want the Parties dashboard to show who wins votes and who has moved since last term, with the members who voted against their party behind each bar, so that I can follow party discipline.

- **AC7.1.1** Given a subscriber, when the page renders, then it uses the shared blocks (US1.1, US1.2, US1.3, US1.4) as drawn on the Parties board, with its content as settled in its review.
- **AC7.1.2** Given a free visitor, when they open Parties, then they see the existing locked view and none of the subscriber parts.
- **AC7.1.3** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework, and each chart the maintainer drops is removed.
- **AC7.1.4** Given a member listed in the drill-down, when it renders, then the name is plain text (AC1.2.5); US11.2 turns it into a profile link when profiles exist.
- **AC7.1.5** Given the review is done, when the maintainer approves the dashboard on the preview, then it is marked done.
- Settled in the review (2026-12-10, [Q3]): the main chart is each party's share of votes won in the picked year (2025, 2024, 2023) against the same year of the last term; parties with equal shares are ordered larger party (by seats) first; the drill-down shows the top 3 members by all-time votes against the party, from an undated export; all three "More charts" are kept (winning share since 2002, presence per party, gaining ground 2022–2025).
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US8.1 Coalitions (Group 8)

As an analyst (P2), I want the Coalitions dashboard to show how often each pair of parties votes alike against last term, and the votes where a pair split, so that I can judge coalition options.

- **AC8.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Coalitions board, with its content as settled in its review.
- **AC8.1.2** Given a free visitor, when they open Coalitions, then they see the locked view only.
- **AC8.1.3** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- **AC8.1.4** Given the review is done, when the maintainer approves it, then it is marked done.
- Settled in the review (2026-12-10, [Q3]): no comparison against last term, because the pairs export adds up all years and has no date; the bars are the top 10 of 28 party pairs, each with its own shared-vote count (7,522 for pairs with SD); the drill-down shows the 2013/14 votes where the pair split, and a pair that never split then shows why and its newest split in the records; "More charts" are every pair as bars (the framework has no grid) and "Which blocs hold together?" as the average agreement between each pair of parties on the same side, per session 2002/03–2013/14.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US9.1 Committees (Group 9)

As a journalist (P1), I want the Committees dashboard to show which committees are busiest and how the chamber decided on their latest reports, so that I can report on committee work.

- **AC9.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Committees board, with its content as settled in its review.
- **AC9.1.2** Given a free visitor, when they open Committees, then they see the locked view only.
- **AC9.1.3** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- **AC9.1.4** Given the review is done, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US10.1 Ministers (Group 10)

As an analyst (P2), I want the Ministers dashboard to compare government bills across all ministries against last term, so that I can follow each ministry's output.

- **AC10.1.1** Given a subscriber, when the page renders, then the main view reads the ministry productivity matrix (11 ministries) and uses the shared blocks as drawn on the Ministers board, with its content as settled in its review.
- **AC10.1.2** Given a drawn figure no export supports (questions answered on time, latest bills from a ministry), when the dashboard is reviewed, then the nearest supported figure is proposed to the maintainer before it is built.
- **AC10.1.3** Given a free visitor, when they open Ministers, then they see the locked view only.
- **AC10.1.4** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- **AC10.1.5** Given a minister named on the page, when it renders, then the name links to their profile (US10.2).
- Settled in the review (2026-12-10, [Q3]): no comparison against last term, because the ministry export starts in 2023; "government bills" are the export's propositions (its `government_bills` column is 0); all 11 ministries are shown, 216 bills in 2025; the year picker offers 2025 and 2024, the full years in the export; the drill-down lists the ministers who held office in the ministry that year, each with "bills as a minister" (every post they have held, not only the current one) and a link to their profile; "More charts" are bills per ministry year by year since 2015, under the names the ministries had then, and the current ministers with the most bills, a tie at tenth included and the Prime Minister kept; minister figures are dated 30 August 2026, bills the end of 2025; the risk heat map, influence ranking, productivity and decision impact charts are removed.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR2.5, FR2.3, FR5.1, FR6.5. Depends on: US1.1–US1.4, US2.1, US10.2 (built in the same review).

### US10.2 Minister profile (Group 10)

As a journalist (P1), I want a profile page for every current minister, so that I can see a minister's ministry, time in office, bills and offices in one place.

- **AC10.2.1** Given the build runs, when profiles are generated, then every current minister has one page per language, and the step reports how many pages it wrote.
- **AC10.2.2** Given a minister profile, when it renders, then it follows the shared profile layout and free view (US1.5) as drawn on the Minister profile boards.
- **AC10.2.3** Given a minister field no export holds (questions answered on time, interpellations answered), when the profile is reviewed, then the nearest supported figure is proposed before it is built, and a missing value shows "n/a" with a reason.
- **AC10.2.4** Given a record the step cannot render, when the build runs, then it fails naming the person id.
- **AC10.2.5** Given person ids, when they are used in page names and links, then leading zeros and length are kept.
- Settled in the review (2026-12-10, [Q3]): the free figure is the minister's bills as a minister; subscribers see a summary, four key figures (bills as a minister, documents in the last year, days in the current post, bills from the ministry in 2025) and bars comparing the ministry with the five busiest in 2025; the "Bills" tab is left out because no export lists bill titles per minister, and the locked item reads "Every post they have held"; one prepared file serves all 14 languages.
- Priority: Must. Requirements: FR6.2, FR6.3, FR6.5, FR6.6, FR6.7, FR2.3, NFR6. Depends on: US1.5.

### US11.1 Politician (Group 11)

As an engaged citizen (P4) with a subscription, I want the Politician dashboard to show the most active members and lead from a member to their profile, so that I can find out what my representatives do.

- **AC11.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Politician board, with its content as settled in its review.
- **AC11.1.2** Given a drawn measure no export supports (speeches, a member's latest motions), when the dashboard is reviewed, then the nearest supported figure is proposed before it is built.
- **AC11.1.3** Given the drill-down lists a member, when it renders, then it links to their profile (US11.2).
- **AC11.1.4** Given a free visitor, when they open Politician, then they see the locked view only.
- **AC11.1.5** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed, and the "Work In Progress - Demo Data" banner is gone.
- Settled in the review (2026-12-11, [Q3]): the main chart is the ten serving members highest on the picked measure (Documents, Votes cast, Absence), with no comparison bar; documents come from the member export and votes and absence from the member risk summary, dated 29 August 2026; the summary and finding are built from the data (six of the top ten writers are MP members, and the ten wrote 14 % of all documents); each member shows their own vote count, and the 18 serving members not in the risk summary show "n/a"; the drill-down shows the member's year in figures and links to their profile; "More charts" are members by documents in bands, a member lookup linking to profiles, and members by years in the Riksdag; the page keeps its address `/politician-dashboard.html` and its heading "Politician"; the old module, its charts, the risk-level view and the demo banner are removed.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR2.3, FR5.1, FR6.5. Depends on: US1.1–US1.4, US2.1, US11.2.

### US11.2 Member profile (Group 11)

As a journalist (P1), I want a profile page for every current member of the Riksdag, so that I can check a member's record before I write about them.

- **AC11.2.1** Given the build runs, when profiles are generated, then every current member has one page per language, the step reports how many pages it wrote, and the full CI build stays within its 90-minute timeout.
- **AC11.2.2** Given a member profile, when it renders, then it follows the shared profile layout and free view (US1.5) as drawn on the Member profile boards, and its figures read the member risk summary.
- **AC11.2.3** Given a subscriber, when the voting record shows, then it is read through the server-checked members' file; a free visitor never receives it.
- **AC11.2.4** Given constituency or photo (not in the exports), when the profile is reviewed, then the nearest supported replacement is proposed before it is built.
- **AC11.2.5** Given the member lists on Attendance and Parties (approved earlier, where names were plain text) and the Politician drill-down, when this story is built, then each listed member who has a profile links to it; a former member without a profile stays plain text.
- **AC11.2.6** Given person ids, when they are used in page names, links and data joins, then leading zeros and length are kept; a record the step cannot render fails the build naming the person id.
- Settled in the review (2026-12-11, [Q3]): the free figure stays attendance in the last year; subscribers see a summary, four key figures (votes present for, the rate of votes against the party line in the last year, the member's own votes in the last year, documents last year against the typical member's 22) and bars comparing the member's attendance with the party and the chamber in 2025; the figures are built in the browser from one prepared file for all 14 languages; the "Votes against the party" tab is left out because the voting record does not hold how each party voted, and the locked item reads "How often they vote against the party line"; constituency and photo are replaced by initials on the party colour, as settled in refined mockups [Q3]; member names on Attendance and Parties link to profiles, and former members stay plain text.
- Priority: Must. Requirements: FR6.1, FR6.3, FR6.4, FR6.5, FR6.6, FR6.7, FR2.6, NFR6, NFR7. Depends on: US1.5.

### US12.1 Election cycle (Group 12)

As a researcher (P3), I want the Election cycle dashboard to compare each year of the term with the same year last term, so that I can study the four-year rhythm.

- **AC12.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Election cycle board, with its content as settled in its review.
- **AC12.1.2** Given a free visitor, when they open it, then they see the locked view only.
- **AC12.1.3** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- **AC12.1.4** Given the review is done, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US13.1 Pre-election (Group 13)

As a journalist (P1), I want the Pre-election dashboard to compare the autumn before each election since 2005, so that I can put the 2026 run-up in context.

- **AC13.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Pre-election board, with its content as settled in its review.
- **AC13.1.2** Given the drawn "closest votes of autumn 2025" (no data after February 2025), when the dashboard is reviewed, then the nearest supported replacement is proposed before it is built.
- **AC13.1.3** Given a free visitor, when they open it, then they see the locked view only.
- **AC13.1.4** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR2.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US14.1 Seasonal patterns (Group 14)

As an analyst (P2), I want the Seasonal patterns dashboard to show the average activity per quarter against the newest year, so that I can plan around the busy periods.

- **AC14.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Seasonal patterns board, with its content as settled in its review.
- **AC14.1.2** Given a free visitor, when they open it, then they see the locked view only.
- **AC14.1.3** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- **AC14.1.4** Given the review is done, when the maintainer approves it, then it is marked done.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US15.1 Anomaly detection (Group 15)

As an analyst (P2), I want the Anomaly detection dashboard to show which quarters were unusual and how far each stood from normal, using real data only, so that I can investigate real outliers.

- **AC15.1.1** Given a subscriber, when the page renders, then it uses the shared blocks as drawn on the Anomaly detection board, with its content as settled in its review.
- **AC15.1.2** Given the data fails to load, when the page renders, then it shows the failed state, never synthetic quarters.
- **AC15.1.3** Given a free visitor, when they open it, then they see the locked view only.
- **AC15.1.4** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR5.1. Depends on: US1.1–US1.4, US2.1.

### US16.1 Risk (Group 16)

As a journalist (P1), I want the Risk dashboard to say plainly that a score is a prompt to look closer, and show real risk scores per party against last term, so that I don't mistake a score for a verdict.

- **AC16.1.1** Given a subscriber, when the page renders, then the summary first says a score is a prompt to look closer, not a judgement, and the page uses the shared blocks as drawn on the Risk board, with its content as settled in its review.
- **AC16.1.2** Given the review, when the maintainer decides whether members are named, then the drill-down follows that decision; named members link to their profiles.
- **AC16.1.3** Given any displayed score, when it renders, then it comes from the risk exports, never from random numbers.
- **AC16.1.4** Given a free visitor, when they open it, then they see the locked view only.
- **AC16.1.5** Given each kept "More charts" chart, when the dashboard is approved, then it is drawn by the shared framework; dropped charts are removed.
- Settled in the review (2026-12-11, [Q3]): no comparison against last term, because no score history exists; the main chart is each party's average risk score over serving members and substitutes from the member risk summary, dated 29 August 2026, with members with no party as a ninth bar and "highest of the parties" in the summary and key figure; members are named (FR4.4): the drill-down lists the five highest-scoring members of the party, each with what raised the score (absence and party discipline only), serving members linking to their profile and substitutes as plain text; the export's own risk levels are used, with the ranges seen in the data in the explainer; "More charts" are warnings by kind for serving members, with the warnings of a kind the export does not name counted in the note, and members per risk level per party; the heat map, banner, distribution chart, hidden cards and electoral risk list are removed.
- Priority: Must. Requirements: FR4.1, FR4.2, FR4.3, FR4.4, FR5.1, FR6.5. Depends on: US1.1–US1.4, US2.1, US11.2 (built earlier, in the Politician review).

## Dependencies

```
US1.1-US1.4, US1.6 (shared, first)  -> US2.1 (honest data)
US1.3 + US1.4                       -> US3.1, US4.1, US5.1, US6.1 (free, hub order)
US1.1-US1.4 + US2.1                 -> US7.1 ... US16.1 (subscriber, hub order)
US1.5                               -> US10.2 (in Ministers' review), US11.2 (in Politician's review)
US10.2                              -> minister links in US10.1 (same review)
US11.2                              -> member links in US11.1 and US16.1; adds links to Attendance and Parties (AC11.2.5)
```

<!-- Text fallback: the shared blocks come first, then honest data; the free dashboards need the readable pattern and chart states; the subscriber dashboards need all shared blocks and honest data; the profiles need the shared profile layout and are built inside the Ministers and Politician reviews; the minister profile gives Ministers its links; the member profile gives Politician and Risk their links and adds links to Attendance and Parties, which were approved earlier with plain-text names. -->

Attendance and Parties are approved with member names as plain text; US11.2 adds the profile links to them when the member profile is built.

## INVEST notes

- **Independent:** each dashboard story depends only on the shared blocks and honest data, not on another dashboard; the profile links are the one cross-story tie, carried by US11.2 and listed above.
- **Priority:** all 14 dashboards are Must, because the work is done only when all 14 are reviewed and approved (intent-statement, success metrics).
- **Negotiable:** subscriber dashboard content is settled in each review [Q3].
- **Valuable:** every story names a reader persona and benefit; US1.6 and US2.1 serve the maintainer.
- **Estimable / Small:** shared blocks are split by part; dashboards are one story each [Q2]; the profile stories are the largest and are candidates for splitting in Delivery Planning.
- **Testable:** every story has Given/When/Then criteria; subscriber dashboard criteria grow at review.

## Assumptions & Open Questions

- [assumption] "More charts" handling (move into the framework or remove) applies to the subscriber dashboards; the free dashboards get the renamed titles only (US1.4), consistent with requirements FR3.1.
- [assumption] US2.1 hides a part with no real source left until its dashboard's review decides what replaces it.
- Open: each subscriber dashboard's own criteria are added at its review [Q3].
- Open: whether member-level risk scores are named is decided in the Risk review (US16.1).
