# Initiative Brief: Persona-led interface redesign (US-0403)

**Recommendation: Go.** Move into Inception with Direction A, The Chamber. Carry the subscription risk named below.

## Intent and problem

Riksdagsmonitor's interface is cluttered: too many sections, badges and links compete for attention. The project has a new direction under a new maintainer: a calmer, more explanatory site that serves three audiences equally, namely citizens and voters, journalists and researchers, and teachers and students (`intent-statement.md`).

Success means (`intent-statement.md`):
- each audience reaches what it came for in three clicks or fewer from the homepage;
- every page meets WCAG 2.1 AA;
- all 14 interface languages work, with Arabic and Hebrew right to left.

## Market validation

Not part of this plan. There is no market research stage, and the maintainer is the only decider and stakeholder (`stakeholder-map.md`).

## Feasibility and risk highlights

| Risk | Effect | Handling |
|---|---|---|
| The site is static (S3 behind CloudFront) with no accounts, payments or server | The subscription is the largest and least known part | Domain Design designs it (maintainer's choice at this gate); an outside provider for accounts and payments is assumed |
| Personal and payment data, GDPR, Hack23 change rules | New compliance surface | Raised again in Requirements Analysis and Domain Design |
| No infrastructure-as-code | Any new service is set up outside the repo, or IaC is added first | Domain Design decides |
| One release with no deadline | Nothing reaches readers until everything, including the subscription, is done | Accepted by the maintainer (scope Q5, Q8) |
| Learn adds new editorial content | Lessons have to be written, in English and Swedish at least | Accepted as a scope change at this gate |

From `scope-document.md` and this stage's answers.

## Scope boundary

In scope: every existing page in the new design, new dashboard views on existing CIA data, calmer interface texts in all 14 languages, the subscription with a members' area, and the Learn section (added at this gate). All of it ships in one release. Out of scope: new data sources and more article languages. See `scope-document.md` and `intent-backlog.md`, items 1–9.

## Concept visuals

Direction A, The Chamber, was chosen. It has a white ground, ink and one civic blue, and the Riksdag's 349 seats drawn as a hemicycle on the homepage. It uses Source Serif 4 with Public Sans, square corners, exact bar charts and ruled tables.

The canvas shows these Direction A screens: homepage, news list, dashboard, subscribe, members' area, Learn, an Arabic right-to-left homepage and a German news list with its empty state. Canvas: https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC. Sources are copied in `ideation/rough-mockups/canvas/`. Details, contrast table and page frames are in `wireframes.md`.

## Team plan

AI agents build; the maintainer reviews, merges, deploys and releases (team practices). No team formation stage in this plan.

## Next steps

1. **Requirements Analysis:** testable requirements from the backlog, including the subscription and Learn.
2. **User Stories:** personas for the three audiences, and stories per backlog item.
3. **Domain Design:** includes the subscription's accounts, payments and members' area.
4. **Units Generation**, then **Code Generation** and **Build and Test**.

## Sources

- Initial description: persona-led UI redesign with the Anthropic design skill, US-0403 [desc]
- `intent-statement.md`, `stakeholder-map.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`
- `approval-handoff-questions.md`: Direction A [Q1], Learn kept [Q2], subscription designed in Domain Design [Q3], review findings fixed before handoff [Q4]

## Assumptions & Open Questions

- [assumption] Accounts and payments use an outside provider; which one is chosen in Domain Design.
- [assumption] Lessons are written in English and Swedish like the articles; the Learn menus and buttons follow all 14 interface languages.
