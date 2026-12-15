# Scalability Requirements: U5 `u5-publish-workflow`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR3.1, BR4.3, BR5.3) and `inception/requirements-analysis/requirements.md` (requirements: NFR2).

Load is one run per weekday with at most four articles, and now and then a run by hand. It does not grow with readers.

| ID | Requirement | Measured by |
|---|---|---|
| NFR2.4 | Publishing does not slow down as the archive grows: the job reads and renders only the run's articles, and fetches only the commits it needs, not the history (the repository is about 5 GB). | A test that only the run's folders are read; `fetch-depth: 1` in the workflow test. |
| NFR2.5 | A pull request's text stays at or below 60,000 characters however many runs a date has. GitHub's own limit is 65,536. | A test with 100 sections. |
| NFR2.6 | Runs never overlap, and at most one waits. | Workflow test on `concurrency`. |

The archive grows by at most four articles a weekday: about 1,000 a year, with two pages each of 0.1 to 0.3 MB. The site already holds more than this from its first months, and the build renders all of them. Making the build faster is not part of this unit.
