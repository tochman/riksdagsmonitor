<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14 — Netlify site was linked to the repo with production branch main and stop_builds false: every merge also started Netlify's own production build (all failed, so none published). Maintainer agreed; Claude set stop_builds=true via the API. Supersedes Q1 B.
- 2026-12-14 — maintainer: the CIA app is not running; bake-stats step switched off with if: false, US-0107 added to epic 01 (PR #7).
- 2026-12-14 — second run 49317476905 failed at Bake CIA stats (0 substitutions; no data-stat-id placeholders since US-0106). Step removed in PR #7. Lesson: steps copied from deploy-s3.yml had not been run against current main; deploy-s3.yml would fail the same way.
- 2026-12-14 — first deploy run 49307349653 failed at Verify build artifacts (dist/sitemap_ar.html missing); check copied from deploy-s3.yml was stale since sitemap/PI pages are EN/SV only. Fix in PR #6. Nothing uploaded.
- 2026-12-14 — Netlify's own branch builds left on (Q1 B); no Netlify status appeared on the main merge commit.

- 2026-12-16T08:48:08Z — Result files written before the maintainer tested a real sign-in; they list it, checkout and a Netlify restore as not tested.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14 — later build steps (docs copy, Mermaid staging, bake stats, minify) have not run yet on this workflow; first full run after PR #6 is their check.
