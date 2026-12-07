# Accessibility Checklist: US-0405 design overhaul

The WCAG 2.1 AA checks for the refined boards. They come from `requirements.md` (requirements) NFR2 and `stories.md` (stories) US1.11 and US1.12. Each line is checked when the page is built.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q3]–[Q5] `refined-mockups-questions.md` in this folder.

## Both themes

- [ ] Text contrast is at least 4.5:1 in light and dark (see `design-system-mapping.md`). [Q4]
- [ ] Controls and focus outlines are at least 3:1 against their ground. The focus outline is 3 px in the link colour of the theme.
- [ ] The theme button has `aria-pressed` and an accessible name.
- [ ] No background pattern or texture in either theme.

## Tables

- [ ] Tables keep `<caption>`, `<th scope="col">` and `<th scope="row">` on every screen width.
- [ ] Stacked rows on phone keep the table semantics. The column label is shown visually, and screen readers get the header association from the table. [Q3]
- [ ] Nothing scrolls sideways at 360 px or at 200% zoom (reflow, 1.4.10).

## Notices and the subscriber gate

- [ ] Info notices use `role="status"` and errors use `role="alert"`. Each has words and an icon, never colour alone. [Q5]
- [ ] The lock icon on the hub is `aria-hidden`. The word "Subscribers" carries the meaning.
- [ ] After Sign in from a gated dashboard, focus lands on the dashboard's heading.

## Every page

- [ ] Skip link to `main`, and landmarks for header, nav, main and footer.
- [ ] Right-to-left layout is correct for Arabic and Hebrew on full pages, not only in the header (User Stories review R-04).
- [ ] Touch targets are at least 44 × 44 px on phone.

## Assumptions & Open Questions

None.
