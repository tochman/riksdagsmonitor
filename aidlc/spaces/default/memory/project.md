# Project-Level Rules

> Project-specific specialisation and corrections. Loaded after `org.md` and
> `team.md` as strict-additive guidance; contradictions with broader policy
> are rejected. Populated by practices-discovery and the self-learning loop.
>
> Use sparingly: most teams don't need a project layer. Reach for it
> only when this specific project needs stable, durable guidance beyond the
> team practice (for example, package-specific release checks or an additional
> regression suite for a legacy component).

## Way of Working

<!-- Project-specific specialisation. Example: -->
<!-- This monorepo requires package-scoped branch names and a package owner -->
<!-- review in addition to the team's normal merge policy. -->

- ALWAYS let the maintainer alone approve Normal changes to `.github/agents/*`, `.github/copilot-mcp*.json` and `copilot-setup-steps.yml`; the CEO approval no longer applies to this repository. This replaces the 2026-12-04 rule that those changes need the CEO's approval. (learned 2026-12-14) <!-- cid:261214-specialist-agents:intent-capture:f142c871a6b098b80dadec5d5f8a443d4dff76ca1da62bf765edce250ec61792 -->

## Walking Skeleton

<!-- Project-specific specialisation. Example: -->
<!-- The walking skeleton must exercise the legacy service adapter as well -->
<!-- as the new service boundary. -->

## Testing Posture

<!-- Project-specific specialisation. -->

## Guard Policy

<!-- Project-specific. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

<!-- Project-specific specialisation. -->

- ALWAYS treat AWS and S3 as no longer used by this project: Netlify (`riksdagsmonitor.netlify.app`) is the only deploy, and `deploy-s3.yml` stays in the repository untouched and unused. (learned 2026-12-14) <!-- cid:261214-netlify-hosting:nfr-design:c7ff7058e8e419d6a3dbbc464e764fbcacba9eea258d84a9dd5c169d0a4e2263 -->

- ALWAYS let Claude deploy Supabase migrations, functions, auth settings and secrets with the Supabase CLI when the maintainer asks; a workflow never deploys Supabase. This replaces the 2026-12-14 rule that only the maintainer deploys Supabase. (learned 2026-12-14) <!-- cid:261214-netlify-hosting:environment-provisioning:710756ed9990278acba3f6185b81f63be2a97065a20dbacc49bc6d6fe3b03682 -->

## Code Style

<!-- Project-specific specialisation. -->

## Tech Stack

<!-- Technology choices locked for this project. -->

## Decided

<!-- Decisions made in earlier stages that should not be re-asked. -->
<!-- Format: DECIDED: [decision] (Stage [slug], [date]) -->

## Scope Overrides

<!-- Custom scope rules for this project. -->

## Forbidden

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: NEVER [behavior] (affirmed [date]) -->
<!-- Example: NEVER throw exceptions across service layer boundaries (affirmed 2026-05-17) -->

- NEVER delete `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `FUTURE_SECURITY_ARCHITECTURE.md`, or `ARCHITECTURE.md`. [Q11; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- NEVER create a new Markdown file unless the person explicitly asks for one; extend existing documents instead. [Q11; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- NEVER use the TypeScript `any` type. [Q11; `eslint.config.js`] (affirmed 2026-12-04)

- NEVER make a Normal change to `.github/agents/*`, `.github/copilot-mcp*.json`, or `copilot-setup-steps.yml` without the CEO's approval. [Q11, Q2; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- NEVER deploy Supabase functions, migrations or secrets from a workflow or an AI agent; only the maintainer does, with the Supabase CLI. [Q4] (affirmed 2026-12-14)

## Mandated

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: ALWAYS [behavior] (affirmed [date]) -->
<!-- Example: ALWAYS use Result<T,E> for fallible operations in service layer (affirmed 2026-05-17) -->

- ALWAYS keep unit-test coverage at or above the configured floor (lines 80%, statements 80%, functions 70%, branches 70%), and never lower the thresholds to make a build pass. [Q11; `vitest.config.js`] (affirmed 2026-12-04)

- ALWAYS pin GitHub Actions to a full commit SHA and run `step-security/harden-runner` as the first step of every workflow job. [Q11; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- ALWAYS deploy to AWS through the GitHub OIDC role, never with static access keys. [Q11; `deploy-s3.yml`] (affirmed 2026-12-04)

- ALWAYS have a human review AI-assisted code before it merges. [Q11, Q2; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- ALWAYS update all 14 language variants when changing a page's content. [Q11; `CONTRIBUTING.md`, `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- ALWAYS add a DCO sign-off to AI-assisted code. [Q2; `.github/copilot-instructions.md`, `AI_Policy.md`] (affirmed 2026-12-04)

- ALWAYS classify each change as Normal, Standard, or Emergency per the Hack23 ISMS `Change_Management.md`. [Q2; `.github/copilot-instructions.md`] (affirmed 2026-12-04)

- ALWAYS leave production deploys (`deploy-s3.yml`) and releases (`release.yml`) to the maintainer (repo owner) to dispatch. [Q7] (affirmed 2026-12-04)

- ALWAYS keep the feature docs current: put a new story the person describes into the right `docs/features/epic-XX-<slug>.md` file right away; when work on a story starts, set it to 🚧 In progress in its status marker, its epic's **Status (…)** line and its row in `docs/FEATURES.md`; when it is built and approved, set it to ✅ Done in those three places and tick its met acceptance criteria; when it is deployed, set it to 🚀 Deployed in the same three places; a delivered story never stays in progress. (story-lifecycle: continuous v1) (learned 2026-12-04) <!-- cid:261204-legacy-discovery:build-and-test:14eca2bef84ec70bc7b18d4294ffada8c6cb0935909ff25ce6206bf60a13438d -->

- ALWAYS run only new or edited tests while work is in progress (unit test commands, named Cypress specs, unit checkpoint verification and reviews included); run the full test suite only once, at the end of the intent. This is a hard rule. (learned 2026-12-09) <!-- cid:261208-dashboard-value-review:code-generation:a8afb76a65038e32c970f54303ab3ef0c2ab21192694f673d77452235920300a -->

- ALWAYS leave the Netlify production deploy (promotion through the approved GitHub `production` environment) to the maintainer. [Q2, Q4] (affirmed 2026-12-14)

## Corrections

<!-- Project-specific corrections from human feedback. -->
<!-- Format: NEVER/ALWAYS [behavior] (learned [date]) -->
- ALWAYS make rough mockups as real rendered visual directions (HTML pages on a private design canvas, built with the frontend-design skill), never text-only wireframes. (learned 2026-12-04) <!-- cid:261204-persona-ui-redesign:rough-mockups:19487d0457d15cd48ed2e475be6cd812d8ace23fb5556255dd57f5d8c0172b31 -->
