# Scope Document: Persona-led interface redesign (US-0403)

Built on the approved intent statement (`ideation/intent-capture/intent-statement.md`): a cluttered interface, three audiences served equally, and success measured by a three-click path for each audience, WCAG 2.1 AA, and all 14 interface languages with right-to-left text.

## In Scope

| Area | What is included | Source |
|------|------------------|--------|
| Pages | Every existing page: the homepage, the news list and the articles, the dashboard hub with the nine dashboards and the politician dashboard, and the political-intelligence and sitemap pages | Q1 |
| Visual design | One new design for the whole site, chosen by the maintainer from 2–3 visual directions made with Anthropic's frontend-design skill | Intent statement; plan |
| Navigation | A homepage with a clear path for each of the three audiences: citizens and voters, journalists and researchers, teachers and students | Intent statement (Q2, Q3) |
| Tone | The interface texts (headings, navigation, page introductions, labels) rewritten in the calmer, explanatory tone of US-0404, in all 14 interface languages | Intent statement (Q9) |
| New dashboards | New views built on the Citizen Intelligence Agency data the site already has; no new data source | Q3 |
| Paid analysis | A subscription: visitors create an account and pay for access to a members' area | Q2 |
| Learn (scope change) | A Learn section: numbered lessons with discussion questions, built on real votes and the dashboards. Added at Approval & Handoff | Approval & Handoff Q2 |
| Release | Everything above ships together in one release; nothing is left for later | Q5, Q8 |
| Order of work | Foundations first: the shared design and page frame, then each kind of page | Q6 |
| Deadline | None | Q7 |

## Out of Scope

| Area | Why | Source |
|------|-----|--------|
| New data sources | New dashboards use the existing Citizen Intelligence Agency data only | Q3 |
| Content languages beyond English and Swedish | Articles stay in English and Swedish; the interface keeps its 14 languages | Existing decision (i18n work merged in PR #2) |
| Rewriting the existing articles' text | The calmer tone applies to interface texts; the articles keep their text | Intent statement (Q9) |
| Production deployment and release | The maintainer dispatches production deploys and releases | Project rule |

## Minimum Viable Scope

Because everything ships in one release (Q5, Q8), the minimum viable scope is the whole in-scope list. The first release is worth shipping only when every existing page is redesigned, the dashboards include the new views, and the subscription works (Q4, Q8).

## Dependencies Between Capabilities

1. The shared design (colours, type, spacing, components) and the page frame (header, footer, navigation, language picker, theme switch) come first; every page depends on them.
2. The homepage's audience paths depend on knowing what each audience needs, which the User Stories step writes as personas.
3. The calmer interface texts depend on the new page structure, and every text change needs all 14 languages.
4. The members' area depends on accounts and payments working.

## Risks and Constraints

| Risk or constraint | Effect | Source |
|--------------------|--------|--------|
| The site is static today (files on S3 behind CloudFront) with no server, accounts or payments | The subscription needs things the site has never had: accounts, sign-in, a payment provider and pages only members can open. This is the largest and least known part of the work. | Q2; team practices (Deployment) |
| No infrastructure-as-code in the repository | Any new service for accounts or payments has to be set up outside the repository, or infrastructure code added first | Team practices (Deployment) |
| Personal and payment data | Accounts and payments bring personal data and payment handling into a site that holds none today; privacy rules (GDPR) and the Hack23 change rules apply | Q2; team practices (Way of Working) |
| One release with no deadline | Nothing reaches visitors until everything is done, including the subscription | Q7, Q8 |
| Plan coverage | The current plan skips functional design, non-functional requirements and infrastructure design. The subscription likely needs them. | Plan; Q2 |

## Assumptions & Open Questions

- [assumption] Accounts and payments use an outside provider rather than being built from scratch; the choice is made in Domain Design.
- The plan may need reshaping to add design steps for the subscription (functional design, non-functional requirements, infrastructure design).
