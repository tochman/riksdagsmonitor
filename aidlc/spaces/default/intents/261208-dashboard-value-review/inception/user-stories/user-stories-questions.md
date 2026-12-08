# User Stories Plan and Questions: subscriber value review of each dashboard (US-0106)

## Story plan

- **Personas:** built from the four reader groups in the intent statement, split by access level where it matters (free visitor, subscriber), plus the maintainer as the reviewer who approves each dashboard.
- **Story format:** "As a [persona], I want [goal], so that [benefit]", INVEST, with Given/When/Then acceptance criteria and IDs `US{group}.{seq}` / `AC{group}.{seq}.{n}`.
- **Prioritisation:** MoSCoW from requirements.md; the MVP line is set later in Delivery Planning.
- **Source:** `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR7) and the approved boards.

## Q1. [Product owner] How the stories are grouped

Requirements.md groups the work by building blocks, honest data, free dashboards, subscriber dashboards, "More charts", profiles and review. The approved build order is shared parts first, then the 14 dashboards in hub order, with each profile built in its dashboard's review. How should the stories be grouped?

A. In build order: shared building blocks, honest data, then one group per dashboard in hub order (the member profile inside Politician, the minister profile inside Ministers)
B. By reader: what a free visitor gets, what a subscriber gets, what the maintainer needs
C. By checklist part across all dashboards: summary, key figures, comparisons, drill-down, profiles
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] How big each dashboard's story is

Each subscriber dashboard gets a summary, key figures, a comparison, a drill-down and its moved "More charts"; each free dashboard gets the interface fixes.

A. One story per dashboard covering all of its checklist parts, approved as a whole in its review
B. One story per checklist part per dashboard (about 45 stories)
C. One story per dashboard, with its drill-down and its "More charts" as separate stories
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Pass criteria for each subscriber dashboard

The requirements leave each subscriber dashboard's pass criteria to its review (accepted review finding R-07). Stories can still carry a common rule now.

A. Give every subscriber dashboard story the same baseline criteria now (summary present, three or four key figures with the data date and citation, a comparison, a working drill-down, chart states), with dashboard-specific criteria added in its review
B. Keep each subscriber dashboard story's criteria open until its review
X. Other (please specify)

[Answer]: B

## Q4. [Product owner] Personas

The intent statement names four reader groups. How many personas should the stories be written for?

A. Four reader personas (journalist or editor, analyst or public-affairs professional, researcher or student, engaged citizen) plus the maintainer
B. Two reader personas (professional user, citizen) plus the maintainer
C. One subscriber persona, one free visitor persona and the maintainer
X. Other (please specify)

[Answer]: A
