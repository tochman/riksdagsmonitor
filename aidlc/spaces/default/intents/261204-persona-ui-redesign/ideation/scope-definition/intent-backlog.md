# Intent Backlog: Persona-led interface redesign (US-0403)

Prioritised with MoSCoW. Because everything ships in one release (Q5, Q8), every item is a Must; the order follows "foundations first" (Q6), then dependency.

## Backlog

| # | Proto-unit | What it delivers | Priority | Depends on | Size | Source |
|---|-----------|------------------|----------|------------|------|--------|
| 1 | Design foundations and page frame | The chosen visual direction turned into shared colours, type, spacing and components; a new header, footer, navigation, language picker and theme switch on every page; right-to-left support for Arabic and Hebrew | Must | Visual direction chosen | L | Q6; intent statement |
| 2 | Homepage with audience paths | A calmer homepage that leads citizens and voters, journalists and researchers, and teachers and students to what they came for in three clicks or fewer | Must | 1; personas from User Stories | M | Intent statement (Q2, Q3) |
| 3 | News list and articles | The news list and the article pages in the new design, keeping the English/Swedish filter and the empty state for other languages | Must | 1 | M | Q1 |
| 4 | Existing dashboards | The dashboard hub, the nine dashboards and the politician dashboard in the new design | Must | 1 | L | Q1, Q4 |
| 5 | New dashboard views | New views built on the existing Citizen Intelligence Agency data | Must | 1, 4 | M | Q3 |
| 6 | Political-intelligence and sitemap pages | These pages in the new design | Must | 1 | S | Q1 |
| 7 | Calmer interface texts | Headings, navigation, page introductions and labels rewritten in the calmer, explanatory tone, in all 14 interface languages | Must | 2–6 | M | Intent statement (Q9) |
| 8 | Subscription and members' area | Accounts and sign-in, payment through a provider, and a members' area only subscribers can open | Must | 1 | XL | Q2 |
| 9 | Learn section | Numbered lessons with discussion questions, built on real votes and the dashboards; the teachers' and students' path from the homepage | Must | 1, 4 | M | Approval & Handoff Q2 (scope change) |

## Value Stream

```mermaid
flowchart LR
    A[Visitor arrives] --> B[Picks their path on the homepage]
    B --> C[Finds news, articles or dashboards]
    C --> D[Subscribes for deeper analysis]
    D --> E[Uses the members' area]
```

Text version: a visitor arrives, picks the path for their audience on the homepage, finds the news, articles or dashboards they came for, may subscribe for deeper analysis, and then uses the members' area.

## Notes

- Item 8 is the largest and least known: the site has no server, accounts or payments today. See Risks and Constraints in `scope-document.md`.
- Item 7 touches every page and all 14 languages, so it runs once the page structure is settled.

## Assumptions & Open Questions

- [assumption] Sizes are rough (S, M, L, XL) and are refined when the work is split into units.
