# User Stories Assessment: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- Upstream: `requirements.md` (requirements), `business-overview.md` and `component-inventory.md` (code notes).

## Decision

Execute.

## Rationale

The work is entirely user-facing: every public page changes how it looks (requirements FR1–FR3). Two kinds of people care about the result in different ways. Visitors judge the site at first sight. The maintainer judges every page against the mockups and approves every difference (requirements FR3, NFR4). Stories make both views testable page area by page area.

## Factors Considered

- **Project type:** enhancement to a live, mature site; brownfield. (business-overview)
- **User-facing scope:** all public pages, including 560 older news pages and the politician dashboard, political-intelligence and sitemap pages. (requirements FR2.5, FR3.7)
- **Complexity signals:** the old stylesheet overrides the new foundation. 14 interface languages are involved, plus a theme switch. Behaviour must stay unchanged. (component-inventory)

## Where Stories Add the Most Value

- Turning "matches the mockup" into page-by-page acceptance criteria.
- Making the maintainer's checks (side-by-side review, automated proof, Lighthouse, translation records) explicit work, not an afterthought.

## Assumptions & Open Questions

None.
