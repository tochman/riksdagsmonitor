# Scope Document: US-0405 design overhaul

Builds on the approved intent statement, `aidlc/spaces/default/intents/261206-design-overhaul/ideation/intent-capture/intent-statement.md` (intent-statement). The work is the US-0405 design overhaul. [desc] It runs on the `ui-redesign` workflow. [scope]

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [Q1]–[Q7] `scope-definition-questions.md` in this folder.
- Intent statement (intent-statement): problem, audience, success metrics and the page list, approved 2026-12-06.

## Goal

Make every public page match the chosen Direction A design closely enough that visitors trust the site at first sight. (From the intent statement.)

## In Scope

### Pages

- All public pages, as the intent statement lists them: homepage, news list and articles, dashboard hub and dashboards, Learn, Subscribe, account, sign-in, members' area, privacy and open data, plus the shared header and footer. (intent-statement)
- Pages with a Direction A mockup already are matched side by side against it: homepage, news list, a dashboard, Learn, Subscribe and members' area. (intent-statement)
- Pages with no mockup yet get a Direction A mockup drawn first, in the next step (Rough Mockups), and are then matched side by side like the others: articles, the dashboard hub, account, sign-in, privacy and open data. [Q2]

### Changes

- **Must have:** the six US-0405 acceptance criteria (homepage top section, one card system, seamless backgrounds, one content width at 360 px and 1600 px, Source Serif 4 and Public Sans with no old styles showing, side-by-side match with every difference agreed), plus the three header and footer fixes: the restored tagline, the footer language row and the dark-mode Subscribe colour. [Q3]
- **Should have:** any other difference found in the side-by-side comparison. [Q3]
- **Could have:** polish beyond what the mockups show. [Q3]
- Anything that improves the look is in, limited to look, layout, type and visible text. [Q6]
- Changed content is updated in all 14 language variants. [memory:M1]

## Out of Scope

- **Behaviour stays as it works today:** data, dashboard logic, billing and alerts are not changed. You chose this over letting behaviour change where it would improve the look. [Q6]
- A new design direction. Direction A stays the design. (intent-statement)

## First Slice

The first slice that ships is the shared foundations plus the shared header, footer and homepage. [Q1] The foundations are the shared type, one card grid, one content width, a seamless background and the removal of old styles. [Q1] Every visitor sees these first, and every later page builds on them.

## Sequencing

Foundations first. [Q4]

1. Shared foundations: type, card grid, content widths, background, old styles removed.
2. Header and footer, including the three fixes.
3. Homepage. (End of the first slice.)
4. The other pages, one at a time.

Each page then gets the foundation fixes for free, which means less rework. [Q4]

## Deadlines

None. [Q5]

## How Success Is Checked

- **Side-by-side match:** every page against its Direction A mockup (drawn first for the six pages that have none), with each remaining difference listed and agreed by you. (intent-statement) [Q2]
- **US-0405 checks:** grid, width, background, fonts and no old styles. (intent-statement)
- **Lighthouse:** mobile performance and accessibility at 90 or more on every page in scope, with today's scores measured first as the baseline. [Q7]
- **Tagline:** a test checks that the tagline text exists in all 14 languages. AI drafts are acceptable, as for the other 12 interface languages. [Q7]

## Value Stream

```mermaid
flowchart LR
  F[Shared foundations] --> H[Header and footer]
  H --> P[Homepage]
  P --> V1[First slice: visitors see a trustworthy front door]
  M[Mockups for the six unmocked pages] --> O[Other pages, one at a time]
  P --> O
  O --> V2[Every public page matches Direction A]
```

Text version: the shared foundations come first, then the header and footer, then the homepage. That completes the first slice, where visitors see a trustworthy front door. Mockups for the six pages without one are drawn in parallel. The other pages then follow one at a time, until every public page matches Direction A.

## Review Findings Addressed

These are the findings from the intent review, accepted at approval and settled here:

- **The mockup-match check can't be tested on pages without a mockup (R-01):** mockups are drawn for those pages. [Q2]
- **How the tagline is checked (R-05):** by a test for the text in all 14 languages. [Q7]
- **Where Lighthouse is measured (R-03):** on every page in scope, against today's scores. [Q7]
- **What the open scope leaves out (R-04):** behaviour stays unchanged. [Q6]
- **How each US-0405 check is verified (R-02):** left for requirements. (intent-statement)

## Assumptions & Open Questions

None.
