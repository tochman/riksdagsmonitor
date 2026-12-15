# Reliability Design: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/reliability-requirements.md` (reliability-requirements: NFR3.2 to NFR3.7) and `functional-design/functional-spec.md` (functional-spec).

## 1. Wake-up (NFR3.2)

The MCP client's `request` method only builds `tools/call` envelopes and checks the tool name, so it cannot send `tools/list` (review-01 R-03). `wakeMcp(fetchFn, url, clock)` therefore builds the probe itself, as today's pre-warm action does with `curl`. It sends a `POST` of `{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}` to the MCP URL, through the guarded fetch, with the headers `Content-Type: application/json` and `Accept: application/json, text/event-stream`. Like the pre-warm, it opens no session. The reply is read as JSON, or as server-sent events: in that case each `data:` line is parsed as JSON. The probe succeeds when any parsed message holds `result.tools` as an array. Each try has a 30-second abort, and there are up to 6 tries with 20-second gaps on the injected clock. It returns on the first success. Otherwise it sets the stop reason `mcp-unavailable`, writes the run log and the bundle-less job summary, and the entry point exits with code 0. U5's workflow skips analyse because the run log's stop reason is not `none`.

## 2. Failures by kind (NFR3.3)

| Call | Collect retry | On final failure |
|---|---|---|
| type search | 1, after 20 s (on top of the client's 3 tries) | the job fails, with exit code 1 and `errorType` in `run-log.error.json` (U1) |
| votes search | 1, after 20 s | votes source failed; no vote points |
| document details | none | the document is kept with metadata only |
| context source | none | the source is marked failed in the bundle and the run log |
| val.se, formation | none | the source is marked failed |

A failure is something thrown. A search that returns zero rows is a success with zero documents (BR3.3).

## 3. Order of phases (NFR3.4)

`votes` runs before `search`. A committee report's vote points come from the votes phase, held in memory as a `Map<dokId, VoteFacts>`. If that phase failed, the map is empty and the votes context source is marked failed. A unit test checks the order of calls on the fake client.

## 4. Atomic bundle (NFR3.5)

Each file is written as `<name>.tmp-<pid>` and then renamed. The set files, context files and election files come first, and `bundle.json` comes last. The sha256 values in the bundle are computed from the bytes written. A test makes the third write throw and checks that no `bundle.json` exists afterwards.

## 5. Recorded-response contract (NFR3.6)

`tests/fixtures/newsroom/search-dokument-*.json` hold real `search_dokument` responses, one per doktyp, recorded once by a small script the developer runs by hand against the live server. That script is never run in CI. The contract test checks that the fields the collector reads are present. A live run that gets rows outside the window drops them and sets `collect.dateFilterIgnored: true`.

## 6. Re-runs (NFR3.7)

If `bundle.json` already exists in the run folder, collect stops before the wake-up with `bundle.json already exists` and exit code 1. It does not touch the existing files. A fresh runner never has one.
