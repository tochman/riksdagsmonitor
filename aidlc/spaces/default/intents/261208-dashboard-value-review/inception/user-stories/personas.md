# Personas: subscriber value review of each dashboard (US-0106)

Built from the four reader groups in `intent-statement.md` (Target Customer, [Q2]) and the maintainer role in its scope signal ([Q7]), as chosen in `user-stories-questions.md` [Q4]. Requirements source: `inception/requirements-analysis/requirements.md`. Each reader can arrive as a free visitor or as a subscriber; the access level is what changes what they see (requirements FR3, FR4, FR6.3).

## P1 Journalist or editor ("Jonna")

- **Role:** reporter or editor covering the Riksdag for a newspaper, broadcaster or news site.
- **Goals:** find a quotable, dated figure fast; cite it correctly; check who is behind a number before publishing.
- **Pain points:** charts that need interpreting under deadline; figures with no date or source; no way to get from a chart to the members or votes behind it.
- **Context:** desktop at work and phone on the move; reads in Swedish or English; usually a subscriber through the newsroom.
- **Tech comfort:** medium. **Frequency:** several times a week, daily near the election.
- **Priority:** 1 (primary subscriber).

## P2 Political analyst or public-affairs professional ("Anders")

- **Role:** analyst, consultant or public-affairs adviser tracking parties, committees and ministries for clients.
- **Goals:** compare this term with last; spot shifts in coalitions and party discipline; follow a ministry's or committee's output.
- **Pain points:** comparisons that need their own spreadsheet; dashboards that stop at early 2025 without saying so; made-up or unexplained scores.
- **Context:** desktop; long sessions; subscriber, often paid by the employer.
- **Tech comfort:** high. **Frequency:** weekly.
- **Priority:** 2 (subscriber).

## P3 Researcher or student ("Sara")

- **Role:** political science researcher, teacher or student.
- **Goals:** understand what each measure counts and over which period; trace every figure to the open data; cite the dashboard in written work.
- **Pain points:** unclear definitions; no citation line; data dates missing.
- **Context:** desktop; often a free visitor, sometimes a subscriber through a university.
- **Tech comfort:** high. **Frequency:** in bursts around coursework and papers.
- **Priority:** 3.

## P4 Engaged citizen or voter ("Mikael")

- **Role:** voter following the 2026 election, curious about how parties and members behave.
- **Goals:** a plain answer to "who does what" without reading charts; look up their own members.
- **Pain points:** jargon; chart titles that are labels, not answers; profiles that don't exist.
- **Context:** mostly phone; reads in one of the 14 site languages; usually a free visitor.
- **Tech comfort:** low to medium. **Frequency:** occasional, rising before the election.
- **Priority:** 4 (main free-visitor persona).

## P5 Maintainer ("the maintainer")

- **Role:** the one person who reviews, approves, merges, deploys and releases (team rules; intent-statement [Q7]).
- **Goals:** review each dashboard on the local subscriber preview, decide what changes, and approve it before the next starts; keep the boards as the build reference.
- **Pain points:** rework from builds that drift from the approved boards; invented data reaching paying subscribers.
- **Context:** local subscriber preview; all 14 languages.
- **Frequency:** at every dashboard review.
- **Priority:** decision-maker for every story.

## Relationships

- P1 and P2 are the paying core; most subscriber stories are written for them.
- P3 and P4 meet the free dashboards and the free view of the profiles first; the subscriber panel invites them to subscribe.
- P5 approves every story; stories written for P5 cover the review loop and data honesty.
