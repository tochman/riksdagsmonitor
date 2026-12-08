# Components: subscriber value review of each dashboard (US-0106)

The parts of the code this work writes or changes. Five already exist and are extended; two are new: `ProfilePageGenerator` and `ProfileView`. Deployment grouping is decided later, in Units Generation. The design follows the answers in `domain-design-questions.md` [Q1]–[Q5].

## Component catalogue

```yaml
components:
  - name: DashboardFramework
    summary: The shared dashboard section, extended with the parts the refined boards draw
    behaviour: >
      Renders one view per section in the fixed board order. That order is the finding as the
      section heading, the "In short" box (subscriber views only), key figures with Copy, the
      "Data as of" line and the citation line with Copy citation, the period or measure switch,
      and the main chart with the exact value beside every bar and an optional comparison series.
      After the chart come "What this shows", the drill-down panel, the values table and the CSV
      link. Every "Data as of" date is read from the dates file and is never today's date
      (FR1.4). A figure with a zero or empty denominator renders "n/a" with its reason, never 0
      (FR2.4). On views that declare a drill-down, each bar is a button with aria-pressed. Picking
      a bar opens one panel under the chart with its own loading, failed and "nothing behind this
      value" states, and moves focus to the panel heading. Picking the same bar again closes it;
      picking another bar replaces it. Close or Escape returns focus to the
      bar. A failed panel never affects the chart. An item renders as a link only when the view
      gives it an href (FR6.5). Chart states are loading, failed with Try again, and no data for
      the choice; the heading and date stay in place. All text comes from interface text keys in
      14 languages, and the section mirrors in right-to-left pages. Renders through DOM methods,
      never innerHTML with data.
    responsibilities:
      - The view contract (DashboardView, ViewResult) and its new optional parts (summary, data date, citation, drill-down, related links)
      - Rendering, panel and chart states, keyboard and focus behaviour, Copy and Copy citation
      - Loading prepared files and the dates file once per URL, never throwing
    depends_on: []
    dependents:
      - component: DashboardViews
        interaction: mount and render each main view and each kept "More charts" view in its own section
      - component: LegacyChartModules
        interaction: mountWithCharts for charts not yet moved, until each dashboard's review
      - component: ProfileView
        interaction: reuse key figures with Copy, comparison bars, citation line and states on the profile
    external_dependencies:
      - name: Chart.js
        kind: other
        purpose: drawing bars and columns; the values stay as text when it is missing
      - name: Prepared dashboard data files and the dates file (/cia-data/summaries/)
        kind: object-store
        purpose: every number and date a view shows
      - name: Interface Translation Layer (i18next, 14 languages)
        kind: other
        purpose: every label, state message and citation text
      - name: Direction A design tokens (styles/foundation/tokens.css)
        kind: other
        purpose: colours, type and spacing, including the new placeholder, comparison and party tokens
    entities:
      - name: ViewResult
        identifier: viewId
        attributes: [finding, summary, figures, chart, comparison, drill, related, explainer, table, empty]
      - name: KeyFigure
        identifier: figureKey
        attributes: [value, label, asOf, source, reason]
        references:
          - entity: DataDate
            owned_by: DashboardDataBuilder
            relationship: each figure's asOf is the DataDate of the file it came from
      - name: DrillPanel
        identifier: barKey
        attributes: [title, state, items, more, link, why]
        references:
          - entity: DrillItemSet
            owned_by: DashboardDataBuilder
            relationship: each open panel shows one DrillItemSet

  - name: DashboardViews
    summary: The 14 dashboards' view definitions, one per section, including each kept "More charts" chart
    behaviour: >
      One ViewDefinition per main chart and one for each "More charts" chart kept in the
      dashboard's review [Q1]. A view chooses its prepared files, periods, finding sentence,
      summary, figures, comparison, drill-down and related dashboards. It holds no rendering code
      of its own. Free views (Attendance, Close votes, Government alignment, Committee workload)
      declare no summary, key figures, comparison or drill-down (FR3.1). Finding and summary
      texts name their period. Vote-by-vote findings say session 2013/14, and party-level
      findings say the year, per the refined mockups. A drill-down item gets an href only when its
      profile or source page exists. Views are pure functions of their data, so each one tests
      against fixtures. A dropped "More charts" chart is deleted with its view file.
    responsibilities:
      - What each dashboard shows and says, per its approved board and review
      - Which prepared files and periods each chart uses
    depends_on:
      - component: DashboardFramework
        interaction: mount and render each view's section
        style: sync
    dependents:
      - component: DashboardAccessGate
        interaction: the gate hands a subscriber page's containers to the views once access is "subscribed"
    external_dependencies:
      - name: Prepared dashboard data files (/cia-data/summaries/)
        kind: object-store
        purpose: the rows each view builds from
    entities:
      - name: ViewDefinition
        identifier: viewId
        attributes: [sources, periods, defaultPeriod, build, drill, related, free]
        references:
          - entity: PreparedFile
            owned_by: DashboardDataBuilder
            relationship: each view reads one or more prepared files

  - name: DashboardDataBuilder
    summary: The build step that turns CIA exports into every small file the dashboards and profiles read
    behaviour: >
      Grows from today's summaries builder (prebuild step 13), with one module per dashboard
      [Q4]. Reads the CIA exports once and writes the prepared summaries, the drill-down item
      sets, the per-person figure files and one dates file holding the newest record date of
      every file it writes [Q2]. It writes nothing until every file is built, then moves them
      into place. A missing, unreadable or empty source fails the step, names the file and
      leaves the previous files. No prepared file may exceed 1 MB; a larger one fails the build,
      naming the file (NFR4). Person ids stay opaque strings, with leading zeros and length kept
      (FR6.7). A value that cannot be computed is written as empty with a reason code, never 0
      (FR2.4). Uses the same pure analytics functions the browser tests use, so build-time and
      fixture results agree. It decides which person ids get a profile page (current members
      and ministers) and writes that as the profile index. Every drill-down item about a person
      carries the profile path only when the person is in the index, so a former member is
      plain text (FR6.5). ProfilePageGenerator writes pages from the same index, so a link never
      points at a missing page.
    responsibilities:
      - Every prepared file, its size limit and its data date
      - The profile index: which people have a profile page
      - Person figures shared by drill-downs, the Attendance member lookup and profiles (FR2.6)
    depends_on: []
    dependents:
      - component: ProfilePageGenerator
        interaction: read each person's basics and free figure to write into the page
    external_dependencies:
      - name: CIA data exports (cia-data/*.csv)
        kind: object-store
        purpose: the only data source (no new sources in scope)
    entities:
      - name: PreparedFile
        identifier: path
        attributes: [rows, sourceExports, sizeBytes]
      - name: DataDate
        identifier: path
        attributes: [newestRecordDate, sourceExport, rule]
        references:
          - entity: PreparedFile
            owned_by: DashboardDataBuilder
            relationship: each prepared file has one data date
      - name: DrillItemSet
        identifier: dashboardIdAndBarKey
        attributes: [title, items, count, period]
        references:
          - entity: ProfileIndex
            owned_by: DashboardDataBuilder
            relationship: an item about a person carries a profile path only when the person is in the index
      - name: PersonFigures
        identifier: personId
        attributes: [name, party, role, ministry, inOfficeSince, roles, freeFigure, figures, comparison, asOf, hasProfile]
      - name: ProfileIndex
        identifier: kindAndPersonId
        attributes: [kind, personId, path]

  - name: ProfilePageGenerator
    summary: Writes one profile page per current member and minister at build time, translated in the browser
    behaviour: >
      For each current member and minister, writes one page (one URL per person, per the site's
      one-page-per-URL rule [Q5]) whose HTML holds the free part [Q3], written in English for search
      engines and translated in the browser by the interface text layer into the chosen language,
      right to left for Arabic and Hebrew. That part is the breadcrumb, name, initials on the party
      colour, role line, party, years in office, committees and roles (or offices held), and the
      one free figure with its data date. The subscriber part is an empty container for
      ProfileView. Adds the pages to the Vite page sets and the sitemap, and writes the profile
      index of every person id that has a page. Reports how many pages it
      wrote, and fails on a record it cannot render, naming the person id (NFR6). Constituency and
      photo are left out (FR6.6). Person ids are opaque in file names and links (FR6.7).
    responsibilities:
      - Profile page set, its URLs (profiles/members/<person id>, profiles/ministers/<person id>) and its free content
    depends_on:
      - component: DashboardDataBuilder
        interaction: read PersonFigures for every current member and minister
        style: sync
    dependents: []
    external_dependencies:
      - name: Shared Page Frame and static page generator pattern (scripts/generate-content-pages/)
        kind: other
        purpose: header, footer, language links and page shell
      - name: Vite page sets (vite.config.js)
        kind: other
        purpose: building and serving the generated pages
      - name: Interface Translation Layer (i18next, 14 languages)
        kind: other
        purpose: labels in the free part
    entities:
      - name: ProfilePage
        identifier: personId
        attributes: [kind, path, freeContent]
        references:
          - entity: PersonFigures
            owned_by: DashboardDataBuilder
            relationship: each page shows one person's figures
          - entity: ProfileIndex
            owned_by: DashboardDataBuilder
            relationship: a page is written for each entry in the profile index, and for no one else

  - name: ProfileView
    summary: The subscriber part of a profile page, mounted in the browser after the gate allows it
    behaviour: >
      Once DashboardAccessGate says "subscribed", loads the person's prepared figure file and
      renders the summary, key figures with Copy, the comparison bars, the citation line and the
      activity tabs, using DashboardFramework's parts. The voting record tab reads
      /api/members-file voting-history/<person id>.json through the server-checked members'
      file, never a public file (FR6.4). A 401 or 403 there shows the members' sign-in or renew
      notice in the tab only. Each tab has loading, failed with Try again, and an empty state
      with a reason. For non-subscribers it is never mounted: the gate shows the panel listing
      what subscribers get.
    responsibilities:
      - Subscriber part of member and minister profiles, and the voting record tab
    depends_on:
      - component: DashboardFramework
        interaction: render figures, comparison bars, citation and states
        style: sync
    dependents:
      - component: DashboardAccessGate
        interaction: the gate hands the profile's subscriber container over once access is "subscribed"
    external_dependencies:
      - name: Members' file API (/api/members-file, Supabase functions)
        kind: third-party-api
        purpose: the server-checked per-member voting record
      - name: Prepared person figure files (/cia-data/summaries/people/)
        kind: object-store
        purpose: subscriber figures per person
    entities:
      - name: ProfileTabState
        identifier: personIdAndTab
        attributes: [tab, state, items, reason]
        references:
          - entity: PersonFigures
            owned_by: DashboardDataBuilder
            relationship: the subscriber part shows one person's figures

  - name: DashboardAccessGate
    summary: Decides who sees subscriber parts and hands containers over; extended for profiles and the locked view list
    behaviour: >
      Keeps the one access list of dashboard slugs and tiers, and adds the profile page kinds,
      whose subscriber container is gated. States are checking, subscribed (hand containers to the
      lazy loader once, which imports the subscriber code dynamically), for-subscribers, ended
      and unavailable. Subscriber modules are reached only through that dynamic import, never a
      static one, so non-subscribers download none of them. The for-subscribers notice now
      also lists what subscribers get on that dashboard or profile [refined mockups Q5]. A product
      gate only: the CSVs stay public; the voting record is protected on the server (NFR7). For
      non-subscribers no subscriber code or data is loaded, so locked parts never reach assistive
      technology.
    responsibilities:
      - Access tiers for dashboards and profiles, gate states and the locked view
    depends_on:
      - component: DashboardViews
        interaction: hand a subscriber dashboard's containers over when access is "subscribed"
        style: sync
      - component: LegacyChartModules
        interaction: hand over the older "More charts" containers until they are moved
        style: sync
      - component: ProfileView
        interaction: hand over a profile's subscriber container when access is "subscribed"
        style: sync
    dependents: []
    external_dependencies:
      - name: Subscription status API (/api/subscription-status)
        kind: third-party-api
        purpose: whether the visitor is subscribed, cached five minutes
    entities:
      - name: AccessPolicyEntry
        identifier: slug
        attributes: [tier, containerIds, kind, whatYouGet]
        references:
          - entity: ViewDefinition
            owned_by: DashboardViews
            relationship: each dashboard slug gates the views on one page
      - name: AccessDecision
        identifier: slugAndSession
        attributes: [state, checkedAt]
        references:
          - entity: AccessPolicyEntry
            owned_by: DashboardAccessGate
            relationship: each decision is for one policy entry

  - name: LegacyChartModules
    summary: The older "More charts" modules, cleaned of invented values first, then emptied chart by chart
    behaviour: >
      Before any dashboard review, every invented value is removed [requirements Q3; FR2.1]. That
      covers the random numbers and the random "ethics" list in the risk module, the mock and
      synthetic fallbacks in the coalition and anomaly modules, and "Last updated" set to today in
      the party module. A failed load then shows the framework's failed state. In each
      dashboard's review, every kept chart moves to DashboardViews and every dropped chart is
      deleted with its code (FR5.1). The module is deleted when it has no charts left.
    responsibilities:
      - Charts not yet reviewed, with no invented values
    depends_on:
      - component: DashboardFramework
        interaction: mountWithCharts and the failed state
        style: sync
    dependents:
      - component: DashboardAccessGate
        interaction: the gate hands over the "More charts" container when access is "subscribed"
    external_dependencies:
      - name: CIA data exports (cia-data/*.csv)
        kind: object-store
        purpose: what the remaining older charts still fetch, until moved
      - name: Chart.js and D3
        kind: other
        purpose: drawing the older charts
    entities: []
```

## Component Diagram

```mermaid
graph TD
  Gate["DashboardAccessGate"] -->|"hands over containers when subscribed"| Views["DashboardViews"]
  Gate -->|"hands over More charts until moved"| Legacy["LegacyChartModules"]
  Gate -->|"hands over subscriber container"| PView["ProfileView"]
  Views -->|"mount and render"| FW["DashboardFramework"]
  Legacy -->|"mountWithCharts"| FW
  PView -->|"figures, bars, citation, states"| FW
  PGen["ProfilePageGenerator"] -->|"PersonFigures (build time)"| Data["DashboardDataBuilder"]
```

Text fallback: the gate hands containers to the views, the older modules and the profile view, all three of which render through the framework. At build time, the profile page generator reads person figures and the profile index from the data builder. The browser parts read the builder's prepared files and dates file as files, not by calling the builder.

### File contracts

The browser components depend on `DashboardDataBuilder` through three file contracts, not calls: the prepared files (read by DashboardViews), the dates file (read by DashboardFramework), and the person figure files (read by ProfileView). The builder owns all three formats. Functional Design pins them, and a contract test on each format keeps builder and readers in step.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| DashboardFramework | Shared section with summary, figures, Copy, dates, citation, drill-down, states | — | DashboardViews, LegacyChartModules, ProfileView | ViewResult, KeyFigure, DrillPanel |
| DashboardViews | What each of the 14 dashboards shows, one view per section | DashboardFramework | DashboardAccessGate | ViewDefinition |
| DashboardDataBuilder | Every prepared file, its size limit and date, and the profile index | — | ProfilePageGenerator | PreparedFile, DataDate, DrillItemSet, PersonFigures, ProfileIndex |
| ProfilePageGenerator | One page per person with the free part, translated in the browser | DashboardDataBuilder | — | ProfilePage |
| ProfileView | Subscriber part of a profile and the voting record | DashboardFramework | DashboardAccessGate | ProfileTabState |
| DashboardAccessGate | Tiers, gate states, locked view | DashboardViews, LegacyChartModules, ProfileView | — | AccessPolicyEntry, AccessDecision |
| LegacyChartModules | Older charts until moved, no invented values | DashboardFramework | DashboardAccessGate | — |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| ViewResult | DashboardFramework | viewId | finding, summary, figures, chart, comparison, drill, related, explainer, table, empty | — |
| KeyFigure | DashboardFramework | figureKey | value, label, asOf, source, reason | DataDate |
| DrillPanel | DashboardFramework | barKey | title, state, items, more, link, why | DrillItemSet |
| ViewDefinition | DashboardViews | viewId | sources, periods, defaultPeriod, build, drill, related, free | PreparedFile |
| PreparedFile | DashboardDataBuilder | path | rows, sourceExports, sizeBytes | — |
| DataDate | DashboardDataBuilder | path | newestRecordDate, sourceExport, rule | PreparedFile |
| DrillItemSet | DashboardDataBuilder | dashboardIdAndBarKey | title, items, count, period | ProfileIndex |
| PersonFigures | DashboardDataBuilder | personId | name, party, role, ministry, inOfficeSince, roles, freeFigure, figures, comparison, asOf, hasProfile | — |
| ProfileIndex | DashboardDataBuilder | kindAndPersonId | kind, personId, path | — |
| ProfilePage | ProfilePageGenerator | personId | kind, path, freeContent | PersonFigures, ProfileIndex |
| ProfileTabState | ProfileView | personIdAndTab | tab, state, items, reason | PersonFigures |
| AccessPolicyEntry | DashboardAccessGate | slug | tier, containerIds, kind, whatYouGet | ViewDefinition |
| AccessDecision | DashboardAccessGate | slugAndSession | state, checkedAt | AccessPolicyEntry |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| DashboardFramework | Chart.js | other | Bars and columns; values stay as text without it |
| DashboardFramework | Prepared files and dates file | object-store | Numbers and dates |
| DashboardFramework | Interface Translation Layer | other | Text in 14 languages |
| DashboardFramework | Direction A design tokens | other | Look, including new tokens |
| DashboardViews | Prepared files | object-store | Rows for each view |
| DashboardDataBuilder | CIA data exports | object-store | Only data source |
| ProfilePageGenerator | Shared Page Frame and page generator pattern | other | Page shell |
| ProfilePageGenerator | Vite page sets | other | Build and serve pages |
| ProfilePageGenerator | Interface Translation Layer | other | Free-part labels |
| ProfileView | Members' file API | third-party-api | Server-checked voting record |
| ProfileView | Prepared person files | object-store | Subscriber figures |
| DashboardAccessGate | Subscription status API | third-party-api | Subscribed or not |
| LegacyChartModules | CIA data exports | object-store | Remaining older charts |
| LegacyChartModules | Chart.js and D3 | other | Older charts |

## Rationale

| Component | Why it is a separate building block |
|---|---|
| DashboardFramework | One place owns how every dashboard section looks and behaves. The boards' new parts (summary, dates, citation, drill-down, states) are the same on all 14 dashboards and the profiles, so they change together (ADR-001). |
| DashboardViews | What a dashboard says changes in each review, one dashboard at a time; how it renders does not. Keeping views free of rendering lets each review touch one file per chart (ADR-002). |
| DashboardDataBuilder | Runs at build time against 25 MB of exports the browser never loads, with its own failure rule and size limit. It is the single source of every number shown, so dashboards and profiles agree (ADR-003, ADR-005). |
| ProfilePageGenerator | A distinct lifecycle: about 373 pages written at build time from the profile index, checked against the build timeout (NFR6) (ADR-004). |
| ProfileView | The only part that reads the server-checked members' file, with its own sign-in and renew responses (ADR-004). |
| DashboardAccessGate | Access rules change for product reasons, not for chart reasons. One list of tiers keeps dashboards and profiles consistent (ADR-007). |
| LegacyChartModules | A shrinking set with a distinct change pattern: cleaned once, then emptied chart by chart. Keeping it apart makes its end visible (ADR-006). |

### Alternatives Rejected

- **Drill-down panel as its own component:** its states, focus and Copy behaviour are framework rules shared by every view, and a panel without a chart has no meaning. It stays inside DashboardFramework.
- **Several charts per view** ([Q1] option B): this would give the framework a second layout model, and a dropped chart would mean editing a shared view.
- **A separate drill-down builder** ([Q4] option B): two build steps would read the same exports and could disagree on figures and dates.
- **Profile subscriber figures written into the HTML and hidden** ([Q3] option B): it puts subscriber content into every public page, where search engines and assistive technology can read it.

## Sources

- requirements: `inception/requirements-analysis/requirements.md` FR1–FR7, NFR1–NFR7.
- stories: `inception/user-stories/stories.md` US1.1–US16.1, US10.2, US11.2, US2.1.
- architecture: `codekb/riksdagsmonitor/architecture.md`, Dashboards Layer, Transactions 6–8.
- component-inventory: `codekb/riksdagsmonitor/component-inventory.md`: Dashboard Framework and Views, Dashboard Chart Modules, Subscriber Access Gates, Dashboard Summaries Builder, Account and Members Pages.
- team-practices: `team.md` (TDD, coverage floor, strict TypeScript, 14 languages).
- Refined mockups: `inception/refined-mockups/mockups.md` and `interaction-spec.md`.
- [Q1]–[Q5] `domain-design-questions.md` in this folder.

## Assumptions & Open Questions

- Open: requirements FR6.1 and FR6.2 still say one page per person and language. [Q5] changed this to one page per person, following the site rule; their text should be updated to match, along with FR2.2 and FR6.3 from Refined Mockups.
- [assumption] Person figure files live under `/cia-data/summaries/people/`, one per person, each well under 1 MB. The exact layout is a Functional Design choice.
- [assumption] Profiles are gated by the same five-minute access result as dashboards; the voting record keeps its own server check.
- Open: units and their order (shared parts, honest data, then dashboards in hub order) are set in Units Generation.
