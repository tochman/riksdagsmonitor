# Requirements Analysis: questions

Settled already, not asked again: Direction A, all pages in scope, Learn kept, subscription designed in Domain Design, one release, 14 interface languages, WCAG 2.1 AA, three-click paths (`intent-statement.md`, `scope-document.md`, `initiative-brief.md`).

## Q1. [Product manager] How strongly must members-only content be protected?

The site is static files today, so anything in a file can be read by anyone who finds its address.

A. Strictly: members-only content is never served to someone who is not a signed-in subscriber
B. Lightly: hidden behind sign-in in the page, but a determined visitor could still find it
C. By email only: the briefing goes out by email, and the site has no members-only pages
X. Other (please specify)

[Answer]: A

## Q2. [Product manager] Who can subscribe?

A. People in Sweden, paying in Swedish kronor
B. People anywhere in the EU, with VAT handled by the payment provider
C. Anyone worldwide
X. Other (please specify)

[Answer]: C

## Q3. [Product manager] How does the weekly briefing reach subscribers?

A. By email and in the members' area
B. Only in the members' area
C. Only by email
X. Other (please specify)

[Answer]: A

## Q4. [Product manager] Which new dashboard views should this release add? (select all that apply)

All built from the Citizen Intelligence Agency data the site already has.

A. How often each party votes with the government (as drawn on the canvas)
B. Closest votes of the session
C. Attendance by party and member
D. Committee workload and output
X. Other (please specify)

[Answer]: A, B, C, D

## Q5. [Product manager] Who writes the 13 non-English interface translations of the new texts?

A. AI drafts them; a native speaker checks each language before release
B. AI drafts them; they ship without a native check, and readers can report errors
C. Only English and Swedish are checked by a person; the other 12 ship as AI drafts
X. Other (please specify)

[Answer]: A

## Q6. [Product manager] What performance target should every redesigned page meet?

The site already enforces Lighthouse budgets in CI (`budget.json`).

A. Lighthouse performance and accessibility scores of at least 90 on mobile
B. Keep the existing budgets; no new score target
C. Accessibility 100, performance at least 90 on mobile
X. Other (please specify)

[Answer]: A
