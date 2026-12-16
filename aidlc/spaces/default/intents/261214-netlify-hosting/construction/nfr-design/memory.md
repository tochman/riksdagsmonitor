<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:30:00Z — read "we will not use s3" (Q2) as a change of direction, confirmed in follow-up Q5 as B: deploy-s3.yml stays untouched but unused, build steps only in the new workflow.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T13:30:00Z — replaced tech-stack decision 3 (plain npx) with a lockfile-pinned tools/netlify-cli package; plain npx left the CLI's transitive dependencies unpinned. No previews (Q1) drop FR2, NFR3.3, NFR7.3 and NFR5.11 from this work.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:30:00Z — kept *.netlify.app in the deploy job's egress list because draft hosts change per deploy; acceptable once previews were dropped, since only main's reviewed workflow runs with the token.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T13:30:00Z — the maintainer's answers contradict approved team practice (previews for branch PRs; AWS stays production); offer at the gate to keep the AWS change for next time.
