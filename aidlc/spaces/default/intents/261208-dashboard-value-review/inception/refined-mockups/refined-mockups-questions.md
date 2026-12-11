# Refined Mockups Questions: subscriber value review of each dashboard (US-0106)

Built from the approved boards (`ideation/rough-mockups/wireframes.md`, canvas https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25), `user-flow.md`, `inception/user-stories/stories.md` and `inception/requirements-analysis/requirements.md`. The open points carried here come from requirements (Assumptions: free profile fields and drill-down states; Open: the locked view), user-flow (Assumptions: copy buttons) and NFR1–NFR3 (dark theme, right-to-left, phone width). Data support is from codekb `api-documentation.md` §7.3.

## Q1. [Designer] Which boards are refined at this stage

Each subscriber dashboard's figures, comparison and drill-down content are settled in its own review (requirements FR4.2, stories [Q3]). The shared parts are built first and are the same everywhere (FR1).

A. The shared parts only: the dashboard pattern, the drill-down panel with its states, chart states, the profile and its free view, the locked view, the phone view and the variants in Q7. The 14 dashboard boards stay as approved and are refined in each review
B. The shared parts plus all 14 dashboard boards, updated now to figures the data supports and to session 2023/24 wording
C. The shared parts plus the first five in hub order (the four free dashboards and Parties)
X. Other (please specify)

[Answer]: B

## Q2. [Designer] Where the refined boards go

The approved rough boards are the build reference today (memory: follow the mockups closely).

A. On the same canvas, in a new "Refined" section; the approved rough boards stay unchanged beside them
B. On a new, separate canvas, linked from the old one
C. Replace the approved boards in place on the same canvas
X. Other (please specify)

[Answer]: B

## Q3. [Designer] The free basics on a profile

The free view shows the basics (FR6.3). The exports hold name, party, birth year, years in office and committee, ministry and party roles over time, but no constituency and no photo (codekb §7.3).

A. Name, role line, party, years in office, and committees and roles (or offices held); the photo is replaced by the person's initials on their party colour, and constituency is left out until a source exists
B. As A, plus one free figure (attendance this term) as a taste of the subscriber view
C. As A, but committees and roles move to the subscriber part
X. Other (please specify)

[Answer]: B

## Q4. [Designer] States of the drill-down panel

The chart states are drawn (Chart states board); the drill-down panel's own states are not (requirements, Assumptions).

A. The panel gets the same three states as a chart, inside the panel: loading while its items load on the first pick, failed with Try again, and "nothing behind this value" with the reason
B. The drill-down items load with the chart, so the panel only needs "nothing behind this value"; if they fail, the bars stay plain values with one line saying the details could not load
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] The locked view of a subscriber dashboard

A visitor without a subscription sees today's locked view (sign in or subscribe). Pricing and which dashboards are free stay unchanged (intent-statement Q8).

A. Leave the locked view as it is
B. Add a short list of what subscribers get on that dashboard (summary, key figures, comparison, drill-down), like the panel on the free profile
X. Other (please specify)

[Answer]: B

## Q6. [Designer] Copy buttons

The "How to cite this" line and the key figures are drawn as plain text (user-flow, Assumptions).

A. Plain text, no buttons, as drawn
B. A "Copy citation" button on the citation line only
C. Copy buttons on each key figure and on the citation line
X. Other (please specify)

[Answer]: C

## Q7. [Designer] Extra variants to draw

The boards are drawn in English, light theme, at desktop width, with one phone board (Parties). Every page must pass in light and dark themes and work right to left in Arabic and Hebrew (NFR1, NFR2).

A. The shared dashboard pattern and the profile in dark theme and in Arabic (right to left)
B. Dark theme only
C. No extra variants; dark and right to left follow from the existing site styles
X. Other (please specify)

[Answer]: A

## Q8. [Product owner] Vote data for the vote-by-vote dashboards (added during this stage)

While checking the real data, I found that the vote-by-vote export (`view_riksdagen_committee_ballot_decision_party_summary.csv`) holds only 6 votes for session 2023/24, 2 for 2022/23 and 1 for 2024/25. Its last complete session is 2013/14, with 473 votes. Other CIA exports in the same data run to 2026: `party/distribution_annual_party_votes.csv` (attendance per party per year) and `view_riksdagen_party_longitudinal_performance_sample.csv` (winning-side and attendance rates per party per half-year). This revises requirements FR2.2 ([Q1] there), which assumed 2023/24 was a full session.

A. Attendance and Parties use the party data that runs to 2026. Close votes and Government alignment need vote-by-vote counts, so they show 2013/14, the newest session with full records, clearly dated
B. Keep 2023/24, with a note on each affected chart that the session holds only 6 recorded votes
C. As A, but Close votes and Government alignment show the term 2022–2026, with a note that it rests on 9 recorded votes
X. Other (please specify)

[Answer]: A
