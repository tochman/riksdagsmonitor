# Scalability Design: U4 `u4-article-analysis`

Upstream: `nfr-requirements/scalability-requirements.md` (scalability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

- **Bounded requests (NFR2.5)**: every part of a request has a maximum, kept as one table of constants: role guide 12,000 characters, specialist instructions 4,700, handoff 12,000, document list 9,000, writer instructions 12,000, failure lines 9,000, and for the repair the first attempt up to 48,000. A contract test adds them up, at 3 characters a token plus 5 %, against U1's limits.
- **First attempt in a repair**: a longer first attempt is left out and only the failures are sent, as U3 does.
- **At most six calls at once (NFR2.6)**: the specialists of one article start together with `Promise.allSettled`, and articles run one after another. No queue or pool is needed.
- **Run folder (NFR2.7)**: handoffs and article files are text with maximum sizes; four articles stay well under 2 MB. The test measures the largest case.
- **Busy days (NFR1.5)**: the plan is made once, most documents first, and cut at the first article that does not fit. A smaller later article is not tried, because all have the same worst case.

There is one process on one runner. Nothing is shared between runs, and runs do not overlap (U5's concurrency group).
