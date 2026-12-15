# Code Summary: U2 `u2-bundle-collector`

U2 is the newsroom's collect job: it works out the run window, wakes the Riksdag MCP server, gathers the four document types and their context, and, on an election run, the 2026 election material, then writes a checked, versioned data bundle that U4's specialists read. It makes no Claude call and reads no Supabase data. It was built test first (TDD), layer by layer, following the approved plan's 18 steps. Change classification: **Normal** (new code with no effect on the live site; human review and DCO sign-off before merge).

## Files created

Application code under `scripts/newsroom/`:

| File | Holds |
|---|---|
| `bundle/types.ts` | The bundle contract: document and context types, the four types in fixed order, budgets (18,000-token set, 3,000-character digest), file paths |
| `bundle/guards.ts` | Type guards for every bundle file (sets, context files, election context, result summary, `bundle.json`) |
| `bundle/collect-report.ts` | The `collect` report kept in `run-log.json`, its guard and reader |
| `bundle/readers.ts` | What U4 calls: `readBundle`, `readDocumentSet` (sha256-checked), `readContext`, `readElection` |
| `collect/run-request.ts` | Workflow inputs, the hand-start date and election option checks, the window rule |
| `collect/significance.ts` | The significance score and its parts per type |
| `collect/fill.ts` | Token estimate, ranking and the fill of a set within 18,000 |
| `collect/digest.ts` | Markup stripping and the digest cut |
| `collect/projection.ts` | Public fields only, `dokId` check, live `get_dokument` text shape, placeholder text not counted as full text |
| `collect/result-summary.ts` | The val.se seat summary parser (TODO(US-0208): confirm against the published file) |
| `collect/write.ts` | Atomic run-folder writes, the 25 MB folder cap, `bundle.json` last |
| `collect/hosts.ts` | The host allow-list |
| `collect/guarded-fetch.ts` | The process-wide fetch: allow-list, no redirects unless asked for, 5 MB body cap, phase abort |
| `collect/phases.ts` | Phase budgets (2,710 s worst case) and the phase abort signal |
| `collect/wake.ts` | The MCP wake-up: 6 tries, 30 s each, 20 s apart |
| `collect/clients.ts` | `CollectClients` and the real implementation over the existing MCP, IMF, SCB and Riksbank clients |
| `collect/documents.ts` | Search per type with one retry, details 4 at a time (50 calls, 27,000 tokens), score facts, set fill |
| `collect/context.ts` | Votes, calendar, IMF, SCB and Riksbank context files |
| `collect/election.ts` | val.se files and summary, formation documents, the combined set since election day |
| `collect/election-sources.ts` | val.se addresses (TODO(US-0208), empty until published) and the formation searches |
| `collect/summary.ts` | Reason lines and the job summary |
| `collect/collector.ts` | The collect job (`runCollectJob`) |
| `collect.ts` | Entry point: process guard, guarded fetch, the job, `GITHUB_STEP_SUMMARY`, exit code |
| `tools/record-search-fixtures.ts` | Hand-run recording of the `search_dokument` fixtures |

Tests under `tests/newsroom/`: `bundle/{builders.ts,guards,readers}.test.ts`, `collect/{write,run-request,significance,fill,input-budget.contract,digest,result-summary,projection,guarded-fetch,hosts.contract,wake,phases,search.contract,collector,import-graph,clients,documents}.test.ts`, `collect/fake-clients.ts`, `integration/u2-collect.test.ts`. Fixtures: `tests/fixtures/newsroom/search-dokument-{prop,mot,bet,ip}.json`.

## Files modified

- `eslint.config.js`: U1's restricted-import and restricted-syntax lists moved into shared constants (`NEWSROOM_RESTRICTED_IMPORT_PATTERNS`, `NEWSROOM_RESTRICTED_SYNTAX`) with unchanged behaviour; one new block for `scripts/newsroom/collect/**` and `scripts/newsroom/bundle/**` that also bans Supabase imports and settings, `claude/` imports and the arbitrary-URL MCP methods.
- `docs/features/epic-02-newsroom.md`: US-0208 set to 🚧 In progress in its status marker and the epic's status line. `docs/FEATURES.md` needed no change: the Newsroom row is already 🚧 In progress.

## Key implementation decisions

- **Live MCP dialect.** The live server no longer takes the arguments the existing domain wrappers send. `clients.ts` calls the public `MCPClient.request` directly with what the server takes today: `search_dokument` with the doktyp as a list, `from`/`tom` and pages of 100; `get_dokument` with `inkludera_text` and `max_tecken`; votes found from the calendar's decision events and then `search_voteringar` per report. The transport is reused unchanged.
- **No invented empty day.** The server returns a tool validation error as an ordinary reply, so a reply without its expected list throws `McpReplyError`, which the search retry and the type failure handle (BR2.4, BR3.3).
- **Guarded fetch reads the body.** It counts bytes up to 5 MB and returns a buffered `Response`, so `ResponseTooLarge` reaches the caller as itself in every runtime.
- **Phase signal.** Each phase's abort signal sits in an `AsyncLocalStorage`, so requests made inside the existing clients are aborted at the budget too. Work stored before the budget is kept.
- **Order of steps** follows the functional spec: details, election, the no-new-documents check, then the context; on that stop every context source is recorded as skipped.
- **Re-run check first.** An existing `bundle.json` stops the job before the run log is opened, so the folder is left exactly as it was.

## Test results (unit-scoped only, per the team rule)

- Approved unit check `npx vitest run tests/newsroom/ && npx tsc --noEmit -p tsconfig.scripts.json && npx eslint scripts/newsroom tests/newsroom`: passed, 33 files and 384 tests (U1 and U2), tsc and eslint clean. The first run passed every test but exited 1 on one unhandled rejection in `phases.test.ts`, a `TestClock.run` timing quirk; the test was fixed and the check run again. U2's part: 20 test files and 224 tests under `tests/newsroom/collect/`, `tests/newsroom/bundle/` and `tests/newsroom/integration/u2-collect.test.ts`.
- Unit coverage (the command in `unit-test-instructions.md`): lines 97.5%, statements 95.1%, branches 88.8%, functions 95.6% over `scripts/newsroom/collect/**` and `scripts/newsroom/bundle/**`, above the unit target of 90% lines and 85% branches. This was measured before `documents.test.ts` was added, so it is a lower bound.
- Lint fixture check (Step 17): a scratch file under `scripts/newsroom/collect/` with a Supabase import, a `claude/` import, an `@anthropic-ai/` import, a `SUPABASE_*` setting and a `fetchExternalUrlContent` call got 5 errors, one per item; the file was removed.
- No test makes a network call. The fixtures were recorded once by hand against the live public MCP server on 2026-12-14.

## Deviations from the plan

- **Digest cap 3,000 characters**, not 4,000, so five digests fit the 5,000-token context part (BR2.6); pinned by the input-budget contract test.
- **MCP domain wrappers not used**: the plan named the existing wrappers; they send arguments the live server ignores, so `clients.ts` calls `MCPClient.request` with the live arguments.
- **Extra tests**: `clients.test.ts`, `documents.test.ts` and the helper `fake-clients.ts` were not named in the plan; they cover the live-argument mapping and the score facts read from live fields.
- **Step 16 done early**: the recording script was written and run before Step 12, so the search contract test pins the real reply. The recorded window is 2026-12-01 to 2026-12-11 (prop 7, mot 3, bet 10, ip 10 rows).
- **Test environment**: the plan's tests run under happy-dom like the rest of the suite, because `tests/setup.ts` needs `document`.

## Open issues

- **val.se addresses** (`collect/election-sources.ts`, TODO(US-0208)): empty until val.se publishes the 2026 result files; until then an election run records `valse` as failed, which BR4.1 allows. The seat-summary parser's keys are to be confirmed against the published file.
- **Formation search terms** (TODO(US-0208)): to be checked against the first chamber records of the new Riksdag.
- **`hadReservations`** is approximated as "a vote group has votes against"; the live vote reply has no reservation field.
- **Existing MCP domain wrappers** in `scripts/mcp-client/methods/` still send the old argument names; other callers of them get empty results from the live server. Out of U2's scope; worth a separate story.
- **Run folder and run id**: the entry reads `NEWSROOM_RUN_DIR` and `GITHUB_RUN_ID`; U5's workflow must set them.
