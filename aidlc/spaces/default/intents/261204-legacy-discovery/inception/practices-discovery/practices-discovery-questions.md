# Practices Discovery — Questions

Only what the code, history and CI could not settle. Evidence: `evidence.md`; draft: `team-practices.md`, `discovered-rules.md`.

## Way of Working

### Q1. How should changes reach `main`?
Since mid-July 2026 PRs are squash-merged (before that, merge commits); the maintainer and release automation also push directly to `main`.

A. Squash-merge PRs; direct pushes only for release automation and trivial maintainer fixes
B. Squash-merge PRs only, no direct pushes by humans
C. Keep the current mix as it is
D. Go back to merge commits
X. Other (please specify)

[Answer]: A

### Q2. Do the Hack23 ISMS change rules in `.github/copilot-instructions.md` apply as hard rules for this work?
(change classes, CEO approval for `.github/agents/*`, MCP config and `copilot-setup-steps.yml`, human review + DCO for AI-assisted code)

A. Yes, all of them
B. Only human review of AI-assisted code
C. They are guidance, not hard rules
X. Other (please specify)

[Answer]: A

## Walking Skeleton

### Q3. Build a thin end-to-end slice first? A walking skeleton is a minimal version that runs the whole way through, built first to prove the pieces connect before the real features go in.

A. No, the codebase is mature
B. Yes, but only for genuinely new subsystems (a new dashboard or pipeline)
C. Yes, always
X. Other (please specify)

[Answer]: A

## Testing Posture

### Q4. When do tests get written?

A. Implement, then add or update Vitest/Cypress tests in the same PR (test-after)
B. Write a failing test first (TDD) from now on
C. Test-first for bug fixes, test-after otherwise
X. Other (please specify)

[Answer]: B

### Q5. How should the 159 coverage exclusions be treated?

A. Accepted as part of the 80/80/70/70 floor
B. Debt to shrink over time; the floor stays as is
C. Count the browser dashboards in coverage and raise the bar
X. Other (please specify)

[Answer]: C

## Deployment

### Q6. Production deploy cadence and environments?
`deploy-s3.yml` is manual-only (push-on-main removed 2026-05-17); no staging; GitHub Pages is the backup.

A. Keep manual dispatch of `deploy-s3.yml`, no staging
B. Manual, plus a GitHub environment with a required second approver
C. Return to deploy-on-merge once the build is faster
D. Add a staging environment that deploys on merge, production gated
X. Other (please specify)

[Answer]: D

### Q7. Who may dispatch deploys and releases?

A. Only the maintainer (repo owner)
B. Any repo admin or maintainer
C. Named people
X. Other (please specify)

[Answer]: A

### Q8. What is the rollback procedure?

A. Re-dispatch `deploy-s3.yml` from a known-good commit
B. Fail over to GitHub Pages, then redeploy
C. Restore from S3 versioning/replication (needs confirming; there is no IaC)
X. Other (please specify)

[Answer]: A

### Q9. Is the AI newsroom (14 scheduled workflows) still meant to publish? No content has been committed since 2026-06-13.

A. Paused on purpose
B. Should be publishing; investigate
C. Retired
X. Other (please specify)

[Answer]: A

## Code Style

### Q10. Formatting?
No formatter or `.editorconfig`; ESLint is blocking.

A. Match the surrounding code, no formatter
B. Adopt Prettier configured to the current style (2-space, single quotes, semicolons)
C. Use ESLint stylistic rules instead
X. Other (please specify)

[Answer]: C

## Hard rules

### Q11. Which candidate rules in `discovered-rules.md` are hard constraints?

A. All 9
B. Only the technical ones: coverage floor, SHA-pinned actions with harden-runner, OIDC-only AWS, no `any`
C. None, they stay guidance
D. A specific subset
X. Other (please specify)

[Answer]: A
