# Epic 10: Documentation

The documents that explain the project to new readers, contributors and maintainers: the README, the architecture and process documents, these feature docs and the roadmap.

**Stories:** US-1001 to US-1003

**Status (2026-12-04):** 🚧 In progress (0 of 3 stories done, 2 in progress)

---

**US-1001: Documentation review and README rewrite** 🚧 In progress

- **As a** first-time reader
- **in order to** understand the project quickly
- **I would like to** read a short, accurate README and documents whose facts match the code
- **Epic:** 10 Documentation
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given the README, when someone reads it for the first time, then it explains what the site is, its status, how it works and how to start, without badge clutter or emojis
  - [ ] Given the reviewed documents, when their paths, counts and links are checked, then they match the repository
- **Notes:** Pull request #1 on the fork, waiting for the maintainer to merge.
- **Dependencies:** None.

**US-1002: Feature docs** 🚧 In progress

- **As a** maintainer or contributor
- **in order to** see what the site does and what is planned
- **I would like to** have `docs/FEATURES.md` and one file per epic with stories and their status
- **Epic:** 10 Documentation
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [ ] Given `docs/FEATURES.md`, when I open it, then it lists every epic with its topic and status
  - [ ] Given a story's status changes, when the work starts, is approved or is deployed, then its marker, its epic's status line and the epic's row in `FEATURES.md` are updated
- **Notes:** The status rule is saved as a project rule so every AI tool in the project follows it.
- **Dependencies:** None.

**US-1003: Rewrite the roadmap documents** 📋 Planned

- **As a** reader
- **in order to** know where the project is going
- **I would like to** read roadmap documents that describe the planned calmer, English and Swedish site
- **Epic:** 10 Documentation
- **Priority:** Low
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given the `FUTURE_*.md` documents, when they are rewritten, then they describe the redesign and the new direction instead of the older roadmap
- **Notes:** `FUTURE_SECURITY_ARCHITECTURE.md` is rewritten, never deleted.
- **Dependencies:** US-0403, US-0404.
