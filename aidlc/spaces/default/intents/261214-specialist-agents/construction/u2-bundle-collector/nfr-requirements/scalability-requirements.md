# Scalability Requirements: U2 `u2-bundle-collector`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR2.2, BR3.3, BR4.3) and `inception/requirements-analysis/requirements.md` (requirements: NFR2).

The newsroom is one scheduled run per weekday plus one election run. Load does not grow with readers, so scalability here means coping with busy days in the Riksdag.

- **NFR2.6** A busy day is handled without failing. The motion period in October can bring several hundred motions in a window. The search limit of 500 per type (BR3.3) covers that. A type that reaches 500 is marked truncated and the run goes on. Measured: a unit test with 500 fake search rows marks the type truncated and still builds a set.
- **NFR2.7** The run folder stays small enough to hand over as a workflow artifact:
  - each set file holds at most 18,000 estimated tokens (about 54 KB);
  - each context file's `raw` part, and each val.se file, is capped at **5 MB**, and a larger response is a failed source;
  - the election run keeps at most **3 val.se files** (the national result, the seat distribution, and the comparison with 2022);
  - in all, the run folder is at most **25 MB** (5 context files and 3 val.se files at 5 MB is 40 MB, so the per-part caps alone are not enough).

  Collect checks the total before writing `bundle.json`. Past 25 MB, it drops the `raw` parts of the context files, largest first, and keeps their digests, noting `raw-dropped:<name>` in the run log. Measured: unit tests with oversized parts.
- **NFR2.8** Document-detail calls are bounded and shared fairly. Each type may use at most **50 calls**, so the four types use at most **200**. The election run's combined set has its own **50**, so a run makes at most **250**. A type's unused calls are not passed on to another type, so a busy type never starves the later ones. Documents beyond a type's cap are left out with their search metadata (NFR2.4). Measured: a unit test with 500 rows in every type counts 50 calls per type.
