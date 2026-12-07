# Intent Backlog: US-0405 design overhaul

The scope comes from the approved intent statement (`aidlc/spaces/default/intents/261206-design-overhaul/ideation/intent-capture/intent-statement.md`, intent-statement) and `scope-document.md`. Items are ranked by MoSCoW [Q3] and placed in the agreed order: foundations first, then the header and footer, then the homepage, then the other pages. [Q4] There are no deadlines. [Q5]

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [Q1]–[Q7] `scope-definition-questions.md` in this folder.

## Backlog

| # | Item | Priority | Order | Depends on | Source |
|---|---|---|---|---|---|
| B1 | Shared foundations: Source Serif 4 headings with no hyphenation, Public Sans body text, one card grid and size system, one content width and edges at 360 px and 1600 px, a seamless repeating background, and old `styles.css` rules removed (list bullets, hero gradient, section numbers) | Must | 1 | None | [Q1] [Q3] [Q4] |
| B2 | Header and footer: back to the mockups, with the restored tagline (in all 14 languages, with a test that it exists in each), the restored footer language row and the dark-mode Subscribe colour | Must | 2 | B1 | [Q3] [Q7] [memory:M1] |
| B3 | Homepage: the top section matches the Direction A mockup, and the old banner image and gradient hero are gone. The cards, seat list and hemicycle are fixed. **End of the first slice.** | Must | 3 | B1, B2 | [Q1] [Q3] |
| B4 | Direction A mockups for the six pages that have none: articles, dashboard hub, account, sign-in, privacy and open data (drawn in the Rough Mockups step) | Must | In parallel with B1–B3 | None | [Q2] |
| B5 | News list and articles match their mockups | Must | 4 | B1, B2, B4 (articles) | [Q2] [Q3] |
| B6 | Dashboard hub and dashboards match their mockups | Must | 5 | B1, B2, B4 (hub) | [Q2] [Q3] |
| B7 | Learn and Subscribe match their mockups | Must | 6 | B1, B2 | [Q3] |
| B8 | Account, sign-in and members' area match their mockups | Must | 7 | B1, B2, B4 (account, sign-in) | [Q2] [Q3] |
| B9 | Privacy and open data match their mockups | Must | 8 | B1, B2, B4 | [Q2] [Q3] |
| B10 | Other differences found in the side-by-side comparison, each listed and agreed by you | Should | After each page | The page it belongs to | [Q3] |
| B11 | Polish beyond what the mockups show | Could | Last | B1–B9 | [Q3] |
| B12 | Lighthouse baseline: today's mobile performance and accessibility scores measured on every page in scope before work starts, then held at 90 or more | Must | 0 (before B1), then checked after each page | None | [Q7] |

Every page item includes its 14 language variants. [memory:M1] Data, dashboard logic, billing and alerts keep working as they do today. [Q6]

## Won't Have (This Time)

- Changes to data, dashboard logic, billing or alerts. [Q6]
- A new design direction. (intent-statement)

## MVP Line

B12, B1, B2 and B3 make up the first slice: the shared foundations, header, footer and homepage, which every visitor sees first. [Q1] B4 is design work done in the Rough Mockups step before any building starts, so it adds nothing to what ships in the first slice. [Q2]

## Assumptions & Open Questions

None.
