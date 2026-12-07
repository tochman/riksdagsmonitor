# Story to Unit Map: US-0405 design overhaul

Each story in `stories.md` (stories) mapped to the units in `unit-of-work.md` that implement it. The units come from the components in `components.md` (components) and trace to `requirements.md` (requirements) and `decisions.md` (decisions).

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.

## Map

| Story | Unit IDs | Directories |
|---|---|---|
| US1.1 | U1 | u1-foundation |
| US1.2 | U1 | u1-foundation |
| US1.3 | U1 | u1-foundation |
| US1.4 | U2 | u2-site-frame |
| US1.5 | U2 | u2-site-frame |
| US1.6 | U3 | u3-homepage |
| US1.7 | U4; U2 | u4-news; u2-site-frame |
| US1.8 | U5; U6 | u5-dashboards; u6-subscriber-gate |
| US1.9 | U7 | u7-member-pages |
| US1.10 | U8 | u8-static-pages |
| US1.11 | U1 | u1-foundation |
| US1.12 | U9 | u9-conformance |
| US2.1 | U9 | u9-conformance |
| US2.2 | U9 | u9-conformance |
| US2.3 | U9 | u9-conformance |
| US2.4 | U2 | u2-site-frame |

## Cross-cutting rows

- **US1.7**: U2 puts the frame on the 560 older news pages, and U4 builds the news list and articles.
- **US1.8**: U5 redesigns the dashboard pages and the hub, and U6 gates the 10 subscriber dashboards.

## Order within each unit

Every unit follows the team's TDD order: write a failing test, implement until it passes, then refactor.

- **U1:** baseline CSS bytes → layers → tokens for both themes → theme script → delete the older rules, page kind by page kind.
- **U2:** frame texts in 14 languages → header and tagline → footer language row → older news layout in the normaliser.
- **U5:** tests for the build script → dashboard page markup → hub table.
- **U6:** access list and parity test → `accessFromStatus` and the cache → gate states and notices.
- **U9:** Lighthouse baseline → conformance specs → final Lighthouse run → side-by-side checklist.
- **U3, U4, U7, U8:** one page at a time, each to its board.

## Coverage

All 16 stories are assigned, and every unit has at least one row.

## Assumptions & Open Questions

None.
