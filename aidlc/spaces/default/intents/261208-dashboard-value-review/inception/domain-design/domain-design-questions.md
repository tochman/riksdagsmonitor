# Domain Design Plan and Questions: subscriber value review of each dashboard (US-0106)

## Design plan

- **What is built:** the parts of the code this work writes or changes. Existing parts are extended where they already own the concern (the dashboard framework, the dashboard gate, the summaries builder). New parts are added only where nothing owns the concern today (profile pages, drill-down data).
- **Sources:** `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR7), `inception/user-stories/stories.md`, the refined boards, and the code scan (`codekb/riksdagsmonitor/architecture.md` Dashboards Layer, `component-inventory.md`).
- **Settled by earlier decisions, not asked again:** drill-down and profile data are prepared at build time (NFR4); profiles are one page per person and language (requirements [Q5]); kept "More charts" move into the shared framework (requirements [Q6]); the member voting record stays behind the server-checked members' file (FR6.4).

## Q1. [Architect] How a dashboard shows more than one chart

Today each page has one framework section (the main chart) and the older module draws the "More charts" on its own. When the kept "More charts" move into the framework, how should a page hold them?

A. Each kept chart becomes its own view with the same view contract, mounted in its own section under "More charts". The framework stays one view per section. (Recommended: no new concept, each chart tests on its own, and a dropped chart is one file to delete.)
B. One view per dashboard returns several charts, and the framework draws them all in one section
C. Decide per dashboard in its review
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Where "Data as of" dates come from

The board date is the newest record in each chart's data. The large exports (ballots 14 MB, decisions 11 MB) never reach the browser, so the browser cannot always find that date itself.

A. The build step that prepares the dashboard data also writes the newest record date of each file it writes, in one small dates file the framework reads. (Recommended: one rule for every chart, and it works for prepared files.)
B. Each view works out the date from the rows it loads in the browser, and the build writes dates only for prepared files
C. Each prepared file carries its own date in a column
X. Other (please specify)

[Answer]: A

## Q3. [Architect] How a profile page gets its data

Each profile is a page per person and language. The free part (basics and one free figure) and the subscriber part (summary, key figures, comparison, roles) both come from public exports. The voting record comes from the server-checked members' file.

A. The free basics and free figure are written into the page's HTML at build time, so they show without scripts and search engines see them. The subscriber figures come from one small prepared file per person, loaded after the dashboard gate says "subscribed". (Recommended)
B. Everything except the voting record is written into the HTML, and the browser hides the subscriber part from non-subscribers
C. The page holds only a shell; the browser loads all data from prepared files
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Who owns the drill-down data

Each subscriber dashboard's drill-down lists members, votes, reports or ministers behind a bar. That data is prepared at build time.

A. The existing summaries builder grows into one dashboard data builder: one place that reads the CIA exports and writes every prepared file (summaries, drill-down items, dates), one module per dashboard. (Recommended: one build step, one failure rule, one place to check sizes.)
B. A separate drill-down builder next to the summaries builder
C. Each dashboard's view module carries its own build-time builder, run by a shared script
X. Other (please specify)

[Answer]: A

## Q5. [Architect] Profile pages and languages (follow-up from the architecture review)

The requirements say one profile page per person and language (about 5,200 pages). The site rule set on 4 December 2026 is one page per URL, with the interface translated in the browser by i18next in 14 languages, and no per-language page copies.

A. One page per person (about 373), following the site rule: the free basics are written in English at build time for search engines, and the browser translates the labels into the chosen language
B. Page per person and language, as the requirement is written (an exception to the site rule)
C. English and Swedish pages per person (about 750), with the other 12 languages translated in the browser
X. Other (please specify)

[Answer]: A
