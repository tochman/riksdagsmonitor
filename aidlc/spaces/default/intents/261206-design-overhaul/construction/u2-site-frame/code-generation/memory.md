<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-08T07:50:00Z — Loop-back 1 repair: reserved the picker size with a frame-local `--rm-lang-picker-inline` (calc of 11ch + padding + border + 1.5rem for the arrow) on `:root .rm-frame-header`, used by both the slot and the select, so test 1 can check "the same" size by the same value. The slot also takes `font-size: var(--rm-font-size-sm)` so `ch` means the same on the slot and the select.
- 2026-12-08T07:50:00Z — Step 17 test 2 ("the label cannot make the slot narrower") is checked as: the slot is `inline-flex`, the label fills it (`flex: 1 1 auto`), and neither sets `inline-size`/`max-inline-size`/`width`/`max-width`. A `flex-shrink` on the slot was dropped because the slot is not itself a flex item, so it would be a no-op.
- 2026-12-08T07:50:00Z — The Cypress "before" state blocks every `/assets/js/*.js` request with an empty 200 response (the CSS is a `<link>`, so styles still load) and waits for `document.fonts.ready` in both states, so only the picker swap is compared.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T08:10:00Z — Step 19 rebuilt with `npx vite build` + `npm run postbuild` rather than `npm run build`: the change is CSS only, and the full prebuild rewrites build timestamps in about 760 tracked pages (see open item 2 in code-summary.md). The brief allowed this.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T08:15:00Z — After the fix, homepage CLS is 0.021 (was 0.283) and 14 of 16 sampled pages score 90+. Two remain below 90 and neither is the header shift: (1) `/news/2026-02-10-biodiversity-citizenship-en.html` perf 87, CLS 0.255 on `div.article-content`; with `*.woff2` blocked it scores 100 with CLS 0.000, so it is the web-font swap (the long serif h1 rewraps). The fix is fallback font metrics (`size-adjust`) in `styles/foundation/base.css`, a U1 file; the plan's Step 19 font change is conditional on homepage CLS > 0.1, which is not met, so it was not made. Needs the conductor's decision. (2) `/political-intelligence.html` perf 84–85 (baseline 80), CLS 0, TBT 562 ms: page script weight, not U2.
