# Initiative Brief: US-0405 design overhaul

A one-page summary of what Ideation agreed, for the go/no-go decision. It draws on `intent-statement.md` and `stakeholder-map.md` (intent-capture), `scope-document.md` and `intent-backlog.md` (scope-definition), and `wireframes.md` (rough-mockups).

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [Q1]–[Q4] `approval-handoff-questions.md` in this folder.

## Intent and Problem

At first sight the site doesn't look professional or trustworthy. The built pages differ from the chosen Direction A mockups in the hero, the cards, the background and the type, and old styles still show through. (intent-statement) The people this matters to are the visitors (citizens, journalists and teachers) and the maintainer, who approves everything and is the only stakeholder. (stakeholder-map)

## Market Validation

No market research was done; this workflow skips it. The work is about making the site look like the design that was already chosen, not about a new market.

## Feasibility and Risk Highlights

No separate feasibility study was done; this workflow skips it. These risks stay open and are carried forward:

| Risk | How it is handled | Source |
|---|---|---|
| Lighthouse mobile scores could drop below 90 | Today's scores are measured on every page first (B12), then checked after each page | (scope-document) |
| A look-only change could still break data, dashboards, billing or alerts | Behaviour is out of scope, and the existing tests must stay green | (scope-document) |
| Wide tables may not work at 360 px; dark mode isn't drawn; some account states aren't drawn; the open data table has placeholders; the free/subscriber split isn't checked | Drawn or settled in Refined Mockups, with the split checked against the live site | [Q3] |
| One pull request at the end makes a large review and means nothing ships until everything is done | Build order stays foundations-first, so the work is still done in small steps | [Q4] |

## Scope Boundary

- **In:** every public page and the shared header and footer, matched side by side against Direction A. Anything that improves the look, limited to look, layout, type and visible text. All 14 language variants. (scope-document) [memory:M1]
- **Must have:** the six US-0405 criteria, plus the header tagline, the footer language row and the dark-mode Subscribe colour. (scope-document)
- **Out:** changes to data, dashboard logic, billing or alerts, and any new design direction. (scope-document)
- **Tagline:** the new wording drawn in the mockups, "Sweden's parliament, explained. Open source.", in all 14 languages. This replaces "restored" in the scope. [Q2]
- **Order:** Lighthouse baseline, then the shared foundations, then the header and footer, then the homepage, then the other pages one at a time. (intent-backlog)

## Concept Visuals

Direction A, "The Chamber", is on the design canvas https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC. It has the homepage, news list, a dashboard, Learn, Subscribe and the members' area from before, plus the six pages drawn for this work: article, dashboard hub, sign in, your account, privacy and open data, and phone views of the article and sign in. (wireframes)

## Team Plan

AI agents build; the maintainer reviews and approves. The whole overhaul goes to `main` as **one pull request at the end**, which the maintainer reviews and merges. [Q4] Production deploys and releases stay with the maintainer. Team formation is skipped in this workflow.

## Go/No-Go Recommendation

**Go.** The intent, scope and mockups are agreed and every open point has a named place to be settled. The maintainer said go. [Q1] Next is Inception: a scan of the current code, then requirements, stories, refined mockups, design and units.

## Assumptions & Open Questions

None.
