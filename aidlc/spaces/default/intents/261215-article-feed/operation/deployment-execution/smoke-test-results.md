# Smoke Test Results: article feed (US-0210)

Run on 2026-12-15 against deploy `6b21b42d6fa5a5d289791aa2`. All passed.

## In the deploy run

| Check | Test address | Production |
|---|---|---|
| Mermaid runtime (3 files) | passed | passed |
| Security headers and the feed's header | passed, before publishing | not run by the workflow; passed by hand, see below |
| Production serves the checked deploy | | passed |

## By hand after the deploy

| Check | Result |
|---|---|
| `node scripts/probe-headers.ts https://riksdagsmonitor.netlify.app` | passed |
| `/feed/v1/index.json` | answers, 520 articles |
| `2026-12-15-committeeReports` | answers. Text in English and Swedish, 11 documents, all with links, evidence from 5 specialists |
| `2026-12-15-interpellations` | answers. Text in English and Swedish, 18 documents, all with links, evidence from 5 specialists, 2 corrected statements |
| The page links in both article files | all four pages load |

## Found, not changed

- **A vote without a link:** `2026-12-15-committeeReports` cites the vote on 2026/27:FiU1 without a link of its own. Its committee report, HE01FiU1, has one. That is as approved in the requirements (FR1.3), so the first acceptance criterion of US-0210 is met.
- **Page links that redirect:** Netlify sends `/news/2026-12-15-committeeReports-en.html` on to the same address in lower case without `.html`. The page loads. The same holds for the Swedish page.

## Not tested

- Notifications, since there is no subscriber.
- That Torgny can read the feed.
