# User Flow: subscriber value review of each dashboard (US-0106)

Built from `intent-statement.md` (intent-statement: the four groups of readers), `scope-document.md` (scope-document: the review checklist and the value stream) and `intent-backlog.md` (intent-backlog: the 14 dashboards in hub order), and the boards on the design canvas https://claude.ai/artifact/9j9TTpZbjX6KuwZGhFnU25 described in `wireframes.md`.

## Sources

- [desc] Initial description: the maintainer wants to review each of the 14 dashboards one at a time and update its interface elements and the data it presents, so every dashboard adds more value for subscribers.
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q1]–[Q7] `rough-mockups-questions.md` in this folder.
- Intent statement: the target readers are journalists and editors, political analysts and public-affairs professionals, researchers and students, and engaged citizens ahead of the 2026 election.

## Flow 1: A journalist checks a subscriber dashboard for a story

```
Flow: Quote a finding from a subscriber dashboard
Persona: Journalist covering the Riksdag (signed in, subscriber)
Trigger: Needs a current, quotable figure on how parties vote
Steps:
  1. Dashboard hub -> picks Parties -> Parties page opens at the top
  2. Name and "In short" box -> reads the summary -> knows what the page shows and why it matters now
  3. Key figures row -> picks a figure -> copies it with the "Data as of" date and the "How to cite this" line
  4. Main chart -> switches the period to "Last term" -> bars show last term's shares
  5. Main chart -> picks the Centre Party bar -> drill-down panel opens under the chart with the members who voted against the party line
  6. Drill-down panel -> follows a member link -> that member's profile opens (party, key figures, votes with the party by subject, latest activity)
  7. Member profile -> switches Latest activity to "Votes against the party" -> sees each vote where they broke ranks
Success outcome: A figure with its date and source, and the names behind it, ready to quote
Error paths:
  - Data file fails to load -> the chart panel says the data did not load, the rest of the page works -> Try again, or open the data page
  - The chosen period has no data -> the panel says why and offers another period -> picks it
```

<!-- Text fallback: hub, Parties page, summary, key figures with date and citation, period switch, pick a bar, drill-down panel, member link to the politician dashboard; errors show a failed-load message with Try again, or a no-data message offering another period. -->

## Flow 2: A visitor reads a free dashboard

```
Flow: Read a free dashboard
Persona: Engaged citizen, not signed in
Trigger: Wants to know how often parties turn up to vote
Steps:
  1. Dashboard hub -> picks Attendance -> Attendance page opens
  2. Name and one-line description -> knows what the page shows
  3. Main chart -> reads the finding sentence and the exact share beside each party, with the data date
  4. More charts -> picks "Look up one member's attendance" -> types a name -> that member's attendance shows
  5. Follows the member's name -> the free view of the member's profile opens: party, constituency, committees and roles, and a panel listing the stats and voting record that subscribers get, with Subscribe and Sign in
Success outcome: A clear answer with exact numbers and the date of the data, and a clear view of what a subscription adds
Error paths:
  - The member has no votes this session -> the panel says why and offers last session or another member -> picks one
```

<!-- Text fallback: hub, Attendance page, description, finding with exact values and data date, then the member lookup; a member with no votes gets a no-data message offering last session or another member. -->

## Flow 3: The maintainer reviews one dashboard (the value stream)

```
Flow: Review one dashboard
Persona: Maintainer
Trigger: The next dashboard in hub order is up
Steps:
  1. Opens the dashboard on the local subscriber preview, beside its board on the design canvas
  2. Walks through it against the checklist: summary, key figures with date, trend or comparison, drill-down (subscriber dashboards); interface fixes only (free dashboards)
  3. Says what to change, including which comparison form fits this dashboard
  4. The change is designed, built test-first and shown again on the preview
  5. Approves the dashboard; it is marked done and the next one starts
Success outcome: One dashboard judged and approved; after all 14, the work is merged and released by the maintainer
Error paths:
  - The real data does not support a drawn figure or summary -> the figure is dropped or replaced in that review
```

<!-- Text fallback: the maintainer opens the next dashboard on the subscriber preview beside its board, checks it against the checklist, says what to change, sees it rebuilt test-first, and approves it before the next starts. -->

## Where the flows meet the pattern

| Step | Part of the page | Who gets it |
|---|---|---|
| Know what the page shows | One-line description; "In short" box | All; subscribers |
| Quote a figure | Key figures, "Data as of", "How to cite this" | Subscribers |
| Compare | Thin last-term bar, period switch or side-by-side columns, per dashboard [Q3] | Subscribers |
| See what is behind a number | Drill-down panel under the chart [Q4] | Subscribers |
| Recover from a problem | Loading, error and no-data states of the chart panel [Q5] | All |

## Assumptions & Open Questions

- [assumption] The citation line and the drill-down links are drawn as plain links; whether "copy" buttons are added is settled in Refined Mockups.
- [assumption] The non-subscriber view of a subscriber dashboard (the locked state) is unchanged in this round, since pricing and which dashboards are free are out of scope (scope-document).
