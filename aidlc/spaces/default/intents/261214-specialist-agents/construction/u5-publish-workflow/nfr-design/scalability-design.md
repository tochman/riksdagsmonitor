# Scalability Design: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/scalability-requirements.md` (scalability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

- **Only the run's articles (NFR2.4)**: prepare calls the aggregator and renderer for the folders in the plan. It never lists `analysis/daily/` or `news/`. Checkouts have depth 1, and push fetches two single commits at most.
- **Length of the pull request (NFR2.5)**: `composeBody(existing, section)` puts the newest section first, then the maintainer's own text, then older sections. While the result is over 60,000 characters, the oldest section goes. If the newest section and the maintainer's text are still too long, the details in the newest section are cut to 60 characters each, and then the maintainer's text is cut at the end, with a line that says so. An article list has at most five rows and an outcome at most 200 characters of detail, so this last case needs a very long text by the maintainer.
- **One run at a time (NFR2.6)**: `concurrency: { group: newsroom, cancel-in-progress: false }` at the top of the workflow.

There is one process on one runner, and nothing is kept between runs except the branch and its pull request.
