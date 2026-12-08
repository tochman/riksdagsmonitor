# Personas: US-0405 design overhaul

Two personas, as chosen [Q1]. They are drawn from the intent's audience and the stakeholder map, as recorded in `requirements.md` (requirements).

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q1]–[Q3] `user-stories-questions.md` in this folder.

## P1 Visitor

- **Who:** anyone who opens Riksdagsmonitor: a citizen following the Riksdag, a journalist checking a vote, a teacher preparing a lesson. They arrive in any of 14 languages, on a phone or a wide screen, in a light or dark setting. (requirements)
- **Goal:** understand what the Riksdag decided and trust what they read.
- **Pain points today:** pages look unfinished and inconsistent. Grey grounds, mixed fonts, numbered headings, ▸ bullets, patterned backgrounds in dark mode, and content widths that change from page to page. Older news pages still have the old header. (requirements FR1.5, FR2.5)
- **Context:** many visitors arrive on a single article or dashboard from a search or a share, not from the homepage.

## P2 Maintainer

- **Who:** the one person who reviews, merges, deploys and releases the site, and approves every design difference. (requirements)
- **Goal:** know that every page matches Direction A, and see proof rather than take it on trust.
- **Pain points today:** no automated check that the design holds. The old styles creep back. Lighthouse runs on a sample only. New interface texts need approval records before a release.
- **Context:** reviews the whole overhaul as one pull request at the end. (requirements Constraints)

## Relationships and Priority

1. **Visitor:** the primary persona. Every visible change serves them.
2. **Maintainer:** decides whether a change is done. Their stories are the proof that the visitor's stories are met.

## Assumptions & Open Questions

None.
