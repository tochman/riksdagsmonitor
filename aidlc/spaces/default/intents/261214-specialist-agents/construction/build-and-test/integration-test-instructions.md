# Integration Test Instructions: the newsroom with specialist agents

Upstream: the five units' `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md`. Test strategy: Standard.

## Setup

Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, one worker), Node 26 and `git`. No configuration, key, network or running service is needed.

## Run

```bash
npx vitest run tests/newsroom/integration/ tests/workflows/newsroom.test.ts
```

The full run (`npm run test:coverage`) includes these tests. Following the team rule, the full run is done once, at the end of the work.

## What is joined together

| Boundary | Test file | Real | Faked |
|---|---|---|---|
| U1 across collect, analyse and publish: budget, journal, run log, a killed job, a refused second attempt | `integration/u1-three-jobs.test.ts` | Budget, gateway, journal, run log | Claude, clock |
| U2 to U4: a run folder that the readers accept, with checksums | `integration/u2-collect.test.ts` | Collector, guards, readers, recorded `search_dokument` replies | The other sources |
| U3 over U1: a wrong figure is repaired, both calls are logged | `integration/u3-translate.test.ts` | Translator, check, gateway | Claude |
| U4 over U1 and U3: two ordinary articles, one election article, the largest article | `integration/u4-analyse.test.ts` | Aggregator, the four checks, translation check, gateway, guard | Claude |
| U5 over U1 and U4: run folder to pull request, a second run of the date, a repeated job | `integration/u5-publish.test.ts` | Aggregator, renderer, HTMLHint, `git` with a local repository | GitHub |
| The workflow file: rights, secrets, hosts, pins, triggers | `workflows/newsroom.test.ts` | The file itself | Nothing |

All of these run in Node with a DOM emulator (happy-dom). None of them is a browser test.

## Coverage

- Project floor, judged on the full run only: lines 80, statements 80, functions 70, branches 70. It is never lowered.
- Each unit's own target: lines 90, branches 85 for its modules. The commands are in each unit's `unit-test-instructions.md`.

## Test data

- Documents and articles are made up, except the recorded `search_dokument` replies and the stored archive pages, which are public.
- Each test makes its own temporary folder and removes it. The project's repository and the person's git settings are not touched.

## What these tests cannot show

Real answers from Claude, the host lists on GitHub's runners, the time a real run takes, and the branch rule of the GitHub environment `newsroom`. The first runs started by hand show these.
