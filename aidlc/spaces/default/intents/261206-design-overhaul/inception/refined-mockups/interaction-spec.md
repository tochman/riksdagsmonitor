# Interaction Specification: US-0405 design overhaul

Component-level behaviour for the refined boards, in the shape of the design agent's component spec template. It is built from `wireframes.md` (wireframes), `user-flow.md` (user-flow), `stories.md` (stories) and `requirements.md` (requirements).

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q1]–[Q8] `refined-mockups-questions.md` in this folder.

## Theme switch

- **Purpose:** choose light or dark (stories US1.11).
- **Element:** `<button aria-pressed>` labelled "Dark theme", showing "Dark" in light mode and "Light" in dark mode.
- **States:**
  - not chosen: follows the computer's setting on first load
  - chosen: the site's choice wins over the computer's setting and is remembered
- **Behaviour:** one press flips the theme at once, with no animation beyond the colour change. Under `prefers-reduced-motion` there is no transition at all.
- **Never:** patterned or textured backgrounds in either theme. [Q4]

## Stacked table rows (phone)

- **Purpose:** wide tables readable at 360 px (stories US1.6–US1.10). [Q3]
- **Structure:** the same `<table>` markup. Below the phone breakpoint each `<tr>` lays out as a block, with its row header first in serif. Each cell shows its column header as a label before the value.
- **Applies to:** dashboard hub, open data downloads, privacy companies, article "How each party voted".
- **Edge cases:**
  - Long German or Finnish labels wrap inside the label column.
  - Right to left, label and value swap sides.
  - Numbers keep tabular figures.

## Subscriber gate on a dashboard

- **Purpose:** the 10 subscriber dashboards ask for a subscription (Refined Mockups Q8; see `mockups.md`).
- **States, in order:**
  1. **Checking:** "Checking your subscription…" as a status line. The dashboard content is not shown yet.
  2. **Subscribed:** the dashboard as drawn in `A-Dashboard`.
  3. **Signed out or never subscribed:** the "For subscribers" notice with Subscribe (primary) and Sign in, then what the dashboard offers, then links to the free dashboards.
  4. **Subscription ended:** the "subscription ended" notice with "Renew your subscription".
  5. **Service unavailable:** the error notice. The rest of the page stays usable.
- **Return path:** Sign in returns the visitor to the same dashboard afterwards.

## Notices (members' area, account, gate)

- **Kinds:**
  - info: blue left rule on a pale blue ground, `role="status"`
  - error: red left rule on a pale red ground, `role="alert"`
- **Content:** an icon, an optional bold title, one sentence, and at most one action. Never colour alone.
- **Wording:** the site's current `members.gate.*` texts in 14 languages. New texts ("For subscribers", the gate sentence) are added in all 14.

## Hub access marker

- "Subscribers" rows show a lock icon (decorative, `aria-hidden`) before the word, and the word itself carries the meaning. "Free" rows show the word only.
- The caption says what the marker means.

## Assumptions & Open Questions

None.
