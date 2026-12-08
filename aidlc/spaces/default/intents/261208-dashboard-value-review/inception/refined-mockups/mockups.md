# Refined mockups: subscriber value review of each dashboard (US-0106)

The refined boards are on their own design canvas, "Riksdagsmonitor dashboard review, refined (US-0106)": https://claude.ai/artifact/CLUSVDPMGCQgAQPnD2YGLq (private to the maintainer). The approved rough canvas from the wireframes stays unchanged as the record of what was approved in Ideation [Q2]. From now on the build follows these refined boards.

The canvas holds 29 boards in six rows. A note under each data board lists that board's replaced figures and data caveats, so the maintainer can accept or change each one in that dashboard's review (requirements FR2.3, FR4.2).

## What changed since the rough boards

| Change | Why | Where on the canvas |
|---|---|---|
| A Copy button under each key figure, and Copy citation on the citation line. A figure copies with its date and source. | [Q6] | Dashboard, every subscriber board, profiles |
| The drill-down panel has its own loading, failed and "nothing behind this value" states. A failure there leaves the chart working. | [Q4] | DrillStates, Dashboard |
| A drill-down item is a link only when its page exists. A former member is plain text. | requirements FR6.5; stories US1.2 | DrillStates, Parties |
| Every "Data as of" date is the newest record in that chart's own data. | requirements FR1.4 | Every board |
| The locked view lists what subscribers get on that dashboard. | [Q5] | LockedView |
| Free profile basics: initials on the party colour instead of a photo, no constituency, and one free figure (attendance for a member, bills for a minister) | [Q3]; requirements FR6.3, FR6.6 | MemberProfileFree, MinisterProfileFree |
| Dark theme and Arabic right-to-left versions of the dashboard pattern and the profile | [Q7] | Variants row |
| All 14 dashboards redrawn with figures from the CIA exports, replacing the illustrative ones | [Q1] | Free and subscriber rows |
| Vote-by-vote findings use session 2013/14. Party-level findings use 2025. | [Q8], which revises requirements FR2.2 | Close votes, Government alignment, Attendance, Parties, Coalitions |

## Board list

| Row | Board | Story | Requirement | Interactive |
|---|---|---|---|---|
| Shared | Main (read me) | — | — | no |
| Shared | Dashboard (shared pattern, all panel states) | US1.1, US1.2, US1.3, US1.4 | FR1.1–FR1.7 | yes |
| Shared | DrillStates | US1.2 | FR1.5, FR6.5 | no |
| Shared | ChartStates | US1.3 | FR1.6 | no |
| Shared | LockedView | US1.4 | NFR7 | yes |
| Variants | PartiesDark, MemberProfileDark | US1.4, US1.5 | NFR1 | yes |
| Variants | PartiesArabic, MemberProfileArabic | US1.4, US1.5 | NFR2 | yes |
| Variants | PartiesPhone (360 px) | US1.4 | NFR3 | yes |
| Free | Attendance, Close votes, Government alignment, Committee workload | US3.1, US4.1, US5.1, US6.1 | FR1.7, FR3.1 | yes |
| Subscribers 5–9 | Parties, Coalitions, Committees, Ministers, Politician | US7.1, US8.1, US9.1, US10.1, US11.1 | FR4.1, FR4.2 | yes |
| Subscribers 10–14 | Election cycle, Pre-election, Seasonal patterns, Anomaly detection, Risk | US12.1–US16.1 | FR4.1, FR4.2, FR4.4 | yes |
| Profiles | Profile (shared), MemberProfile, MinisterProfile, MemberProfileFree, MinisterProfileFree | US1.5, US10.2, US11.2 | FR1.8, FR6.1–FR6.7 | yes |

On the interactive boards, picking a bar opens the drill-down for real, and the theme and locked switches work in the board's props.

## Per dashboard: content, data and replacements

The comparison form for each subscriber board is a proposal for that dashboard's review [requirements FR4.2]. Figures come from `board-figures` extracted from the CIA exports in `cia-data/`.

| # | Dashboard | Main finding as drawn | Comparison | Drill-down | Data date | Replaced or caveat |
|---|---|---|---|---|---|---|
| 1 | Attendance (free) | Every party was present for at least 81 % of votes in 2025 | none (free) | none | 2025 (yearly data; the newest record is the year) | 2020–21 skewed by pandemic pairing; not used |
| 2 | Close votes (free) | In 2013/14, two votes were decided by a single vote | none | none | 25 June 2014 | [Q8] 2013/14; FiU18 21–18 left out as a source error |
| 3 | Government alignment (free) | In 2013/14 SD sided with the government more often than S | none | none | 25 June 2014 | [Q8] 2013/14; the four government parties show 100 %; vote counts differ by export (473, 479, 488), settled in review |
| 4 | Committee workload (free) | KU delivered the most reports in 2025: 37 | none | none | end of 2025 | UFöU left off the chart |
| 5 | Parties | The government side wins nearly every vote; MP and S lost the most ground | 2025 against 2021 (thin bar) | members who voted against the party | end of 2025 | "This term against last" becomes year against year; rebel counts are all-time, so [N] until the review |
| 6 | Coalitions | Each pair among M, KD and L agrees in 84 % of votes | none (all-years export) | votes where the pair split, 2013/14 | [needs a source] | No last-term bar; the export has no date column |
| 7 | Committees | Health and Welfare handles the most documents | 2025 against 2021 | latest reports and how they were decided | end of 2025 | "Chamber follows the committee" (99.5 %, flat) becomes "settled by a vote" (16 %) |
| 8 | Ministers | Finance and Justice sent half of the bills in 2025 | none (data starts 2023) | ministers and their bills | end of 2025 | "Answered on time" and "latest bills" have no data; replaced by Justice bills and ministers |
| 9 | Politician | Ten members wrote one in seven documents last year | measure switch | the member's year in figures | 29 Aug 2026 | Speeches and latest motions have no data; replaced by documents, votes and absence |
| 10 | Election cycle | Votes rose each full year of this term, but stayed below the last term | same year of the last term (2019–2022); 2026 holds January–June only | the year in figures | June 2026 | "Subjects with most votes" has no data |
| 11 | Pre-election | Since 2014, election autumns brought far fewer votes | usual autumn | that autumn in figures | end of 2025 | Autumn 2025 closest votes impossible (votes end Feb 2025) |
| 12 | Seasonal patterns | Votes peak before the summer break | average since 2002 | the quarter in figures | end of 2025 | "Busiest weeks" impossible (weeks end Feb 2025) |
| 13 | Anomaly detection | Most unusual quarters came from the pandemic | period switch | what drove it | March 2026 | "What drove it" is the measure furthest from normal |
| 14 | Risk | Left Party members carry the highest scores | none (no score history) | members with the highest scores | 29 Aug 2026 | "Last term" and "45 rules" replaced by levels and kinds of sign; naming decided in review (FR4.4) |

## Profiles

- **Member profile** (US11.2): basics, one free figure (attendance in the 12 months to the data date, with that date), then for subscribers: summary, key figures, attendance against party and chamber, committees and roles (no dates in the data), votes and votes against the party.
- **Minister profile** (US10.2): basics, one free figure (bills since taking office), then for subscribers: summary, key figures, the ministry against the other busiest ones, offices held, and bills.
- Placeholders "Member 8" and "Minister 3" stand in for real people; no real names are on any board.

## Responsive behaviour

As drawn on PartiesPhone at 360 px, and as in requirements NFR3: the key figures stack one per row, the bars keep their labels and values on two lines, the drill-down panel is full width under the chart, and the related-dashboard links stack. Column boards (Election cycle, Pre-election, Seasonal patterns) should keep their four to six columns at 360 px without sideways scrolling; no phone board draws them, so this is checked on the local preview. Details are in `interaction-spec.md`.

## Sources

- [desc] Initial description: "US-0106: review each of the 14 dashboards one at a time with the maintainer, then update its interface elements and the data it presents so every dashboard adds more value for subscribers."
- [scope] Workflow-selected scope: `ui-redesign`.
- wireframes: `ideation/rough-mockups/wireframes.md` and the approved rough canvas https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25.
- user-flow: `ideation/rough-mockups/user-flow.md` (hub → dashboard → drill-down → profile; locked path).
- stories: `inception/user-stories/stories.md` (US1.1–US16.1, US10.2, US11.2).
- requirements: `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR7).
- team-practices: `aidlc/spaces/default/memory/team.md` (front-end conventions, WCAG 2.1 AA, 14 languages).
- CIA exports under `cia-data/`, summarised in codekb `api-documentation.md` §7.
- [Q1]–[Q8] `refined-mockups-questions.md` in this folder.

## Assumptions & Open Questions

- [assumption] Values still in [brackets] (rebel counts per member, drill-down items other than the busiest committee's, the Coalitions data date) are filled from the exports in each dashboard's review; they are not invented on the boards.
- [assumption] The 2013/14 vote-by-vote figures are acceptable to readers when clearly dated, per [Q8].
- Open: requirements FR2.2 still says 2023/24. [Q8] changed this; the requirement text should be updated to match when Construction starts, or the maintainer may ask for it now.
- Open: [Q3] made one figure free on each profile (attendance for a member, bills for a minister). Requirements FR6.3 and story AC1.5.2 say a free visitor sees no subscriber figure, so their text should be updated to match, like FR2.2.
- Open: whether Risk names members is decided in the Risk review (FR4.4).
- Open: the Coalitions export has no date column, so its "Data as of" needs a source (the newest vote in the underlying export) at build time.
