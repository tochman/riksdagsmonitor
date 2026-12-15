# Reliability Design: U4 `u4-article-analysis`

Upstream: `nfr-requirements/reliability-requirements.md` (reliability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Results instead of exceptions (NFR3.1 to NFR3.3)

- A specialist, the writer, the gate and the translation return a result that says passed or failed and why. An exception means a bad bundle, a file error or a fault in the code, and ends the job.
- The specialists are awaited with `Promise.allSettled`, so an exception in one never leaves calls running while the run log closes. After all have ended, the first exception is thrown on.
- U4 has no timer and no network retry.

## Errors from the aggregator and the checks (BR3.1)

`runCheck(name, fn)` wraps the aggregator and each check. An error with a system error code (such as `ENOSPC` or `EACCES`) is thrown on and ends the job. Any other error becomes one gate failure of check `assembly`, with the message on one line. `checkNoStubs` and the others may also return results for files they could not read; those count as failures as they are.

## Job ending (NFR3.4, NFR3.6)

| Situation | Exit code | Run log |
|---|---|---|
| All planned articles have an outcome, ready or not | 0 | closed ok |
| Stop reason set before analyse (no new documents, rerun refused) | 0 | closed ok, no articles |
| Bad bundle, missing role guide, file error | 1 | closed with the error type, outcomes so far kept |
| Uncaught error | 1 | `run-log.error.json` by U1's process guard |

The entry point follows `collect.ts`: process guard first, then the job inside `withRunLog`. The role guides are read and checked before the first call.

## Ready means complete (NFR3.5)

The list of files is made from the folder after the translation: the parts of the accepted attempt, `article.md` and `article.sv.md`. Each must exist and not be empty, and the folder must hold nothing else. A difference is a fault in the code and ends the job with an error; it cannot turn into a published half article. Because the folder is emptied before the second attempt, no file of the first one is left.

## Recovery

A failed run is not repaired; the maintainer starts a new one. No state is kept between runs.
