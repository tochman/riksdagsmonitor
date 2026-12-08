# Scope Document: subscriber value review of each dashboard (US-0106)

Built on the approved `intent-statement.md` (`aidlc/spaces/default/intents/261208-dashboard-value-review/ideation/intent-capture/intent-statement.md`) and the answers in `scope-definition-questions.md`.

## In Scope

- **All 14 dashboards**, reviewed one at a time in the order of the dashboard hub table (intent statement).
- **Subscriber dashboards (10):** parties, coalitions, committees, ministers, politician, election cycle, pre-election, seasonal patterns, anomaly detection, risk. Each gets interface fixes and added data or views for subscribers (intent statement).
- **Free dashboards (4):** attendance, close votes, government alignment, committee workload. Interface fixes only; no added data (intent statement).
- **The review checklist** each dashboard is judged against (Q1). For subscriber dashboards it asks for:
  - a short plain-language summary of what the dashboard shows and why it matters, at the top;
  - key findings or numbers a journalist can quote, with the date of the data;
  - trends over time or comparisons (party vs party, this term vs last);
  - drill-down from a chart to the members, votes or documents behind it.
- **How a review works:** the maintainer walks through the dashboard on the local subscriber preview and says what to change (Q4).
- **Minimum per dashboard:** no fixed minimum; what each subscriber dashboard must get is decided in its own review (Q2).

## Out of Scope

- New data sources beyond the CIA exports the site already uses (intent statement).
- Changes to pricing, plans, or which dashboards are free (intent statement).
- New dashboards (intent statement).
- Changes to the dashboard hub page and navigation (intent statement).
- A data download (CSV) was offered as a checklist item and not chosen; it is not a checklist requirement (Q1).

## Constraints

- Only the maintainer decides and approves the changes to each dashboard (intent statement).
- No deadline for the whole review or any dashboard (Q5).
- Project rules apply to every change: all 14 language variants updated when page text changes, TDD, coverage floor kept, no TypeScript `any`, human review and DCO sign-off on AI-assisted code (project and team rules).

## Value Stream

1. Maintainer opens the next dashboard (hub order) on the local subscriber preview.
2. Maintainer walks through it and says what to change, using the checklist.
3. The changes are designed, built test-first and shown again on the preview.
4. Maintainer approves the dashboard; it is marked done and the next one starts.
5. When all 14 are approved, the work is merged and released by the maintainer.

## Assumptions & Open Questions

- Open: whether shared building blocks (summary box, "data as of" line) are built before the dashboards or at the first dashboard that needs them is not yet decided (Q3). Until decided, the plan builds each at the first dashboard that needs it and reuses it after; this can change at any review.
- Assumption: the free dashboards are judged against the interface parts of the checklist only, since they get no added data.
