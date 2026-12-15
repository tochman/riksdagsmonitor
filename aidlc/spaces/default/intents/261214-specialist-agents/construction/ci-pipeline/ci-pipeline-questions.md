# CI Pipeline Questions

The tool, the branches and the build results are already decided in the team rules: GitHub Actions, short-lived branches with pull requests to `main`, and no package or image store for the newsroom. Two questions are left.

## Q1. [maintainer] Must the checks pass before a merge?

GitHub has no protection on `main` today (read on 2026-12-15). The checks run on a pull request, but a red one does not stop the merge.

A. Yes: require the unit tests, the site build, lint and the unused-code check, set up by Claude after the next pull request is open
B. Yes, and the maintainer sets it up in GitHub
C. No: the checks only inform, as today
X. Other (please specify)

[Answer]: A

## Q2. [maintainer] Should the check for packages with known flaws run again?

The workflow "Dependency Review" stops a pull request that brings in a package with a known flaw. It is switched off in GitHub. `npm audit` lists three flawed packages today: `cross-spawn`, `ws` and `zod`.

A. Switch it on, and update the three packages in a separate pull request
B. Switch it on, and leave the packages for now
C. Leave it off
X. Other (please specify)

[Answer]: A
