# Architecture decisions: subscriber value review of each dashboard (US-0106)

Each decision records its context, the choice, its consequences (including security and compliance) and the alternatives rejected. Component names refer to `components.md`.

## ADR-001: Extend the shared dashboard framework instead of building a new one

- **Context:** The refined boards add a summary, key figures with Copy, a data date, a citation line, a drill-down panel with its own states, and related links. These parts look the same on all 14 dashboards and on the profiles. The existing framework already renders the finding, figures, chart, states and table, and has tests (`tests/dashboard-framework/`, 12 files). Its contract has no field for the new parts (codekb, Dashboards Layer).
- **Decision:** Add optional parts to the view contract (`summary`, `asOf` from the dates file, `citation`, `drill`, `related`, `comparison`), and add the panel and Copy behaviour to `DashboardFramework`. A view that omits a part renders without it and without an empty box (FR1.1).
- **Consequences:** One place to test focus, states and right-to-left behaviour. The four free views keep working unchanged until their reviews. The framework grows past 1,347 lines, so the new parts go in their own files (panel, copy, citation). Security: rendering stays on DOM methods with no `innerHTML` of data; Copy writes plain text only.
- **Alternatives Rejected:** A new dashboard component library (it would duplicate tested states and leave two renderers in use during the reviews). Drawing the new parts in each older module (it would cement 10 copies of colours, text and loading that FR5.1 removes).

## ADR-002: One view per section, including each kept "More charts" chart

- **Context:** A subscriber page has a main chart and several "More charts" drawn by an older module. FR5.1 moves kept charts into the framework and deletes dropped ones [requirements Q6].
- **Decision:** Every kept chart becomes its own `ViewDefinition`, mounted in its own framework section under "More charts" [Q1].
- **Consequences:** No new layout concept. Each chart has its own fixture test, and dropping a chart deletes one view file. A page loads each section lazily as it comes into view. Pages get more sections, so the page tests check section order. Security: none beyond ADR-001.
- **Alternatives Rejected:** One view returning several charts ([Q1] option B): a second layout model, and dropping a chart means editing a shared view. Deciding per dashboard ([Q1] option C): two patterns to maintain.

## ADR-003: Data dates come from a dates file written by the build

- **Context:** Every "Data as of" date must be the newest record in that chart's data (FR1.4). The browser never loads the 14 MB ballot export or the 11 MB decisions export, and today the summaries carry no date (codekb, Dashboard Summaries Builder).
- **Decision:** `DashboardDataBuilder` writes one dates file listing each prepared file's newest record date, the export it came from, and the rule used [Q2]. For yearly exports, the rule is the newest complete year. `DashboardFramework` reads it and shows the date under each chart and figure row.
- **Consequences:** One rule for every chart, tested once. A chart never shows today's date. The dates file and the data must come from the same build, so the builder writes them together in its all-or-nothing step. Security: a public file holding only dates; no personal data.
- **Alternatives Rejected:** Views working the date out in the browser ([Q2] option B): impossible for prepared files whose rows lack dates, and it gives two rules. A date column in every file ([Q2] option C): it repeats one value on every row and changes every file format.

## ADR-004: Profile pages hold the free part in HTML; subscriber figures load per person

- **Context:** Requirements [Q5] chose page-per-person profiles, written as one page per person and language. The site rule of 4 December 2026 is one page per URL, with the interface translated in the browser in 14 languages and no per-language copies. Profiles show the free basics and one free figure [refined mockups Q3]. The subscriber figures come from public exports, and the voting record comes from the server-checked members' file (FR6.4).
- **Decision:** One page per person, following the site rule [Q5]. `ProfilePageGenerator` writes the free part into each page's HTML in English, and the browser translates the labels into the chosen language (`?lang=`, then the saved choice, then the browser language). The subscriber part is an empty container that `ProfileView` fills from one small prepared file per person, after the gate says "subscribed" [Q3]. The voting record tab reads `/api/members-file` only.
- **Consequences:**
  - The free part shows without scripts and is indexable.
  - Subscriber figures are not in public HTML.
  - About 373 more pages, one shareable URL per person, well inside the 90-minute build (NFR6).
  - Search engines see the free part in English only; other languages appear after the browser translates.
  - Security: the subscriber figures come from public CSVs, so the gate is a product gate, as on dashboards. The voting record stays protected on the server.
  - Compliance: the pages show public data about elected officials, already published by the Riksdag. They carry no photo and no constituency.
- **Alternatives Rejected:** A page per person and language, about 5,200 pages ([Q5] option B): it breaks the site rule and multiplies build time. English and Swedish pages only ([Q5] option C): two copies to keep in step, against the same rule. Everything in HTML and hidden ([Q3] option B): subscriber content readable in every public page. A shell page loading everything ([Q3] option C): nothing for search engines, and the free part would depend on scripts.

## ADR-005: One dashboard data builder owns every prepared file, including person figures

- **Context:** Drill-downs, the Attendance member lookup (FR2.6), and profiles all need per-person and per-bar figures from the same exports. Today the summaries builder writes five files with an all-or-nothing rule.
- **Decision:** The summaries builder becomes `DashboardDataBuilder`, with one module per dashboard [Q4]. It writes summaries, drill-down item sets, person figure files and the dates file. `ProfilePageGenerator` reads person figures from it, rather than computing its own.
- **Consequences:**
  - A figure shown on a drill-down and on a profile is computed once, so they agree.
  - One failure rule, and a 1 MB size check for every prepared file (NFR4).
  - The build step grows, so its run time is reported.
  - Security: person ids are handled as opaque strings (FR6.7). No secrets are involved, and the builder reads only committed exports.
- **Alternatives Rejected:** A separate drill-down builder ([Q4] option B): two readers of the same exports could disagree. A builder per view ([Q4] option C): a build-time concern inside browser modules, and no single size check.

## ADR-006: Remove invented values first, then empty the older modules chart by chart

- **Context:** Three older modules show made-up numbers, and one shows today's date as "Last updated". All of these are removed before any dashboard review [requirements Q3; FR2.1]. Kept charts then move per review (FR5.1).
- **Decision:** `LegacyChartModules` gets one clean-up change first, where a failed load shows the framework's failed state. After that, each dashboard's review moves or deletes its charts, and a module is deleted when empty.
- **Consequences:** No dashboard shows an invented value at any point. The older modules shrink visibly, and the coverage exclusion for their files can go as each one is touched (requirements [Q7]). Security: removing the random "ethics" list beside real member names removes a reputational and accuracy risk.
- **Alternatives Rejected:** Rewriting each module whole in its review: invented values would stay live until the last review. Leaving the modules and only restyling them: rejected in requirements [Q6].

## ADR-007: One access list for dashboards and profiles; the gate lists what subscribers get

- **Context:** `DashboardAccessGate` already keeps the one list of slugs and tiers. Profiles add a gated subscriber part, and the locked view now lists what subscribers get [refined mockups Q5].
- **Decision:** The gate reaches subscriber code only through dynamic import, so non-subscribers download none of it. Profile page kinds join the access list with their container ids and "what you get" list. The gate hands over the profile's subscriber container exactly as it does a dashboard's.
- **Consequences:** One place decides access. Non-subscribers load no subscriber code or data, so locked parts never reach assistive technology (accessibility check A21). Security: product gate only (NFR7). Pricing and tiers are unchanged.
- **Alternatives Rejected:** A separate profile gate (two access rules that could disagree). Using the members' server gate for the whole profile (it would hide the free part from everyone not signed in, against FR6.3).

## Sources

- requirements: FR1.1, FR1.4, FR2.1, FR2.4, FR2.6, FR5.1, FR6.1–FR6.7, NFR4, NFR6, NFR7 in `inception/requirements-analysis/requirements.md`; requirements [Q3], [Q5], [Q6], [Q7].
- stories: `inception/user-stories/stories.md`.
- architecture and component-inventory: `codekb/riksdagsmonitor/architecture.md` (Dashboards Layer), `component-inventory.md`.
- team-practices: `team.md` (TDD, strict TypeScript, coverage floor).
- refined mockups [Q3], [Q5]: `inception/refined-mockups/refined-mockups-questions.md`.
- [Q1]–[Q5] `domain-design-questions.md`.
- Site language rule (decided 4 December 2026): one page per URL, interface translated in the browser.

## Assumptions & Open Questions

- Open: requirements FR6.1 and FR6.2 still say per person and language; [Q5] changed this.
- Open: the dates file format and the person file layout are Functional Design choices.
