# Requirement Coverage: article feed (US-0210)

**Verdict: pass.** All 31 requirements are built, and none is uncovered. The work has no units, and every requirement was built in Code Generation. Paths are in the checkout of `feat/us-0210-article-feed`.

| Requirement | Built in |
|---|---|
| FR1.1 | `scripts/build-article-feed.ts` |
| FR1.2 | `scripts/article-feed/feed.ts` |
| FR1.3 | `scripts/article-feed/feed.ts` |
| FR1.4 | `scripts/article-feed/feed.ts` |
| FR2.1 | `scripts/article-feed/feed.ts` |
| FR2.2 | `scripts/article-feed/feed.ts` |
| FR3.1 | `scripts/newsroom/analyse/handoff.ts` |
| FR3.2 | `scripts/render-lib/aggregator/aggregate.ts` |
| FR3.3 | `scripts/article-feed/feed.ts` |
| FR3.4 | `analysis/daily/2026-12-15/interpellations/evidence.json` |
| FR3.5 | `scripts/article-feed/evidence.ts` |
| FR4.1 | `scripts/article-feed/feed.ts` |
| FR4.2 | `data/article-changes.json` |
| FR4.3 | `scripts/article-feed/feed.ts` |
| FR4.4 | `scripts/notify-article-feed.ts` |
| FR5.1 | `scripts/notify-article-feed.ts` |
| FR5.2 | `scripts/notify-article-feed.ts` |
| FR5.3 | `scripts/notify-article-feed.ts` |
| FR5.4 | `scripts/notify-article-feed.ts` |
| FR5.5 | `scripts/notify-article-feed.ts` |
| FR6.1 | `.github/workflows/deploy-netlify.yml` |
| FR6.2 | `scripts/probe-headers.ts` |
| FR6.3 | `netlify.toml` |
| FR7.1 | `docs/features/epic-02-newsroom.md` |
| FR7.2 | `RELEASE_PROCESS.md` |
| NFR1 | `tests/article-feed/notify.test.ts` |
| NFR2 | `tests/article-feed/build.test.ts` |
| NFR3 | `scripts/build-article-feed.ts` |
| NFR4 | `scripts/notify-article-feed.ts` |
| NFR5 | `tests/article-feed/feed.test.ts` |
| NFR6 | `tests/article-feed/evidence.test.ts` |

FR6.1 and FR6.2 are built and tested by content. Their effect on Netlify is shown by the first deploy. FR7.1 is finished when the story is marked done and deployed.
