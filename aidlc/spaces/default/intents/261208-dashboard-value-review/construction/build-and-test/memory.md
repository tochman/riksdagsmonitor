<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-11T09:05:00Z — in-stage fix of two Cypress specs outdated by earlier units (test scaffolding, not product code): `dashboards.cy.js` still looked for the four Parties canvases removed in U8, and `dashboards-no-scroll.cy.js` expected `window.d3`, which framework pages (`loadFrameworkView`) never load. Both now check the framework sections and `window.Chart`; no product code changed.
- 2026-12-11T09:20:00Z — at the maintainer's request ("fix the gap"), narrowed the coverage exclusion `src/browser/dashboards/**` in `vitest.config.js` to the two untouched loaders (`coalition-loader.ts`, `stats-loader.ts`), so `gate.ts` and `access-policy.ts`, changed by this work, count toward coverage (NFR5). The first full coverage run was stopped before it finished and restarted with this setting, so the work still has one full run. Thresholds unchanged.
- 2026-12-11T09:40:00Z — full Vitest run: 1 failure (Politician keywords). Root cause outside U12's files: `scripts/static-pages-seo-head.ts` rewrites the keywords on every build. Fixed the source (7 tokens kept) and re-ran the two affected test files only, not the full suite again.
- 2026-12-11T10:20:00Z — cross-unit traceability first failed on AC2.1.3: U3's record pointed at the file U17 deleted. Repointed it to `tests/public-pages/risk-page.test.ts`; the check passes.
- 2026-12-11T10:30:00Z — at the maintainer's prompt ("there seems to be a mismatch"), found `runtime-graph.json` showing Code Generation not completed, though the audit log has GATE_APPROVED and STAGE_COMPLETED: the stage closed inside a background `next`, which skipped the automatic rebuild. Rebuilt with `aidlc engine runtime compile`, and re-ran the traceability check on U6's and U3's records (both pass).
- 2026-12-11T10:45:00Z — full Cypress run: 3 failures, all in `dashboards.cy.js` checks I had rewritten (the Parties main view draws bars as buttons, not a canvas; `.sr-only` was already failing). Rewrote them like `parties.cy.js` and re-ran that spec only: 25/25.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
