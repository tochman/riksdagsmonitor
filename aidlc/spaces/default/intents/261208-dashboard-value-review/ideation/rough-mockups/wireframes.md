# Wireframes: subscriber value review of each dashboard (US-0106)

All 14 dashboards are drawn as rendered pages on a new private design canvas, "Riksdagsmonitor dashboard review (US-0106)": https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25 [Q1] [Q2] [memory:M2]. A copy of every board's source is kept in this record under `canvas/project/`, and `canvas/project/canvas.json` holds the canvas layout.

Built from `intent-statement.md` (intent-statement), `scope-document.md` (scope-document) and `intent-backlog.md` (intent-backlog): backlog items 1 to 14, judged against the review checklist (item 0) that the scope document sets out.

## Sources

- [desc] Initial description: the maintainer wants to review each of the 14 dashboards one at a time and update its interface elements and the data it presents, so every dashboard adds more value for subscribers.
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Corrections`: "ALWAYS make rough mockups as real rendered visual directions (HTML pages on a private design canvas, built with the frontend-design skill), never text-only wireframes."
- [Q1]–[Q7] `rough-mockups-questions.md` in this folder.
- Scope document: the review checklist (summary, quotable key figures with the data date, trends or comparisons, drill-down), free dashboards get interface fixes only, hub order, out-of-scope items.

## What was drawn

| Board | Canvas file | What it shows | Source |
|---|---|---|---|
| Read me first | `Main.dc.html` | The checklist parts, where each sits on the page, who gets it, and how the canvas is laid out | scope-document |
| 1 Attendance (free) | `Attendance.dc.html` | Share of votes each party was present for, exact values, data date; member lookup kept as a "more" chart | [Q1], scope-document |
| 2 Close votes (free) | `CloseVotes.dc.html` | The votes decided by the smallest margins, smallest first | [Q1] |
| 3 Government alignment (free) | `GovernmentAlignment.dc.html` | Share of votes each party voted with the government parties | [Q1] |
| 4 Committee workload (free) | `CommitteeWorkload.dc.html` | Reports delivered per committee this session | [Q1] |
| 5 Parties | `Parties.dc.html` | Winning-side share per party, this term against last term, period switch; drill-down to members who voted against the party line | [Q1] [Q3] [Q4] |
| 6 Coalitions | `Coalitions.dc.html` | How often each pair of parties voted alike, this term against last; drill-down to the votes where a pair split | [Q1] [Q3] [Q4] |
| 7 Committees | `Committees.dc.html` | Reports per committee with a period switch; drill-down to the latest reports and how the chamber decided | [Q1] [Q3] [Q4] |
| 8 Ministers | `Ministers.dc.html` | Government bills per ministry, this term against last; drill-down to the latest bills | [Q1] [Q3] [Q4] |
| 9 Politician | `Politician.dc.html` | The ten most active members, with a switch between motions, questions and speeches; drill-down to a member's latest motions | [Q1] [Q3] [Q4] |
| 10 Election cycle | `ElectionCycle.dc.html` | Votes per year of the term as columns, against the same year last term; drill-down to the subjects with most votes | [Q1] [Q3] [Q4] |
| 11 Pre-election | `PreElection.dc.html` | Votes in the autumn before each election since 2005, with a switch between votes, bills and motions; drill-down to the votes that stood out | [Q1] [Q3] [Q4] |
| 12 Seasonal patterns | `SeasonalPatterns.dc.html` | Average votes per quarter against 2026; drill-down to the busiest weeks | [Q1] [Q3] [Q4] |
| 13 Anomaly detection | `AnomalyDetection.dc.html` | Unusual quarters since 2020 and how far each stood from normal; drill-down to what drove it | [Q1] [Q3] [Q4] |
| 14 Risk | `Risk.dc.html` | Average risk score per party, this term against last, framed as a prompt to look closer; drill-down to the members with the highest scores and the signs behind them | [Q1] [Q3] [Q4] |
| Shared pattern | `Dashboard.dc.html` | The one page pattern every board above uses, with sample content | [Q1] |
| Parties, phone | `PartiesPhone.dc.html` | Parties at 360 px | [Q5] |
| Chart states | `ChartStates.dc.html` | One chart panel loading, failing to load, and with no data for the chosen filter | [Q5] |
| Shared profile pattern | `Profile.dc.html` | The one profile layout both profiles use, with sample content | maintainer's request at this stage |
| Member of the Riksdag profile | `MemberProfile.dc.html` | One member: party, constituency, summary, key figures, votes with the party by subject, committees and roles, latest motions, votes against the party and questions | maintainer's request at this stage |
| Minister profile | `MinisterProfile.dc.html` | One minister: ministry, time in office, summary, key figures, bills by subject, offices held, latest bills, answers and interpellations | maintainer's request at this stage |
| Member profile, free view | `MemberProfileFree.dc.html` | The same member as a visitor without a subscription sees them: the basics free, then a panel listing the stats and voting record that subscribers get | maintainer's request at this stage (partly free profiles) |
| Minister profile, free view | `MinisterProfileFree.dc.html` | The same minister as a visitor without a subscription sees them | maintainer's request at this stage (partly free profiles) |

Every board is drawn in English at desktop width; one subscriber dashboard is drawn at phone width, and one chart panel in its other states. [Q5] Every page's text is updated in all 14 language variants when it is built. [memory:M1] All figures and member names are sample content; the real figures come from the CIA exports the site already uses (scope-document, out of scope: new data sources).

## The shared pattern

Every dashboard uses one page pattern, in the Direction A look the site already has: Source Serif 4 headings, Public Sans text, white ground, ink #15191f, civic blue #1f45b5, fine rules and square corners. Top to bottom:

```
+--------------------------------------------------------------+
| Header: name + tagline | News Dashboards Learn | Language |  |
|         Your account (subscribers) or Subscribe (free)       |
+--------------------------------------------------------------+
| Dashboards / <name>                                          |
| <Name> (h1)                         [Free] or [Subscribers]  |
| One line: what this dashboard shows                          |
|                                                              |
| +-- In short (subscribers) ---------------------------------+|
| | Two or three sentences: what it shows, why it matters now ||
| +-----------------------------------------------------------+|
| Key figures (subscribers)                                    |
|  [ 96 % ]      [ 3,412 ]      [ +11 pts ]     [ 27 ]         |
|  one line      one line       one line        one line       |
| Data as of <date>. Source: CIA open data ...                 |
| How to cite this: Riksdagsmonitor, "<Name>" dashboard, ...   |
|                                                              |
| <Finding written as a sentence> (h2)                         |
| What the bars count, and over which period                   |
| [This term | Last term | Since 2010]  legend  "Pick a bar"   |
| Label ............ #################  ##########   97 %      |
| Label ............ ###########        ####         63 %      |
| ...                                                          |
| Data as of <date>                                            |
| +-- Drill-down panel (subscribers) -------------------------+|
| | <Bar picked>: <what is behind it> (h3)          [Close]   ||
| | Item ............................................ detail  ||
| | Item ............................................ detail  ||
| | Open the full list                                        ||
| +-----------------------------------------------------------+|
| More charts on this dashboard (renamed old chart titles)     |
| More dashboards                                              |
+--------------------------------------------------------------+
| Footer links | 14-language row                               |
+--------------------------------------------------------------+
```

<!-- Text fallback: the page runs header, breadcrumb, name with access tag, one-line description, then for subscribers a ruled summary box, a row of key figures with the data date and a citation line; then the main chart with its finding as a heading, an optional period switch and legend, bars with exact values, the data date, and for subscribers a drill-down panel under the chart; then renamed "more charts", more dashboards links and the footer. -->

How each checklist part is drawn (scope-document, review checklist):

- **Plain-language summary:** two or three sentences in a ruled box headed "In short", under the dashboard name and above the figures. You had no preference, so I drew this one (option A). [Q6]
- **Key figures with the data date:** three or four figures, each with a one-line meaning, then "Data as of <date>. Source: CIA open data" and a "How to cite this" line. You had no preference, so I drew the figure row with the citation line (option C), which suits journalists quoting the page. [Q7]
- **Trends or comparisons:** drawn differently per dashboard, because you chose to settle the form in each review. [Q3] Three forms appear: a thin grey bar for last term under each thick bar (Parties, Coalitions, Ministers, Risk), a period or measure switch over the chart (Parties, Committees, Politician, Pre-election, Anomaly detection), and side-by-side columns against the same period earlier (Election cycle, Seasonal patterns).
- **Drill-down:** every bar is a button; picking one opens a panel under the chart listing the members, votes, documents or causes behind it, each a link, with Close and a link to the full list. Picking the same bar again closes it. It works in the canvas's Play mode. [Q4]
- **Interface fixes (all 14):** a one-line description under the name, the main finding written as a sentence rather than a chart title, the exact value beside each bar, the data date under every chart, and the old "More charts" titles (for example "Effectiveness Trends (1990-2026)") rewritten as plain questions such as "How has each party done since 1990?". The free boards show these fixes and nothing more. (intent-statement; scope-document)

## Screens

Each screen below uses the same landmarks: skip link, `header`, `nav` (main and breadcrumb), `main`, `footer` with a languages `nav`. Keyboard entry for every dashboard is the skip link, then the main menu; inside `main`, Tab reaches the period switch, then each bar button in order, then the drill-down panel's Close button and links.

### Free dashboards (1 to 4)

Attendance, Close votes, Government alignment and Committee workload: name, one-line description, finding, bars with exact values, data date, renamed "more charts", related dashboards. No summary box, key figures, comparison or drill-down, since free dashboards get interface fixes only (intent-statement; scope-document). The header shows Subscribe.

- Accessibility: h1 dashboard name, h2 finding, "More charts" and "More dashboards", h3 for each more-chart; landmarks header, nav, main, footer; keyboard entry at the skip link.

### Parties (5)

Summary of who wins votes and who has moved; figures for votes won by the government side, votes recorded, the Centre Party's shift, members who voted against their party. Bars per party, thick for this term, thin for last term, with a period switch. Drill-down opens on the Centre Party with five members who voted against the party line.

- Accessibility: h1 Parties, h2 In short, Key figures, finding, More charts, More dashboards; h3 drill-down heading; landmarks as above; keyboard entry at the skip link, then period switch, then bar buttons (each states pressed or not).

### Coalitions (6)

Summary of the two blocs and S and C moving closer; bars per pair of parties against last term; drill-down to the votes where S and C split.

- Accessibility: h1 Coalitions, h2 sections as Parties, h3 drill-down heading; same landmarks and keyboard order, without a period switch.

### Committees (7)

Summary of the busiest committees and how often the chamber follows them; bars per committee with a period switch; drill-down to the Justice Committee's latest reports and decisions.

- Accessibility: h1 Committees, h2 sections, h3 drill-down heading and more-charts; same landmarks; keyboard entry at the skip link, then period switch, then bars.

### Ministers (8)

Summary of which ministries send most bills and how many questions are answered on time; bars per ministry against last term; drill-down to the latest bills from Justice.

- Accessibility: h1 Ministers, h2 sections, h3 drill-down heading; same landmarks and keyboard order.

### Politician (9)

Summary of how few members write most motions; the ten most active members with a switch between motions, questions and speeches; drill-down to a member's latest motions with a link to their full profile. Member lookup by name stays as a "more" chart.

- Accessibility: h1 Politician, h2 sections, h3 drill-down heading; same landmarks; keyboard entry at the skip link, then the measure switch, then bars.

### Election cycle (10)

Summary of the four-year curve; columns per year of the term, with a narrow column for the same year last term; drill-down opens on year 3 with the subjects that took the most votes.

- Accessibility: h1 Election cycle, h2 sections, h3 drill-down heading; same landmarks; each column is a button labelled with its year and value; the column row scrolls sideways on narrow screens.

### Pre-election (11)

Summary of the busy autumn before the 2026 election; columns for the autumn before each election since 2005, with a switch between votes, bills and motions; drill-down to the four closest votes of autumn 2025.

- Accessibility: h1 Pre-election, h2 sections, h3 drill-down heading; same landmarks and keyboard order as Election cycle, plus the switch first.

### Seasonal patterns (12)

Summary of the June and December bursts; columns per quarter, average against 2026; drill-down to the busiest weeks of April to June.

- Accessibility: h1 Seasonal patterns, h2 sections, h3 drill-down heading; same landmarks; columns are buttons.

### Anomaly detection (13)

Summary of the five unusual quarters since 2020; bars showing how far each stood from normal, with a period switch; drill-down to what drove April to June 2026.

- Accessibility: h1 Anomaly detection, h2 sections, h3 drill-down heading; same landmarks and keyboard order.

### Risk (14)

The summary says first that a score is a prompt to look closer, not a judgement; average score per party against last term; drill-down to the members with the highest scores and the signs behind each, with a link to how the 45 rules work.

- Accessibility: h1 Risk, h2 sections, h3 drill-down heading; same landmarks and keyboard order.

### Parties, phone (360 px)

The Parties page at phone width: the header and menu wrap, the key figures stack one per row, the bars keep their labels and values with a shorter bar between, and the drill-down panel sits full width under the chart. [Q5]

- Accessibility: same headings and landmarks as Parties; touch targets at least 44 px high.

### Chart states

The Attendance main chart loading (grey placeholder bars and a "Loading attendance data…" status), failing to load (a message that says what failed, that the rest of the page works, a Try again button and a link to the open data page), and with no data for the chosen member (why there is none, with Show last session and Look up another member). The heading and data date stay in place in every state. [Q5]

- Accessibility: h1 board title, h2 per panel; the loading panel is marked busy with a status line, the error is an alert, the placeholder animation stops when reduced motion is asked for.

### Member of the Riksdag and minister profiles

Added at the maintainer's request during this stage. A profile is the page a drill-down or a name link leads to: from the Politician dashboard (and from the member lists on Parties, Risk and Attendance) to a member's profile, and from the Ministers dashboard to a minister's profile. Both use one shared profile layout:

```
+--------------------------------------------------------------+
| Dashboards / Politician (or Ministers) / <Name>              |
| [photo]  <Name> (h1)                                         |
|          Role line                                           |
|          Party | Constituency or ministry | Since <year>     |
| +-- In short -----------------------------------------------+|
| | Two or three sentences on what they work on and how       ||
| +-----------------------------------------------------------+|
| Key figures, this term   [ 96 % ] [ 5 ] [ 48 ] [ 22 ]        |
| Data as of <date> ... How to cite this ...                   |
| <Finding as a sentence> (h2)        | Committees and roles   |
| Subject ...... ##############  100% | (or Offices held)      |
| Subject ...... ##########       82% | Role, since <date>     |
| Latest activity (h2) [Motions | Votes against party | Qs]    |
| Item ......................................... date, detail  |
| On other dashboards                                          |
+--------------------------------------------------------------+
```

<!-- Text fallback: breadcrumb, photo placeholder with name, role and key facts, summary box, key figures with data date and citation, a finding with bars by subject beside a list of committees and roles, then latest activity with a switch between kinds of activity, and links to other dashboards. -->

- **Member profile:** party, constituency, year first elected; figures for attendance, votes against the party line, motions and written questions; votes with the party by subject; committees and roles over time; latest motions, votes against the party and questions.
- **Minister profile:** ministry, party, time in office and earlier time as a member; figures for bills sent, questions answered on time, interpellations answered and bills passed as proposed; bills by subject; offices held; latest bills, answers to questions and interpellations.
- Accessibility: h1 name, h2 In short, Key figures, finding, roles, Latest activity, On other dashboards; landmarks header, nav (main and breadcrumb), main, footer; keyboard entry at the skip link, then the main menu, then the activity switch (each option states pressed or not).

#### Free view of the profiles (partly free)

The maintainer decided at this stage that the profiles are partly free: anyone can see the basics, and the stats and voting records are for subscribers. The free view shows the breadcrumb, photo, name, role line, party, constituency or ministry, years in office, and the committees and roles (or offices held). In place of the summary, key figures, bars and latest activity, it shows one panel, "Stats and voting record are for subscribers", that lists what a subscriber sees for that person, with "Subscribe to see the full profile" and "Already a subscriber? Sign in". The header shows Subscribe instead of Your account.

```
+--------------------------------------------------------------+
| Dashboards / Politician / Member 8                           |
| [photo]  Member 8 (h1), role line, party, constituency       |
| Committees and roles                                         |
| +-- Stats and voting record are for subscribers (h2) -------+|
| | - Key figures for this term                               ||
| | - Votes with the party, subject by subject                ||
| | - Every vote against the party line                       ||
| | - Latest motions and questions                            ||
| | [Subscribe to see the full profile]   Sign in             ||
| +-----------------------------------------------------------+|
+--------------------------------------------------------------+
```

<!-- Text fallback: the free view keeps the profile's heading block and its committees and roles, then a single panel listing what subscribers see, with a subscribe button and a sign-in link. -->

- Accessibility: h1 name, h2 Committees and roles and the subscriber panel; same landmarks; keyboard entry at the skip link, then the main menu, then the Subscribe button in the panel.

## Information architecture

```
Dashboards hub (unchanged in this round)
+-- Free
|   +-- 1 Attendance
|   +-- 2 Close votes
|   +-- 3 Government alignment
|   +-- 4 Committee workload
+-- Subscribers
    +-- 5 Parties
    +-- 6 Coalitions
    +-- 7 Committees
    +-- 8 Ministers
    |   +-- Minister profile (one per minister)
    +-- 9 Politician
    |   +-- Member profile (one per member)
    +-- 10 Election cycle
    +-- 11 Pre-election
    +-- 12 Seasonal patterns
    +-- 13 Anomaly detection
    +-- 14 Risk

Each dashboard page
+-- Name, access, one-line description
+-- In short (subscribers)
+-- Key figures, data date, how to cite (subscribers)
+-- Main chart: finding, switch or legend, bars, data date
|   +-- Drill-down panel (subscribers)
+-- More charts on this dashboard
+-- More dashboards
```

<!-- Text fallback: the hub, unchanged, lists four free dashboards and ten subscriber dashboards in hub order. Each dashboard page holds the name and description, the summary and key figures for subscribers, the main chart with a drill-down panel for subscribers, more charts and links to more dashboards. -->

The hub page and navigation are not changed in this round (intent-statement; scope-document, out of scope).

## Assumptions & Open Questions

- [assumption] Every figure, date and member name on the boards is sample content. Each dashboard's real figures, findings and summaries are written from the CIA exports in its own review.
- [assumption] The summary box (Q6) and the figure row with a citation line (Q7) are my picks, since you had no preference; either can change in Refined Mockups or at the first dashboard review.
- [assumption] The comparison form drawn on each subscriber board is a starting point only; you settle each in that dashboard's review (Q3).
- [assumption] The member and minister profiles sit under the Politician and Ministers dashboards as their detail pages, not as new dashboards (new dashboards are out of scope per the scope document). Whether they are built with those two dashboards' reviews or as their own backlog item is not decided yet.
- Scope change, decided by the maintainer at this stage: the profiles are partly free (basics free, stats and voting records for subscribers). The scope document had left "which dashboards are free" out of this round, so this widens it for the profiles only; the 14 dashboards keep their current free or subscriber status. Exactly which fields count as basics is settled in Refined Mockups.
- Open, carried from the scope document: whether the shared parts (summary box, key figures, data date line, drill-down panel) are built before the dashboards or at the first dashboard that needs them.
