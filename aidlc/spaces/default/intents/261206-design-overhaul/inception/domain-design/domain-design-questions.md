# Domain Design Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- Upstream: `requirements.md` (requirements), `stories.md` (stories), the code notes `architecture.md` (architecture) and `component-inventory.md` (component-inventory), and `mockups.md` (Refined Mockups scope change, review finding R-01).
- Checked in the repo on 2026-12-07:
  - Dashboards load CSV from the public `/cia-data/` folder (`src/browser/cia/data-loader.ts:114`).
  - `supabase/functions/members-file` already serves files from a private Storage bucket to active subscribers only.
  - `styles.css` imports `styles/foundation/` before 14,262 lines of older rules, which then win (developer-scan).

## Q1. [Architect] What should the subscriber gate protect on the 10 subscriber dashboards?

A. The data too: their CSVs move to the private bucket and are served through the existing members' file service. Those CSVs leave the public `/cia-data/` folder and the open data downloads. Free dashboards stay public.
B. The charts only: the gate hides the dashboard in the browser, and the CSVs stay public as open data
C. The charts in this work, and the data in a later piece of work
D. No preference
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Should search engines keep indexing the 10 subscriber dashboards?

A. Yes: the page's name, summary and "what you get" stay in the HTML, and only the dashboard itself is behind the gate
B. No: mark them `noindex`
C. No preference
X. Other (please specify)

[Answer]: A

## Q3. [Architect] How should the older stylesheet stop overriding the Direction A foundation?

A. Put the CSS in ordered cascade layers (older rules lowest, foundation above). Move the few older rules still needed into the foundation, then delete `styles.css`'s old rules in the same work, so CSS per page goes down
B. Only wrap the older rules in a low cascade layer and keep them
C. Delete the older rules one by one as each page is redone, with no layers
D. No preference
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How should the 560 older news pages get the shared header, footer and look?

A. Run them through the existing page normaliser that already puts the shared frame on generated pages, so one place owns the frame
B. Regenerate them from their source data with today's article generator
C. A one-off script that rewrites their HTML
D. No preference
X. Other (please specify)

[Answer]: A

## Q5. [Architect] Follow-up to Q1: the dashboard CSVs are committed to the public GitHub repository (154 files under `cia-data/`, refreshed by the daily CIA data pull request). Moving the 10 subscriber dashboards' files to the private bucket protects them on the website only, unless the repository stops carrying them. What should happen?

A. The daily refresh stops committing those dashboards' CSVs to the repository and uploads them to the private bucket instead. Their current copies are removed from the repository (git history still holds the old ones)
B. Keep them in the repository too: protection applies to the website only, and the repository stays fully open
C. Move all of `cia-data/` out of the repository
D. No preference
X. Other (please specify)

[Answer]: A

## Q6. [Architect] Follow-up to Q1 and Q5 (review findings R-01 to R-03). Every dashboard CSV is copied verbatim by the daily refresh from the public upstream repository `Hack23/cia` (`service.data.impl/sample-data`), and several dashboards already fall back to that public copy in the browser. Of 94 files in use, 62 serve only subscriber dashboards, 6 are shared with free pages, and 26 serve free pages only. Since the data stays public at its source, what should the subscriber gate protect?

A. The dashboards, not the data: subscribers get the interactive dashboards (charts, filters, comparisons). The CSVs stay public open data, credited to CIA. No private bucket, no upload credential, and the daily refresh stays as it is
B. Move our copies anyway: the 62 subscriber-only files go to the private bucket through a dedicated upload function with its own secret. The data stays public upstream, so this only removes our convenient copies
C. No gating: all 14 dashboards stay free, and the hub has no access column
D. No preference
X. Other (please specify)

[Answer]: A
