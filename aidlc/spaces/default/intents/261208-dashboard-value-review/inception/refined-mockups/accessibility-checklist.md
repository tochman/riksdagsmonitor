# Accessibility checklist (US-0106)

The target is WCAG 2.1 AA on every new or changed page, in light and dark themes, in all 14 languages (requirements NFR1, NFR2). Each line names the board where it can be checked and how the build proves it. The Cypress axe check reporting zero violations is the pass criterion for every changed page.

| # | Check | WCAG | Boards | How it is met | Proof in the build |
|---|---|---|---|---|---|
| A1 | Text contrast at least 4.5:1, large text 3:1 | 1.4.3 | all, PartiesDark | Tokens in `design-system-mapping.md`; secondary #3d4654 and label #4a5361 on white; #c3cad4 and #aab3bf on #15191f | axe light and dark |
| A2 | Bars, rules and focus ring at least 3:1 | 1.4.11 | Dashboard, all data boards | Ink bars; comparison bar #858e9b; focus #1f45b5 / #8fb0ff | axe; contrast unit test on tokens |
| A3 | No meaning by colour alone | 1.4.1 | Parties, Profile | Exact values beside bars; comparison stated in words; party named in text; failed state has an icon and words | review on the local preview |
| A4 | Every chart value is text | 1.1.1 | all data boards | Values printed beside each bar; the chart is not an image | Vitest render test |
| A5 | Bar buttons say whether they are picked | 4.1.2 | subscriber boards | `aria-pressed`, `aria-controls` to the panel | Vitest + Cypress |
| A6 | Switch options say which is chosen | 4.1.2 | Parties, Politician, Pre-election, Anomaly | `aria-pressed` on each option | Vitest |
| A7 | Keyboard reaches everything, in the drawn order | 2.1.1, 2.4.3 | Dashboard, Profile | Order: skip link, header, name, summary, figures and Copy, switch, bars, panel, more charts, more dashboards, footer | Cypress tab-order spec |
| A8 | Focus is visible | 2.4.7 | all | 3 px ring, 2 px offset | axe; visual check |
| A9 | Focus never lost | 2.4.3 | DrillStates | Opening moves focus to the panel heading; Close or Escape returns it to the bar | Cypress |
| A10 | Loading and failure announced | 4.1.3 | ChartStates, DrillStates | `role="status"` for loading and Copied; `role="alert"` for failed; `aria-busy` on the panel | Vitest |
| A11 | Empty states give a reason | 3.3.1 (spirit) | ChartStates, DrillStates | "Nothing behind this value." plus why | Vitest |
| A12 | Placeholder pulse stops on reduced motion | 2.3.3 | ChartStates, DrillStates | Animation only inside `prefers-reduced-motion: no-preference` | CSS unit test |
| A13 | Touch targets at least 44 px at 360 px | 2.5.5 (AAA, team rule) | PartiesPhone | Buttons and bar rows min-height 44 px | Cypress at 360 px |
| A14 | Reflow at 320–360 px without sideways scroll | 1.4.10 | PartiesPhone | Figures stack; bars keep labels; panel full width | Cypress at 360 px |
| A15 | Headings form an outline | 1.3.1 | all | One `h1`; finding, summary, figures, panel and more-charts as `h2` | axe |
| A16 | Landmarks | 1.3.1 | all | `header`, `nav` (main, breadcrumb, languages), `main`, `footer` | axe |
| A17 | Page language and direction | 3.1.1, 3.1.2 | PartiesArabic, MemberProfileArabic | `lang` per page; `dir="rtl"` for Arabic and Hebrew; numbers and party letters isolated left to right | `check-interface-text`; Cypress RTL spec |
| A18 | Links that go nowhere are not links | 2.4.4 | DrillStates, Parties | Former member is plain text; a link only when its page exists | Vitest |
| A19 | Link text makes sense out of context | 2.4.4 | all | "Open these members in the Politician dashboard", not "More" | review |
| A20 | Copy works without a pointer and reports success | 2.1.1, 4.1.3 | Dashboard, Profile | Button with a full label; status line says what was copied; fallback selects the text | Vitest |
| A21 | Locked content not exposed to assistive tech | 1.3.1 | LockedView, MemberProfileFree | Subscriber parts not rendered at all for non-subscribers (NFR7), not hidden by CSS | Vitest |
| A22 | Profile initials are decoration | 1.1.1 | Profile | `aria-hidden`; the name is the `h1` | axe |

## Sources

- wireframes: keyboard order and landmarks per screen in `ideation/rough-mockups/wireframes.md`.
- user-flow: `ideation/rough-mockups/user-flow.md` (locked path).
- requirements: NFR1, NFR2, NFR3, NFR7, FR6.5.
- stories: US1.2, US1.3, US1.4, US1.5.
- team-practices: `team.md` (WCAG 2.1 AA, 4.5:1, RTL for Arabic and Hebrew, Cypress axe).
- [Q4], [Q6], [Q7] `refined-mockups-questions.md`.

## Assumptions & Open Questions

- [assumption] 2.5.5 Target Size is AAA; the 44 px rule comes from the team and requirements NFR1, so it is checked as a team rule.
- Open: the Cypress tab-order and RTL specs do not exist yet; they are written test-first in the shared-building-blocks work (NFR5).
