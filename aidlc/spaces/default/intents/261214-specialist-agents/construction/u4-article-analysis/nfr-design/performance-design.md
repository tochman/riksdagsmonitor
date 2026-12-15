# Performance Design: U4 `u4-article-analysis`

Upstream: `nfr-requirements/performance-requirements.md` (performance-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Calls and cost (NFR1.1 to NFR1.4; R-01)

- The specialists, the writer and U3 get the gateway as an argument. The existing test that finds only one importer of the Claude client (`single-door.test.ts`) covers the new folder.
- The article flow is written as explicit steps, not a loop: specialists, writer, at most one repair, translation. A table test goes through every outcome of U1 at each step and counts requests.
- `articleFits` is asked once before each article. The worst case, $2.36 or $2.50, holds one reservation per call and no retries. Every retry is admitted on its own by U1. So an article that starts with $1.64 spent can have a retry or its repair refused near the end; it is then dropped, and the $4.00 still holds. A test covers that path.
- Nothing is marked for caching (functional-spec, W3). The same part of each request stands first anyway, so caching can be added later without a new layout.

## Time (NFR2.1, NFR2.2; R-05)

- All time limits are U1's: 10 minutes a request, and no request started that cannot end before the 55-minute deadline. U4 looks at the stop reason before each article and passes the gateway's refusals on.
- The expected time of an article is under 10 minutes. That is an expectation to compare with the measured runs, and no test depends on it.

## Work on the text (NFR2.3, NFR2.4; R-05)

- The readers go line by line. Regular expressions have no nested unbounded repeats.
- **Limits before work**: a specialist reply over 60,000 characters and a writer reply over 120,000 characters are refused unread. Both are far more than the output limits should give (6,000 and 16,000 tokens).
- **Bound**: handling one largest reply, with long runs of markers, brackets, digits or `<`, takes under 2 seconds in a test. The whole of U4's own work for an article takes under 5 seconds at the largest sizes.
