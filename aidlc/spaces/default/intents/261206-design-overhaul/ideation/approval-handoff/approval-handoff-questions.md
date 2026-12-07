# Approval & Handoff Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- Upstream: `intent-statement.md` and `stakeholder-map.md` (intent-capture), `scope-document.md` and `intent-backlog.md` (scope-definition), `wireframes.md` (rough-mockups), each approved 2026-12-06.

Background for these questions (not a source): this workflow skips market research, feasibility and team formation, and runs Refined Mockups during Inception. The Rough Mockups review left five findings accepted as risk at approval: the tagline wording (R-01), phone views of the wide tables (R-02), placeholders and the free/subscriber split (R-03), no dark-mode drawing (R-04) and missing account states (R-05).

## Q1. [Delivery] Is this ready to go on to Inception (code scan, requirements, stories, refined mockups, design, units)?

A. Go: the intent, scope and mockups are agreed; carry on to Inception
B. Go, but first change something in the scope (please say what under Other)
C. Hold: not ready to go on yet
D. Stop the work
X. Other (please specify)

[Answer]: A

## Q2. [Product] Which header tagline should the requirements use?

The scope says the tagline is "restored", but the new mockups draw new wording (review finding R-01).

A. Restore the old text: "Swedish parliamentary intelligence · Open source · Apache-2.0"
B. Use the new wording: "Sweden's parliament, explained. Open source."
C. Settle it in Refined Mockups, with both side by side
D. No tagline
X. Other (please specify)

[Answer]: X. Other (please specify): "use mockups!" (read as B, the new wording drawn in the mockups)

## Q3. [Design] What happens to the other open mockup findings (phone views of the wide tables, dark mode, account states, placeholders and the free/subscriber split)?

A. Carry them into Refined Mockups as named points to draw or settle there, with the free/subscriber split checked against the live site
B. Settle them in requirements, without more drawing
C. Accept them as they are; no more work on them
D. Decide each one later
X. Other (please specify)

[Answer]: A

## Q4. [Delivery] Who does the build, and how is it reviewed?

A. AI agents build, one pull request per backlog item (B1, B2, …), and you review and merge each one, as today
B. AI agents build the whole first slice (B12, B1–B3) as one pull request, then one per page
C. All of it as one pull request at the end
D. No preference
X. Other (please specify)

[Answer]: C
