# Code Summary: article feed and notifications (US-0210)

The code is commit `0282876235` on the local branch `feat/us-0210-article-feed`, made from `main` at `3f45a81a13`. It is not pushed. 42 files changed.

## Files

| Area | Created | Changed |
|---|---|---|
| Feed | `scripts/article-feed/{evidence,feed}.ts`, `scripts/build-article-feed.ts`, `data/article-changes.json` | `package.json` |
| Evidence | `evidence.json` for the two articles of 2026-12-15 | `scripts/newsroom/analyse/{article,files,handoff,outcome,plan}.ts`, `scripts/newsroom/publish/{article,pull-request-text}.ts`, `scripts/render-lib/aggregator/aggregate.ts`, `scripts/render-lib/article-pages.ts` |
| Notifications and headers | `scripts/notify-article-feed.ts`, `scripts/probe-headers.ts` | `.github/workflows/deploy-netlify.yml`, `netlify.toml` |
| Documents | | `RELEASE_PROCESS.md`, `docs/features/epic-02-newsroom.md` |
| Tests | `tests/article-feed/` (7 files), `tests/workflows/deploy-netlify.test.ts` | 11 files under `tests/newsroom/` |

`docs/FEATURES.md` needed no change: its row for epic 02 already says in progress.

## Decisions

- `evidence.json` lies beside the article. Only that file name is left out of the source lists, so older articles are unchanged.
- The feed keeps the format that Torgny builds on. Added fields: `changes` in the index, and `reviewed`, `note` and `corrections` in the evidence.
- The headers were missing because the deploy job never fetched `netlify.toml`, which the Netlify CLI reads them from. This was read in the CLI's source.
- A failed notification does not stop that subscriber's next ones. No try starts later than 4.5 minutes in.

## Checks run

| Check | Result |
|---|---|
| Affected tests before any change | 1028 passed |
| Affected and new tests after | 1152 passed |
| Two more newsroom integration tests and all workflow tests | 58 passed |
| Type checks, ESLint on changed files, Knip as CI runs it | pass |
| Feed from the real articles | 520 articles, all 1039 pages included, two builds identical |
| Size | largest file 61 kB, index 254 kB |

Every part was seen to fail before its code was added.

## Not run in this stage

- The full test suite and coverage: they run once, in Build and Test.
- `npm run build`: it runs in Build and Test.
- The deploy workflow itself, and that Netlify's servers apply the headers: shown only by a real deploy. The check on the test address stops the publishing if a header is missing.
- Node 26, which the deploy uses. The scripts were run with Node 22 here.

## Deviations from the plan

- `2026-05-04-realtime-pulse.html` and `_sv.html` are another article than the pages named `2026-05-04-realtime-pulse-en.html` and `-sv.html`. Their id is therefore `2026-05-04-realtime-pulse-html`, which differs from the wording of FR1.1.
- `data/article-changes.json` may hold `publishedOn`, needed only when an article without a day in its name is withdrawn and its pages are removed.

## Known limits

- 44 older articles have an empty document list, since no document id was found in their text.
- The political intelligence page lists every `.json` file in a day's folders, so it also lists `evidence.json`.
- `SECURITY_ARCHITECTURE.md` names only the two Netlify secrets. `FEED_SUBSCRIBERS` should be added there when the first subscriber is.
