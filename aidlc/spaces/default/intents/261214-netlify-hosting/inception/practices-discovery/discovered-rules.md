# Discovered Rules

> These are the new hard constraints the maintainer stated at the interview on 2026-12-14 (`practices-discovery-questions.md`). The rules affirmed on 2026-12-04 are already in `aidlc/spaces/default/memory/project.md` and are not repeated here. The source of each rule is in brackets.

## Mandated

- ALWAYS leave the Netlify production deploy (promotion through the approved GitHub `production` environment) to the maintainer. [Q2, Q4]

## Forbidden

- NEVER deploy Supabase functions, migrations or secrets from a workflow or an AI agent; only the maintainer does, with the Supabase CLI. [Q4]
