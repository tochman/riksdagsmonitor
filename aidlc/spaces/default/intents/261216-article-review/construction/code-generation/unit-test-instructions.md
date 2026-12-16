# Unit Test Instructions: Independent Review of Each Article (US-0209)

## Setup

Vitest 5 with the existing `vitest.config.js`. Nothing to install. Tests need no network, no key and no AI.

## Commands

Run only these files, never the whole suite. The full suite runs once, in Build and Test.

1. Before any change, to see that the runner works:

```bash
npx vitest run tests/newsroom/claude/limits.test.ts tests/newsroom/claude/prices.contract.test.ts
```

2. The new tests:

```bash
npx vitest run tests/newsroom/review tests/workflows/newsroom-weekly-review.test.ts
```

3. The existing newsroom tests that this work edits or whose code it changes:

```bash
npx vitest run tests/newsroom/claude tests/newsroom/budget tests/newsroom/run-log tests/newsroom/analyse tests/newsroom/publish tests/newsroom/integration tests/workflows/newsroom.test.ts
```

4. Types and lint on the changed code:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
npx eslint scripts/newsroom tests/newsroom tests/workflows
```

## Volume

Minimal strategy: one test per requirement, at least one good case per module, and the error cases the plan names.

## Coverage

The project's floor is 80% lines, 80% statements, 70% functions and 70% branches, over the full suite. Build and Test checks it. It is never lowered.

## Fakes

- Claude: `FakeGateway` and `FakeClient` in `tests/newsroom/analyse/fake-claude.ts`, extended with the new call kinds. An unknown kind must fail a test and not pass for a specialist.
- GitHub: `FakeGitHub` in `tests/newsroom/publish/fake-github.ts`, extended with drafts and the GraphQL call, also refused.
- Run folders and records: `tests/newsroom/helpers.ts`, `publish/finished-run.ts`, `publish/outcomes.ts`.
- Time: the fake clock the newsroom tests already use. Never the real date.

## Test data

Built in the tests or their helpers. Temporary folders are removed after each test. Nothing is written to `analysis/`, `news/` or `data/`.
