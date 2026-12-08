<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T09:40:00Z — loop-back 2 attempt: Steps 1–18 ticked as already built and committed, no code changed for them; only Steps 19–21 built.
- 2026-12-08T09:45:00Z — "average character width" read as the Capsize xWidthAvg (English-letter-frequency weighted advance of a–z and space), the same measure the brief's Georgia/Arial constants (904/2048) are; OS/2 xAvgCharWidth of a subset variable font is not comparable.
- 2026-12-08T09:45:00Z — no font-metric reader in node_modules (no fontkit, no @capsizecss); wrote a scratch WOFF2/TTF table reader under the gitignored builds/font-metrics/ using node:zlib Brotli. Nothing installed.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T09:50:00Z — three fallback faces, not two: the serif fallback is split into 'Source Serif 4 Fallback' (local Georgia, Georgia overrides) and 'Source Serif 4 Fallback Times' (Times New Roman / Liberation Serif / Tinos, Times overrides). One face cannot carry correct overrides for both Georgia and Times (Times is about 9% narrower), and the test machine and Linux/ChromeOS have only the Times clones. Same file, same mechanism; the plan's Georgia-first order is kept.
- 2026-12-08T09:50:00Z — design-foundation.cy.js ALLOWED_FONTS now also lists the three local fallback families; the U9 check "only the two font families" would otherwise fail on document.fonts. They download nothing (font-fallback.test.ts asserts local() only).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T10:00:00Z — Red/Green iterations of the new Cypress check ran from a gitignored scratch copy (builds/font-metrics/font-swap-scratch.cy.js) because the repo has no Cypress grep plugin and the full design-foundation spec is 16 pages × 2 widths; the full spec ran once at Green.
- 2026-12-08T10:00:00Z — overrides computed for the regular (400) instance; headings are 600 with synthetic bold in the fallback. Measured shift at 412 px is 0 px for the heading anyway, so no per-weight faces were added.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T10:00:00Z — Android has none of Georgia, Times New Roman, Arial or their clones; it falls through to Noto Serif / Roboto without overrides, so Android visitors still see some swap shift. A Roboto/Noto face would need its own metrics; not in this repair's scope.
