# Scalability Design: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/scalability-requirements.md` (scalability-requirements: NFR2.6 to NFR2.8) and `functional-design/functional-spec.md` (functional-spec).

- **Busy days (NFR2.6).** Each type is one search with `limit: 500`. When `resultCount === 500`, the type's entry gets `truncated: true`, and a note `truncated:<type>` goes to the run log. Ranking and filling work the same on 500 rows as on 5.
- **Size caps (NFR2.7).**
  - The guarded fetch (security-design §3) wraps every response body, including those the clients parse themselves, in a counting stream that throws `ResponseTooLarge` past 5 MB. A source whose call throws it is marked failed. This replaces a `readCapped` helper, which would only see the responses collect reads itself (review-01 R-07).
  - At most 3 val.se addresses are configured, in `scripts/newsroom/collect/election-sources.ts`.
  - Before `write`, `enforceFolderCap(runDir, 25 MB)` adds up the sizes of the files written. If the total is over the cap, it rewrites the largest context files with `raw: null`, keeping their digests, and adds `raw-dropped:<name>` notes until the folder is under the cap.
  - The set files and digests are never dropped. They are small by design.
- **Call caps (NFR2.8).** Each type has its own counter of 50 details calls, and the election set has a separate 50. Unused calls are never passed on to another type. The counters are written to `collect.types[].detailsCalls`, so a test, and the maintainer, can see them.
