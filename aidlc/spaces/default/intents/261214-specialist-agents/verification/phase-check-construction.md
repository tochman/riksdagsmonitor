# Phase Check: Construction to Operation

Checked on 2026-12-15 against `construction/build-and-test/cross-unit-traceability.md` and the five units' `traceability.json`.

**Verdict: passed, with exceptions the maintainer accepted.**

| Check | Result |
|---|---|
| All units built and tested | Yes: U1 to U5 |
| No `GAP` in the units' tables | Yes: none in any of the five |
| Functional requirements covered | 46 of 46 |
| Non-functional requirements covered | 7 of 9. NFR2 (time) and NFR4 (security) have parts that were deferred |
| CI runs the build and test commands of Build and Test | Yes, on every pull request to `main`. They become required when `main` is protected |

## Accepted exceptions

The maintainer answered "Accept failure" in Build and Test on 2026-12-15. These stay unconfirmed:

| Open | Settled by |
|---|---|
| How long a real run takes (NFR2) | The first three runs, started by hand |
| The Claude key locked to `main` (NFR4) | The maintainer creates the GitHub environment `newsroom` |
| The monthly limit of $100 (NFR1) | The maintainer sets it in the Claude Console |
| Complete host lists (NFR4) | The first run, and harden-runner's report |

One more part of NFR4 shows as deferred by U1, the jobs' rights and network. U5 built and tested it, so nothing is missing there.

This piece of work has no operation stages in its plan. The first real run is the maintainer's to start.
