# Requirements Analysis Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- Upstream: `intent-statement.md`, `scope-document.md`, `initiative-brief.md` (tagline uses the mockup wording; one pull request at the end), and the code notes in `aidlc/spaces/default/codekb/riksdagsmonitor/` (updated 2026-12-06).

Background for these questions (not a source): the code scan found that `styles.css` loads the Direction A foundation first and about 14,200 lines of old rules after it, so the old rules win; nothing in the foundation styles the page body, headings, lists, sections or main width. 560 news pages from February to early April 2026 have no shared header and footer. `politician-dashboard.html`, the political-intelligence pages and the sitemap pages are public too. New header and footer texts need approval and native-check records in `i18n/` before a release.

## Q1. [Product] What happens to the 560 older news pages that have no shared header and footer?

A. Bring them into the overhaul: give them the shared header and footer and the Direction A look, like the newer news pages
B. Leave their markup alone, but make sure they still read cleanly once the old rules go (no broken layout), without matching Direction A
C. Leave them exactly as they are, and keep only the old rules they need
D. Remove or redirect them
X. Other (please specify)

[Answer]: A

## Q2. [Product] Are the politician dashboard, the political-intelligence pages and the sitemap pages part of "every public page"?

A. Yes, all of them; they get the same foundations, header and footer, judged by the US-0405 checks (they have no mockup)
B. Only the politician dashboard (it is a dashboard); the others just get the foundations
C. No, leave them out of this version
D. Not sure; decide in Refined Mockups
X. Other (please specify)

[Answer]: A

## Q3. [Product] How are the US-0405 checks proved (review finding R-02)?

A. Automated: tests check fonts, one content width at 360 px and 1600 px, one card grid, no seams and no old rules (section numbers, ▸ bullets, panels, patterned backgrounds) on every page kind; plus your side-by-side approval against the mockups
B. Only your side-by-side approval, no new automated checks
C. Automated screenshot comparison against the mockups, with a set tolerance
D. Decide per check later
X. Other (please specify)

[Answer]: A

## Q4. [Product] Which setting decides light or dark?

Today the old rules add scan-line and hex-pattern backgrounds whenever the computer is set to dark mode, even when the site's theme switch says light.

A. The site's theme switch decides; the computer's setting only picks the starting theme when the visitor has not chosen; no patterned backgrounds in either theme
B. The computer's setting always wins; remove the theme switch
C. Light only; remove dark mode
D. Keep it as it is
X. Other (please specify)

[Answer]: A

## Q5. [Product] Where is the Lighthouse 90 floor measured, given there are over a thousand news pages?

The scope says "every page in scope".

A. Every distinct page and template: each static page in English, plus one news article and one news list per template, on mobile, measured before and after
B. Literally every page, including all news pages
C. One page of each kind only
D. Decide later
X. Other (please specify)

[Answer]: B

## Q6. [Product] The new tagline needs translations in 12 more languages, and a release needs your approval records for new texts. How should that go?

A. AI drafts all 14; the tests check they exist; you add the approval and native-check records before the release, as for other interface text
B. AI drafts all 14 and no approval records are needed for this text
C. Ship English and Swedish first; the other 12 later
D. Wait for native speakers before it ships
X. Other (please specify)

[Answer]: A
