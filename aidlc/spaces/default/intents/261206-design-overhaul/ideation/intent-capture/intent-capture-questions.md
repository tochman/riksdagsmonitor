# Intent Capture Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content. [Q11; `CONTRIBUTING.md`, `.github/copilot-instructions.md`] (affirmed 2026-12-04)"

Background for these questions (not a source): US-0405 in `docs/features/epic-04-site-interface.md` and the Direction A canvas pages (`A-*.dc.html`) chosen during the persona redesign.

## Q1. What problem is this overhaul solving?

A. The site doesn't look professional or trustworthy at first sight, because the built pages differ from the Direction A mockups: the hero, cards, background, type and leftover old styles (as listed in US-0405)
B. Only the homepage looks wrong; the other pages are fine
C. The design direction itself needs to change, not just the build
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. Who is it for?

A. All visitors (citizens, journalists, teachers), who should trust the site at first sight, plus you as the maintainer who judges the match with the mockups
B. Mainly paying subscribers
C. Mainly first-time visitors arriving on the homepage
D. Not identified
X. Other (please specify)

[Answer]: A

## Q3. What does success look like?

A. Every redesigned page matches its Direction A mockup side by side, with any remaining difference listed and agreed by you. The US-0405 checks pass: one card grid, one content width at 360 and 1600 px, no background seams, Source Serif 4 and Public Sans with no old styles showing. Lighthouse mobile and accessibility stay at 90 or more.
B. As A, but without keeping the Lighthouse 90 floor
C. You simply approve how it looks; no measured checks
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. Which pages are in this first version?

A. All public pages: homepage, news list and articles, dashboard hub and dashboards, Learn, Subscribe, account, sign-in, members' area, privacy and open data, plus the shared header and footer
B. Only the pages that have a Direction A mockup (homepage, news list, a dashboard), with the rest following the same rules later
C. Homepage only
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. What should this first version leave out?

A. No new features or content: only look, layout and type. No change to data, dashboard logic, billing or alerts. No new design direction.
B. As A, but also leave out the members' area and account pages
C. None: anything that improves the look is in
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q6. Who decides and who is consulted?

A. You (the maintainer) decide and approve everything; nobody else needs to be consulted or kept informed
B. You decide, with native speakers consulted on translated text
C. Others also need to sign off (please name them)
D. Not identified
X. Other (please specify)

[Answer]: A

## Q7. The US-0405 notes also list three header and footer differences from the mockups: the removed header tagline, the removed footer language row, and the dark-mode Subscribe colour. Should they come back?

A. Yes: bring all three back to match the mockups, with the tagline in all 14 languages
B. Only the dark-mode Subscribe colour; keep the tagline and footer language row removed
C. Decide each one in the side-by-side comparison
D. Not yet defined
X. Other (please specify)

[Answer]: A
