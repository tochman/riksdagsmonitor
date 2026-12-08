# Interaction specification: dashboards and profiles (US-0106)

Component-level behaviour for the refined boards in `mockups.md`. The build reference for look is the refined canvas; this file fixes states, inputs, keyboard and screen-reader behaviour. Component names are the boards' own names; the implementation lives in the shared dashboard framework (`src/browser/dashboard-framework/`), per requirements FR1.1 and FR5.1.

---

## Summary box ("In short")

| Field | Value |
|---|---|
| Component | SummaryBox |
| Description | Two or three sentences that say what the dashboard shows now (stories US1.1; requirements FR1.2) |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Heading "In short" and the text | data loaded |
| loading | Two placeholder lines, marked busy | data loading |
| error | Hidden; the chart's failed state carries the message | data failed |
| empty | Hidden, without an empty box | view supplies no summary |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| text | string | yes | — | The summary, already in the page language |
| free | boolean | no | false | On free dashboards the box is not shown (FR3.1) |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width, text at 17 px |
| tablet (768–1024px) | Full width |
| desktop (>1024px) | Up to 68ch wide |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `section` labelled by its heading |
| Keyboard interaction | none (not focusable) |
| Label / aria-label | `aria-labelledby` the "In short" heading |
| Contrast ratio | WCAG AA (4.5:1 text, 3:1 UI components) |
| Screen reader | Read in order after the description |
| Focus management | none |

### Usage Example

```
summary: { text: t('parties.summary', figures) }
```

---

## Key figure with Copy

| Field | Value |
|---|---|
| Component | KeyFigure |
| Description | A value, its one-line meaning and a Copy button; the row ends with "Data as of" and "How to cite this" with Copy citation [Q6] |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Value, meaning, Copy | data loaded |
| hover | Copy button underline | mouseover |
| focus | 3 px focus ring on Copy | Tab |
| disabled | not used | — |
| loading | Placeholder blocks for value and meaning | data loading |
| error | Row hidden; chart's failed state explains | data failed |
| empty | Value shows "n/a" with its reason (FR2.4) | zero or empty denominator |
| copied | Button reads "Copied" for 2 s; a polite status line repeats what was copied | Copy activated |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| value | string | yes | — | Formatted value in the page language |
| label | string | yes | — | One-line meaning |
| asOf | string | yes | — | Newest record date of the figure's data (FR1.4) |
| source | string | yes | — | Named CIA export (FR2.4) |

Copy puts on the clipboard: "<value> <label>, data as of <date>. Source: CIA open data, riksdagsmonitor.com/dashboards/<slug>". If the clipboard is not available, the text is selected in a read-only field so the reader can copy it.

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | One figure per row |
| tablet (768–1024px) | Two per row |
| desktop (>1024px) | Four per row |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `button` for Copy; figures in a `dl` |
| Keyboard interaction | Tab to Copy, Enter or Space to copy |
| Label / aria-label | "Copy this figure with its date and source: <value>, <label>" |
| Contrast ratio | WCAG AA (4.5:1 text, 3:1 UI components) |
| Screen reader | `role="status"` line announces "Copied: …" |
| Focus management | Focus stays on the button |

### Usage Example

```
figures: [{ value: '99 %', label: t('parties.fig.winM'), asOf, source: 'view_riksdagen_party_ballot_support_annual' }]
```

---

## Bar chart with exact values (main chart)

| Field | Value |
|---|---|
| Component | ValueBars / ValueColumns |
| Description | Finding as a sentence heading, a note, bars or columns with the exact value beside each, an optional comparison bar, and "Data as of" (FR1.7) |
| Category | display / input (subscriber boards) |

### States

| State | Description | Trigger |
|---|---|---|
| default | Bars with values | data loaded |
| hover | Bar outline darkens | mouseover (subscriber boards) |
| focus | 3 px focus ring around the bar row | Tab |
| disabled | Free boards: bars are plain, not buttons | `drill: false` |
| loading | Placeholder bars and "Loading …" status line; heading and date stay | data loading |
| error | "This chart didn't load." what failed, that the rest works, Try again, Open data | load failed |
| empty | "No data for this choice." why, plus a next action | filter returns nothing |
| pressed | Bar row selected; drill-down open under the chart | bar picked |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| rows | object[] | yes | — | label, value, display, optional cmp, cmpDisplay |
| kind | 'bars' \| 'columns' | yes | 'bars' | Horizontal bars or vertical columns |
| series | object | no | — | Names of the main and comparison series, shown as a key |
| trend | object | no | — | Switch: label, options, picked (period or measure) |
| drill | boolean | no | false | Bars are buttons that open the drill-down |
| chartAsOf | string | yes | — | Newest record date in this chart's data |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Label above the bar, value at its end; comparison bar under the main one; columns keep their count and narrow |
| tablet (768–1024px) | Label left (30 %), bar right |
| desktop (>1024px) | Label left (30 %), bar right |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Subscriber: each bar row is a `button` with `aria-pressed` and `aria-controls` to the panel; free: a list |
| Keyboard interaction | Tab through bars, Enter or Space toggles the drill-down |
| Label / aria-label | "<label>: <value>, <comparison>. Show <what>" |
| Contrast ratio | Bars 3:1 against ground; values 4.5:1 |
| Screen reader | Values are text, not only bar length; comparison stated in words |
| Focus management | Moves to the panel heading on opening (requirements FR1.5, stories AC1.2.1) |

### Usage Example

```
chart: { kind: 'bars', rows, series: { a: '2025', b: '2021' }, drill: true, chartAsOf: '2025-12-31' }
```

---

## Drill-down panel

| Field | Value |
|---|---|
| Component | DrillPanel |
| Description | Opens under the chart for the picked bar; lists the items behind it; Close; link to the full list (FR1.5) [Q4] |
| Category | feedback / navigation |

### States

| State | Description | Trigger |
|---|---|---|
| default (ready) | Heading "<bar>: <what>", count line, items, full-list link | items loaded |
| hover | Link underline | mouseover |
| focus | Focus ring on Close or links | Tab |
| disabled | not used | — |
| loading | Placeholder lines, "Loading <what>…", `aria-busy` | first pick of that bar |
| error | Alert: "These details didn't load." The chart and the rest of the page still work. Try again, Open data | item file failed |
| empty | "Nothing behind this value." with the reason | no items |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| title | string | yes | — | Panel heading |
| items | object[] | yes | — | name, detail, href only when the page exists (FR6.5) |
| more | string | no | — | Count or explanation line |
| link | string | no | — | Full-list link text |
| state | 'ready' \| 'loading' \| 'failed' \| 'empty' | yes | 'loading' | Panel state |
| why | string | when empty | — | The reason nothing is behind the value |

Picking the same bar again closes the panel. Picking another bar replaces it. Try again reloads only this panel's file. Items come from build-time files (NFR4), never row-level exports.

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width; item name and detail stack |
| tablet (768–1024px) | Full width under the chart |
| desktop (>1024px) | Full width under the chart; name and detail on one line |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `section` labelled by its heading (`aria-labelledby`); failed is `role="alert"`; loading line is `role="status"` |
| Keyboard interaction | Tab into items; Close with Enter or Space; Escape closes |
| Label / aria-label | Heading names the bar and what is listed |
| Contrast ratio | WCAG AA (4.5:1 text, 3:1 UI components) |
| Screen reader | Opening announces the heading; loading and failed announced |
| Focus management | On opening, focus moves to the panel heading (`tabindex="-1"`); Close or Escape returns focus to the bar that opened it |

### Usage Example

```
drill: { title: 'Liberals (L): members who voted against the party line', state: 'ready', items: [{ name: 'Member 4 (L)', detail: '6 votes', href: '/profiles/members/0123' }] }
```

---

## Locked view

| Field | Value |
|---|---|
| Component | LockedView |
| Description | Today's dashboard gate, plus "What you get with this dashboard" listing summary, key figures, comparison and drill-down [Q5] |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| default | Gate text, the list, Subscribe and Sign in | not a subscriber |
| hover | Button darkens | mouseover |
| focus | Focus ring | Tab |
| loading | Existing gate check | gate pending |
| error | Existing gate error text | gate check failed |
| empty | n/a | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| dashboard | string | yes | — | Dashboard name for the heading |
| parts | string[] | yes | — | What subscribers get there |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Buttons full width, stacked |
| tablet (768–1024px) | Buttons side by side |
| desktop (>1024px) | Buttons side by side |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `section` with heading; links styled as buttons stay links |
| Keyboard interaction | Tab to Subscribe and Sign in |
| Label / aria-label | Visible text |
| Contrast ratio | WCAG AA |
| Screen reader | List read as a list |
| Focus management | No focus move on load |

### Usage Example

```
<LockedView dashboard="Parties" parts={[...]} />
```

---

## Profile

| Field | Value |
|---|---|
| Component | Profile |
| Description | Member or minister profile; free basics plus one free figure; subscriber summary, figures, bars, roles and activity tabs [Q3] (FR6.3) |
| Category | layout |

### States

| State | Description | Trigger |
|---|---|---|
| default | Full profile | subscriber |
| locked | Basics, the free figure, then the panel "Stats and voting record are for subscribers" listing what subscribers get, with Subscribe and Sign in | not a subscriber |
| focus | Focus ring on tabs, Copy, links | Tab |
| loading | Voting record tab shows placeholders while the server-checked file loads (FR6.4) | tab opened |
| error | Tab shows the failed message with Try again | file failed |
| empty | Tab says why ("None in the last year.") | no items |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| p | object | yes | — | name, initials, partyColor, partyInk, role, facts, freeFigure, summary, figures, bars, roles, tabs, related |
| locked | boolean | yes | — | Free view |
| theme | 'light' \| 'dark' | no | site theme | Theme |

Person ids are opaque strings in links (FR6.7). A field the data lacks is left out (constituency) or shows "n/a" with a reason (FR6.6).

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Initials above name; facts stack; figures one per row; tabs scroll sideways inside their bar |
| tablet (768–1024px) | Initials beside name; figures two per row |
| desktop (>1024px) | As drawn |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Tabs use `tablist`, `tab`, `tabpanel`; initials `aria-hidden` |
| Keyboard interaction | Arrow keys move between tabs; Tab into the panel |
| Label / aria-label | Name is the page `h1` |
| Contrast ratio | Initials text 4.5:1 on the party colour (see design-system-mapping) |
| Screen reader | Party said in text, never by colour |
| Focus management | Selecting a tab keeps focus on it |

### Usage Example

```
<Profile p={member} locked={!subscriber} />
```

---

## Period or measure switch

| Field | Value |
|---|---|
| Component | ChartSwitch |
| Description | A row of options above the chart (year, period or measure); one is chosen |
| Category | input |

| State | Description | Trigger |
|---|---|---|
| default | Chosen option filled, others outlined | load |
| focus | Focus ring | Tab |
| loading | Chart shows its loading state; switch stays usable | option chosen |
| empty | Chart shows "No data for this choice." | option with no rows |

| Requirement | Implementation |
|---|---|
| ARIA role | A `group` labelled by the switch label; each option a `button` with `aria-pressed` |
| Keyboard interaction | Tab to each option, Enter or Space chooses |
| Screen reader | Chart heading and data date update and are announced through a polite status line |
| Focus management | Stays on the option |

## Citation line and related dashboards

- The row of key figures ends with "Data as of <date>. Source: CIA open data" and "How to cite this: Riksdagsmonitor, '<name>' dashboard, data as of <date>, riksdagsmonitor.com/dashboards/<slug>", with a Copy citation button that behaves like the figure Copy (same status line, same fallback).
- "More dashboards" is a `nav` labelled by its heading, with three links to related dashboards; on a phone they stack.

## Column charts

Columns (Election cycle, Pre-election, Seasonal patterns) behave like bars: each column is a button with `aria-pressed`, values are printed above each column, and the comparison column stands beside the main one. Keyboard order runs left to right (right to left in Arabic and Hebrew).

## Language and direction

Every label above comes from i18next keys, in 14 languages (NFR2). For Arabic and Hebrew, the page sets `dir="rtl"`: bars grow from the right, labels sit on the right, and the Copy and Close buttons mirror. Numbers and party letters stay left to right inside the line. The PartiesArabic and MemberProfileArabic boards show the result.

## Sources

- wireframes: `ideation/rough-mockups/wireframes.md` (keyboard order and landmarks per screen, chart states, phone view).
- user-flow: `ideation/rough-mockups/user-flow.md`.
- stories: US1.1–US1.5, US10.2, US11.2 in `inception/user-stories/stories.md`.
- requirements: FR1.1–FR1.8, FR2.4, FR3.1, FR5.1, FR6.3–FR6.7, NFR1–NFR4, NFR7.
- team-practices: `team.md` front-end conventions.
- [Q3]–[Q6] `refined-mockups-questions.md`.

## Assumptions & Open Questions

- [assumption] Column boards keep four to six columns at 360 px; no phone board draws them, so this is checked on the local preview in the first column dashboard's review.
- [assumption] Escape closes the drill-down panel; the boards do not draw it, but it follows the existing site dialog behaviour.
- [assumption] The "Copied" text stays for 2 seconds; the boards show only the copied state.
- Open: the exact build-time file layout for drill-down items is a Construction decision (NFR4 limits each file to 1 MB).
