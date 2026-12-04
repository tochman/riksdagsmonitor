# Discovered Rules

> Hard constraints the human confirmed at the Practices Discovery interview (`practices-discovery-questions.md`). Q11 confirmed all nine draft rules. Q2 made the Hack23 ISMS change rules hard rules. Q7 restricts who dispatches deploys and releases. The source of each rule is in brackets.

## Mandated

- ALWAYS keep unit-test coverage at or above the configured floor (lines 80%, statements 80%, functions 70%, branches 70%), and never lower the thresholds to make a build pass. [Q11; `vitest.config.js`]
- ALWAYS pin GitHub Actions to a full commit SHA and run `step-security/harden-runner` as the first step of every workflow job. [Q11; `.github/copilot-instructions.md`]
- ALWAYS deploy to AWS through the GitHub OIDC role, never with static access keys. [Q11; `deploy-s3.yml`]
- ALWAYS have a human review AI-assisted code before it merges. [Q11, Q2; `.github/copilot-instructions.md`]
- ALWAYS update all 14 language variants when changing a page's content. [Q11; `CONTRIBUTING.md`, `.github/copilot-instructions.md`]
- ALWAYS add a DCO sign-off to AI-assisted code. [Q2; `.github/copilot-instructions.md`, `AI_Policy.md`]
- ALWAYS classify each change as Normal, Standard, or Emergency per the Hack23 ISMS `Change_Management.md`. [Q2; `.github/copilot-instructions.md`]
- ALWAYS leave production deploys (`deploy-s3.yml`) and releases (`release.yml`) to the maintainer (repo owner) to dispatch. [Q7]

## Forbidden

- NEVER delete `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `FUTURE_SECURITY_ARCHITECTURE.md`, or `ARCHITECTURE.md`. [Q11; `.github/copilot-instructions.md`]
- NEVER create a new Markdown file unless the person explicitly asks for one; extend existing documents instead. [Q11; `.github/copilot-instructions.md`]
- NEVER use the TypeScript `any` type. [Q11; `eslint.config.js`]
- NEVER make a Normal change to `.github/agents/*`, `.github/copilot-mcp*.json`, or `copilot-setup-steps.yml` without the CEO's approval. [Q11, Q2; `.github/copilot-instructions.md`]
