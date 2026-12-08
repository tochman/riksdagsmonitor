# Story Map: Persona-led interface redesign (US-0403)

| Story | Unit ID | Directory |
|---|---|---|
| US1.1 | U2 | u2-design-foundation |
| US1.2 | U2 | u2-design-foundation |
| US1.3 | U2 | u2-design-foundation |
| US1.4 | U2 | u2-design-foundation |
| US1.5 | U2 | u2-design-foundation |
| US1.6 | U2 | u2-design-foundation |
| US1.7 | U2; U4; U5 | u2-design-foundation; u4-public-pages; u5-dashboards |
| US2.1 | U4 | u4-public-pages |
| US2.2 | U4 | u4-public-pages |
| US2.3 | U4 | u4-public-pages |
| US2.4 | U4; U3 | u4-public-pages; u3-parliament-analytics |
| US2.5 | U4 | u4-public-pages |
| US3.1 | U4 | u4-public-pages |
| US3.2 | U4 | u4-public-pages |
| US3.3 | U4 | u4-public-pages |
| US4.1 | U5 | u5-dashboards |
| US4.2 | U5 | u5-dashboards |
| US4.3 | U5 | u5-dashboards |
| US4.4 | U5 | u5-dashboards |
| US5.1 | U5; U3 | u5-dashboards; u3-parliament-analytics |
| US5.2 | U5; U3 | u5-dashboards; u3-parliament-analytics |
| US5.3 | U5; U3 | u5-dashboards; u3-parliament-analytics |
| US5.4 | U5; U3 | u5-dashboards; u3-parliament-analytics |
| US6.1 | U4 | u4-public-pages |
| US7.1 | U2 | u2-design-foundation |
| US7.2 | U2 | u2-design-foundation |
| US8.1 | U6 | u6-billing |
| US8.2 | U6 | u6-billing |
| US8.3 | U6; U1; U2 | u6-billing; u1-accounts; u2-design-foundation |
| US8.4 | U8; U1 | u8-members-area; u1-accounts |
| US8.5 | U7; U8 | u7-email-and-alerts; u8-members-area |
| US8.6 | U8 | u8-members-area |
| US8.7 | U6 | u6-billing |
| US8.8 | U6; U1 | u6-billing; u1-accounts |
| US8.9 | U6; U2 | u6-billing; u2-design-foundation |
| US8.10 | U8; U4 | u8-members-area; u4-public-pages |
| US8.11 | U3; U8 | u3-parliament-analytics; u8-members-area |
| US8.12 | U7; U8 | u7-email-and-alerts; u8-members-area |
| US9.1 | U4 | u4-public-pages |
| US9.2 | U4 | u4-public-pages |
| US9.3 | U4 | u4-public-pages |

## Cross-cutting rows

- **US1.7** (performance and responsive layout) spans every page unit: U2 sets the shared rules, and U4 and U5 meet the Lighthouse targets on their pages.
- **US8.3, US8.4, US8.8, US8.9** span accounts, billing and the frame: sign-in state, access and error messages cross those units.
- **US8.5, US8.10, US8.11, US8.12:**
  - US8.5 splits between U7 (publishing and email) and U8 (members pages);
  - US8.10 splits between U4 (privacy page) and U8 (download and delete);
  - US8.11 splits between U3 (forecast formula) and U8 (members files and pages);
  - US8.12 splits between U7 (saving and alerting) and U8 (members pages).
- For US8.5 and US8.12, U7 builds and tests the logic. The acceptance a subscriber can see, in the members area, is checked in U8.

## What each unit contains, by area

- **U1:** session cookie and `session` function, then sign-in and callback, sign-out, expiry, then signals.
- **U2:** tokens and themes, i18n resources and detection, the frame, RTL, then text checks.
- **U3:** fixtures, then each figure (alignment, close votes, attendance, workload, forecasts), then the search index and matcher.
- **U4:** homepage, news list and articles, long pages and privacy, then Learn.
- **U5:** the framework, then the four new views, then migrating the existing dashboards.
- **U6:** plans and the Subscribe page, checkout, webhook and status, then the portal and messages.
- **U7:** Notifier, saved-search functions, nightly digests, then briefing publishing.
- **U8:** edge access check, nightly members files, members pages, then export and delete.

## Coverage verification

All 41 stories have at least one unit, and all eight units have rows: U1 3, U2 11, U3 6, U4 14, U5 9, U6 6, U7 2, U8 6.

## Sources

- `stories.md`, `unit-of-work.md`, `components.md`

## Assumptions & Open Questions

None.
