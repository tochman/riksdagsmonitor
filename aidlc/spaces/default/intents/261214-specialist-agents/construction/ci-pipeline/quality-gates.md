# Quality Gates: the newsroom with specialist agents

Upstream: the units' `code-summary.md`, `build-and-test-summary.md` and the build and test results in `test-results.md`.

## Required before a merge to `main`

Decided by the maintainer on 2026-12-15. **Not active yet**: GitHub has no protection on `main` until it is set, after the next pull request is open.

| Check in GitHub | Passes when | Same command in Build and Test |
|---|---|---|
| `Unit Tests (Vitest)` | Types are clean, every test passes, and coverage is at least 80 % lines, 80 % statements, 70 % functions, 70 % branches | `npm run test:coverage` and both `tsc` commands |
| `Build Test (Vite)` | The site builds | `npm run build` |
| `typescript-lint` | No ESLint errors | `npx eslint .` |
| `Run Knip` | No unused files or packages | `npx knip` with CI's options |

The floors are never lowered to make a build pass.

## Runs, but does not stop a merge

| Check | Why it only informs |
|---|---|
| Dependency Review | Switched on again, but not among the checks the maintainer made required. A red result should be read before merging |
| CodeQL, HTML check, link check, translation check, browser tests | As before |

## A person decides

- AI-assisted code is reviewed by a person and has a DCO sign-off before it is merged.
- Each newsroom article comes as a pull request. A person reads and merges it.
- The schedule is added only after three measured runs that each cost under $4.

## Not covered by any check

Run times, complete host lists, the key locked to `main` and the monthly limit. The maintainer accepted these as unconfirmed on 2026-12-15. The setup and the first real runs settle them.

The units' own coverage targets (90 % lines, 85 % branches) are met today, but CI checks only the project's floor.
