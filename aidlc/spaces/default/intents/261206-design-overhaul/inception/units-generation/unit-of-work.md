# Units of Work: US-0405 design overhaul

Nine units, split by build area [Q1], from the components in `components.md` (components) and the decisions in `decisions.md` (decisions). Every unit traces to stories in `stories.md` (stories) and requirements in `requirements.md` (requirements). All nine land in one pull request at the end, which the maintainer reviews, merges and deploys as one release [Q4].

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q1]–[Q4] `units-generation-questions.md` in this folder, and the approved unit plan.
- [memory:M1] `aidlc/spaces/default/memory/team.md#Testing Posture`: TDD; each change starts with a failing Vitest test or Cypress spec.

## Units

| Unit ID | Directory | Kind | Size | Components | Stories |
|---|---|---|---|---|---|
| U1 | u1-foundation | ui | L | DesignFoundation, ThemeController | US1.1, US1.2, US1.3, US1.11 |
| U2 | u2-site-frame | ui | L | SiteFrame, InterfaceTexts, FrameNormaliser | US1.4, US1.5, US2.4 |
| U3 | u3-homepage | ui | M | PageRenderers (homepage) | US1.6 |
| U4 | u4-news | ui | M | PageRenderers (news list, article generator) | US1.7 |
| U5 | u5-dashboards | ui | L | PageRenderers (dashboard pages, hub) | US1.8 |
| U6 | u6-subscriber-gate | ui | M | DashboardAccessPolicy, DashboardGate, MembersAccess | US1.8 |
| U7 | u7-member-pages | ui | M | PageRenderers (Learn, Subscribe, sign-in, account, members' area) | US1.9 |
| U8 | u8-static-pages | ui | M | PageRenderers (privacy, open data, politician dashboard page, political-intelligence, sitemap) | US1.10 |
| U9 | u9-conformance | packaging | M | DesignConformanceSuite | US1.12, US2.1, US2.2, US2.3 |

## U1 · u1-foundation

- **Owns:** the Direction A stylesheet in both themes, cascade layers (ADR-001), deleting the older rules, the card grid, ruled and stacked tables, the light and dark tokens, and the first-party theme script (ADR-004).
- **Delivers:** CSS per page at or below the recorded baseline, no patterned backgrounds, the theme decided only by the site's choice.
- **Deployment:** shared; every page loads it.
- **Notes:** record the CSS-bytes baseline first. Each older rule deleted needs a test that pins the page kind it affected. Contrast values come from `design-system-mapping.md`.

## U2 · u2-site-frame

- **Owns:** the shared header and footer in `scripts/render-lib/chrome`, the tagline and footer language row in 14 languages, the interface-text check, and the page normaliser, including the older news page layout (ADR-003). It also adds the theme script tag to every page.
- **Delivers:** one frame on every page, the 560 older news pages included, with article bodies byte-identical apart from the frame.
- **Deployment:** shared; built into every page at build time.
- **Notes:** AI-drafted translations are fine. The maintainer adds approval records before release (US2.4).

## U3 · u3-homepage

- **Owns:** the homepage markup in the Direction A layout.
- **Delivers:** the homepage matching its board at 360 and 1600 px.
- **Deployment:** embedded in the static build.
- **Notes:** keep every `data-rm-*`, `data-i18n` and container id that the browser code uses.

## U4 · u4-news

- **Owns:** the news list and the article generator (`scripts/render-lib/article*`) in the Direction A reading column.
- **Delivers:** news list and articles matching their boards, with the party-vote bars as stacked rows on phone.
- **Deployment:** embedded in the static build.
- **Notes:** the older pages' frame comes from U2. This unit styles their body through the foundation only.

## U5 · u5-dashboards

- **Owns:** the dashboard pages (`scripts/build-dashboard-pages.py`) and the hub as a ruled table with an access column.
- **Delivers:** every dashboard page and the hub matching their boards. The hub reads tiers from U6's access list, and the 10 subscriber pages get the gate's script tag and mount point from U6.
- **Deployment:** embedded in the static build.
- **Notes:** dashboard behaviour and data stay unchanged. The Python build script has no tests today, so this unit adds them.

## U6 · u6-subscriber-gate

- **Owns:** the `DashboardAccessPolicy` list, the `DashboardGate` states and notices, and `accessFromStatus` with its 5-minute cache in front of the existing `GET /api/subscription-status` (ADR-002).
- **Delivers:** the 10 subscriber dashboards mounting only for active subscribers, with the right notice in every other state. Free dashboards never run the gate. The access list and `csv-contracts.ts` stay in step through a parity test.
- **Deployment:** embedded browser code; no server change.
- **Notes:** a product gate, not data protection. Subscriber texts never claim exclusive data. U6 is tested against a fixture page; U5 wires it into the real pages.

## U7 · u7-member-pages

- **Owns:** Learn, Subscribe (with the dark-mode button fix), sign-in (form, "check your email", error), account (with delete confirmation) and the four members' states.
- **Delivers:** each page matching its board.
- **Deployment:** embedded in the static build.
- **Notes:** billing, alerts and account behaviour stay unchanged.

## U8 · u8-static-pages

- **Owns:** privacy and open data in the long-text layout. Open data gets a ruled downloads table with build dates, a licence link and the CIA source credit. It also owns the politician dashboard page, the political-intelligence pages and the sitemap pages.
- **Delivers:** each page matching its board, or passing the US-0405 checks where there is no board.
- **Deployment:** embedded in the static build.

## U9 · u9-conformance

- **Owns:** the cross-page conformance suite (fonts, edges, card grid, no old decorations, theme rule, language row, gate states at 360 and 1600 px), the Lighthouse batch over every HTML page the build outputs with its baseline, and the side-by-side checklist for the maintainer.
- **Delivers:** proof that the design holds on every page kind and that every page scores 90 or more, with any page below 90 listed.
- **Deployment:** runs in CI and locally; ships nothing to visitors.
- **Notes:** existing tests that pin today's frame are updated on purpose, not deleted.

## Assumptions & Open Questions

None.
