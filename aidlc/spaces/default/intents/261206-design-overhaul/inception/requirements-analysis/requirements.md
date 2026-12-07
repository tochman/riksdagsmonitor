# Requirements: US-0405 design overhaul

These requirements build on the approved `intent-statement.md` (intent-statement) and `scope-document.md` (scope-document), the Approval & Handoff decisions in `initiative-brief.md`, and the code notes in `aidlc/spaces/default/codekb/riksdagsmonitor/` (`business-overview.md`, `architecture.md`, `code-structure.md`), updated 2026-12-06.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS keep unit-test coverage at or above the configured floor (lines 80%, statements 80%, functions 70%, branches 70%), and never lower the thresholds to make a build pass."
- [memory:M3] `aidlc/spaces/default/memory/team.md#Testing Posture`: "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request."
- [Q1]–[Q6] `requirements-analysis-questions.md` in this folder.
- Approval & Handoff ([AH-Q2], [AH-Q3], [AH-Q4]): `ideation/approval-handoff/approval-handoff-questions.md`.

## Intent Analysis

- **Goal:** visitors trust the site at first sight because every public page looks like the chosen Direction A design. (intent-statement)
- **Type:** enhancement of an existing site; look, layout, type and visible text only. Behaviour stays as it is. (scope-document)
- **Scope:** system-wide. It covers every public page, including the 560 older news pages without the shared frame [Q1], and the politician dashboard, political-intelligence and sitemap pages. [Q2]
- **Complexity:** standard to complex, for three reasons. The old stylesheet is loaded after the Direction A foundation and wins every tie. Nothing in the foundation styles the page body, headings, lists, sections or main width. Every page body carries the class the old rules target. (architecture)
- **Depth:** Standard.

## Functional Requirements

### FR1 Shared foundations

- **FR1** The site shall present every public page with the Direction A foundations, and no old styling shall show. (scope-document)
  - **FR1.1** Headings shall use Source Serif 4 without hyphenation, and body text shall use Public Sans. No other face shall be computed for text on any public page. (intent-statement)
  - **FR1.2** Every page section shall share one content width and the same left and right edges at 360 px and at 1600 px viewport width. (intent-statement)
  - **FR1.3** All cards shall use one grid and one size system. (intent-statement)
  - **FR1.4** Page backgrounds shall show no seams or visible joins between sections at 360 px and 1600 px. (intent-statement)
  - **FR1.5** The old rules shall be gone from every public page: the "01", "02" section numbers before headings, the ▸ list markers, the rounded translucent section panels, the hero gradient and banner image, and the scan-line and hex-pattern backgrounds. (intent-statement) (architecture)
  - **FR1.6** The page ground shall be white in the light theme, with ink #15191f and civic blue #1f45b5, as in the Direction A mockups. (intent-backlog B1)

### FR2 Header and footer

- **FR2** Every public page shall carry the shared Direction A header and footer. (scope-document) [Q1] [Q2]
  - **FR2.1** The header shall show the tagline "Sweden's parliament, explained. Open source." under the site name, in the visitor's interface language. [AH-Q2]
  - **FR2.2** The tagline shall exist in all 14 interface languages. A test shall fail if any language lacks it. [memory:M1] [Q6]
  - **FR2.3** The footer shall list the 14 languages by their own names, each a link marked with its language, below the footer links. (wireframes)
  - **FR2.4** In the dark theme, the Subscribe button shall use the colour shown in the mockups and meet 4.5:1 contrast. (scope-document)
  - **FR2.5** The 560 news pages published from February to early April 2026 that lack the shared header and footer shall get them, and the Direction A look like the newer news pages. [Q1]

### FR3 Pages

- **FR3** Each public page shall match its Direction A mockup side by side. Each remaining difference shall be listed and agreed by the maintainer. (intent-statement) (scope-document)
  - **FR3.1** The homepage top section shall match the mockup. The old banner image and gradient hero shall be gone, and the cards, seat list and hemicycle shall be fixed. (intent-backlog B3)
  - **FR3.2** The news list and every article shall match their mockups. (intent-backlog B5)
  - **FR3.3** The dashboard hub and every dashboard shall match their mockups. (intent-backlog B6)
  - **FR3.4** Learn and Subscribe shall match their mockups. (intent-backlog B7)
  - **FR3.5** Sign-in, your account and the members' area shall match their mockups. (intent-backlog B8)
  - **FR3.6** Privacy and open data shall match their mockups. (intent-backlog B9)
  - **FR3.7** The politician dashboard, the political-intelligence pages and the sitemap pages shall get the same foundations, header and footer. Having no mockup, they shall be judged by the FR1 checks and the maintainer's approval. [Q2]
  - **FR3.8** Points carried from Rough Mockups shall be settled in Refined Mockups before those pages are built: phone views of the wide tables, dark mode, the missing account states, the open data placeholders, and the free/subscriber split checked against the live site. [AH-Q3]

### FR4 Light and dark

- **FR4** The site's theme switch shall decide light or dark. [Q4]
  - **FR4.1** When the visitor has not chosen, the computer's colour-scheme setting shall pick the starting theme. [Q4]
  - **FR4.2** The computer's dark setting shall not change any style while the site's switch is set to light. [Q4]
  - **FR4.3** Neither theme shall show patterned backgrounds. [Q4]

### FR5 Behaviour unchanged

- **FR5** Data, dashboard logic, billing, alerts, sign-in and account actions shall work as they do today. (scope-document)
  - **FR5.1** The page markup hooks that scripts rely on shall survive the restyle. These are `data-rm-frame`, `data-rm-frame-item`, `data-rm-theme-switch`, `data-rm-account-link`, `data-rm-language-slot`, the `data-i18n` attributes, the `data-rm-home` hooks, the `rm-home` markers and the container ids `main.ts` loads into. (architecture)

## Non-Functional Requirements

- **NFR1 Lighthouse:** mobile performance and accessibility shall score 90 or more on every HTML page the build outputs, including every news page. Each page's score shall be recorded before work starts as the baseline. [Q5] (scope-document)
- **NFR2 Accessibility:** every public page shall meet WCAG 2.1 AA. Text contrast shall be at least 4.5:1 in both themes, and keyboard focus shall stay visible. Right-to-left layout shall be correct for Arabic and Hebrew. (team.md Code Style)
- **NFR3 Translations:** every changed interface text shall exist in all 14 languages. AI drafts are acceptable. Before a release, the maintainer adds the approval and native-check records in `i18n/`, and the interface-text check shall pass. [memory:M1] [Q6]
- **NFR4 Automated proof:** automated tests shall check FR1.1–FR1.5, FR2.2 and FR4.2 on each page kind at 360 px and 1600 px. Each test shall be written first and fail before the change. [Q3] [memory:M3]
- **NFR5 Existing quality gates:** the existing unit, Cypress, type, lint, HTMLHint and link checks shall stay green. Unit coverage shall stay at or above 80/80/70/70. Tests that pin today's header and footer markup shall be updated on purpose, not deleted. [memory:M2] (code-structure)
- **NFR6 Performance budget:** the overhaul shall add no new font families and no third-party CSS or CDN, and it shall not increase CSS bytes per page against the baseline. (architecture)

## Acceptance Criteria (examples)

```
Given any public page at 360 px or 1600 px wide
When its headings and body text are inspected
Then headings compute to Source Serif 4 and body text to Public Sans
And no "01"-style section number, ▸ marker or patterned background is rendered

Given the computer is set to dark mode and the site's switch is set to light
When any public page loads
Then the page renders exactly as in light mode

Given the interface language is any of the 14
When the header renders
Then the tagline shows in that language
And a test fails if the translation key is missing for any language

Given a news page published in March 2026
When it loads
Then it shows the shared header and footer with the Direction A look
```

## Constraints

- Direction A is the design; no new direction. (scope-document)
- Look, layout, type and visible text only; no behaviour change. (scope-document)
- The whole overhaul goes to `main` as one pull request at the end, reviewed and merged by the maintainer. [AH-Q4]
- TDD: a failing test first. Squash merge, DCO sign-off and human review. The change is classified Normal under Hack23 change management. (team.md)
- No new Markdown files. No TypeScript `any`. (project.md)

## Assumptions

- Lighthouse on every page (NFR1) runs as a batch over the built site, outside the normal per-push job, because CI time grows with over a thousand news pages. The before and after runs are recorded and compared. [Q5]
- Pages translated in the browser are measured in English for NFR1. The news articles exist in their published languages (English and Swedish).
- Bringing the 560 older news pages into the shared frame is done by the existing frame normaliser or the article renderer, not by hand. (architecture)

## Out of Scope

- Changes to data, dashboard logic, billing, alerts or the account backend. (scope-document)
- A new design direction. (scope-document)
- Content changes beyond visible labels, headings and the tagline. (scope-document)

## Open Questions

None. The open mockup points are assigned to Refined Mockups (FR3.8).

## Assumptions & Open Questions

None.
