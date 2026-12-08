# Scope Definition Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content. [Q11; `CONTRIBUTING.md`, `.github/copilot-instructions.md`] (affirmed 2026-12-04)"
- Upstream: `aidlc/spaces/default/intents/261206-design-overhaul/ideation/intent-capture/intent-statement.md` (approved 2026-12-06, with review findings R-01 to R-05 accepted as risk).

Background for these questions (not a source): the Direction A canvas pages in `aidlc/spaces/default/intents/261204-persona-ui-redesign/ideation/rough-mockups/canvas/` cover the homepage (`Main.dc.html`, `A-Home-Arabic.dc.html`), news list (`A-News.dc.html`, `A-News-German.dc.html`), a dashboard (`A-Dashboard.dc.html`), Learn, Subscribe and the members' area. There are none for articles, the dashboard hub, account, sign-in, privacy or open data.

## Q1. [Product] Which pages have to be done before anything else ships?

The scope covers all public pages. This decides the smallest first slice that would already make the site look trustworthy.

A. The shared foundations (type, one card grid, one content width, seamless background, old styles removed) plus the shared header and footer and the homepage, since every visitor sees those first
B. Every page that has a Direction A mockup (homepage, news list, a dashboard, Learn, Subscribe, members' area), with the rest following
C. Nothing ships until every public page is done, all in one go
D. Homepage only first
X. Other (please specify)

[Answer]: A

## Q2. [Design] Articles, the dashboard hub, account, sign-in, privacy and open data have no Direction A mockup. What should they be judged against?

The approval review flagged that "matches its mockup" can't be tested on these pages (R-01).

A. Draw Direction A mockups for them in the next step (Rough Mockups), then match them side by side like the others
B. No new mockups: judge them by the US-0405 checks (grid, width, background, fonts, no old styles) and your approval
C. Draw mockups only for the most visited of them (articles and the dashboard hub); judge the rest by the checks and your approval
D. Leave them out of this version after all
X. Other (please specify)

[Answer]: A

## Q3. [Product] Which changes are must-haves, and which are nice-to-haves?

You said anything that improves the look is in. This sorts that work by importance, so the most important part lands first if time runs short.

A. Must: the six US-0405 acceptance criteria plus the three header and footer fixes (tagline, footer language row, dark-mode Subscribe colour). Should: other differences found in the side-by-side check. Could: extra polish beyond the mockups
B. Everything is a must-have, with no ordering
C. Must: the homepage top section and the cards only; everything else is should or could
D. Let me decide each one in the side-by-side comparison
X. Other (please specify)

[Answer]: A

## Q4. [Product] In what order should the work go?

A. Foundations first: shared type, grid, widths, background and removal of old styles, then the header and footer, then page by page. Each page gets the fix for free, with less rework
B. Most visible first: the homepage completely, then news, then dashboards, then the rest
C. Riskiest first: the dashboards (largest pages, Lighthouse risk), then the rest
D. No preference
X. Other (please specify)

[Answer]: A

## Q5. [Product] Is there a deadline for any of it?

A. No deadline
B. The homepage and shared foundations by a set date (please give it under Other)
C. Everything before the next release
D. Not decided yet
X. Other (please specify)

[Answer]: A

## Q6. [Product] With "anything that improves the look" in scope, do data, dashboard logic, billing and alerts stay as they work today?

The approval review asked that this be recorded (R-04).

A. Yes: they keep working exactly as today, and only look, layout, type and visible text change
B. Behaviour may change too, where that improves the look (for example a dashboard showing fewer charts)
C. Look only, but small content changes (labels, headings) are fine
D. Not sure yet
X. Other (please specify)

[Answer]: A

## Q7. [Product] How do we check the restored header tagline in 14 languages, and is the 90 Lighthouse floor measured on every page?

The approval review asked for a pass/fail check on the tagline (R-05) and a clear Lighthouse baseline (R-03).

A. A test checks that the tagline text exists in all 14 languages (AI drafts are fine, as for the other 12 languages). Lighthouse 90 or more for mobile performance and accessibility on one representative page of each kind (home, news list, article, dashboard hub, a dashboard, Learn, Subscribe, sign-in), with today's scores measured first
B. As A, but Lighthouse on every page in scope
C. As A, but the tagline waits for native speakers before it ships
D. Decide this in requirements later
X. Other (please specify)

[Answer]: B
