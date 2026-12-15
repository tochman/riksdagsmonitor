# CI Configuration: the newsroom with specialist agents

Upstream: the units' `code-summary.md`, `build-and-test-summary.md` and the build and test results in `test-results.md`.

## Approach

The project already has CI in GitHub Actions, on Node 26. The newsroom needs no new CI workflow: its tests are part of the normal test run. Two things changed.

| Change | Why |
|---|---|
| `.github/workflows/javascript-testing.yml` runs on **every** pull request to `main` | Its unit tests and site build become required before a merge. A required check that does not start would block the pull request for good |
| On a push, the same workflow also starts for `scripts/newsroom/**` and `newsroom.yml` | A change to only a role guide, the price list or the workflow would have skipped the newsroom's tests |

`tests/workflows/newsroom-ci.test.ts` checks both, and that the required jobs keep their names. It was written first and failed first.

**Cost**: a pull request that changes only text now also runs the unit tests and the build. The repository is public.

## What runs on a pull request to `main`

| Workflow | Job | Runs |
|---|---|---|
| TypeScript & JavaScript Testing | Unit Tests (Vitest) | Both type checks, `npm run test:coverage` with the coverage floor |
| TypeScript & JavaScript Testing | Build Test (Vite) | `npm run build` |
| Quality Checks | typescript-lint | ESLint |
| Knip Dead Code Check | Run Knip | Unused files and packages |
| CodeQL | Analyze | Security analysis of the code |
| Dependency Review | dependency-review | Packages with known flaws that the pull request brings in. Switched on again on 2026-12-15 |

## What stays outside CI

- `newsroom.yml` itself. It is started by hand on `main`, costs money and needs the Claude key. CI only checks its text.
- The live call in `tests/mcp-client-smoke.test.ts`, skipped by design.

## Artifacts

The newsroom publishes no package or image. Its run folder is kept on GitHub for 90 days.

## Left to do

1. **Protection of `main`**: set by Claude after the next pull request is open, as the maintainer decided. The required checks are in `quality-gates.md`.
2. **Flawed packages**: `cross-spawn`, `ws` and `zod` are updated in a separate pull request.

## Rollback

Put the `paths:` list back under `pull_request` in `javascript-testing.yml`, but only after the protection of `main` is removed or no longer requires its two jobs. Dependency Review is switched off with `gh workflow disable dependency-review.yml`.
