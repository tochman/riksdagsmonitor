# Units Generation Questions: US-0405 design overhaul

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- Upstream: `components.md` (components), `decisions.md` (decisions), `requirements.md` (requirements), `stories.md` (stories).
- Approval & Handoff Q4 C: everything ships in one pull request at the end. Scope Definition Q4 A: foundations first.

## Q1. [Architect] How should the work be split into units?

A. By build area (about 8 units): foundation and theme; header and footer; homepage; news and articles, including the 560 older pages; dashboards and the hub; the subscriber gate; Learn, Subscribe, sign-in and account; privacy, open data and the other static pages; plus a final conformance and Lighthouse unit
B. One unit per component (10 units)
C. A few large units (3–4): foundation, all pages, gate, proof
D. No preference
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Once the foundation is done, may independent units be built at the same time?

A. Yes: units with no dependency between them may be built in parallel
B. No: strictly one unit after another
C. No preference
X. Other (please specify)

[Answer]: A

## Q3. [Architect] Should the subscriber gate be its own unit, separate from the dashboard page redesign?

A. Yes: the gate (access list, status mapping and cache, notices) is its own unit that depends on the dashboard pages
B. No: one unit for dashboards, the hub and the gate together
C. No preference
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How are the units deployed?

A. As decided at Approval & Handoff: all units land in one pull request at the end, and the maintainer deploys it as one release
B. Each unit in its own pull request after all
C. No preference
X. Other (please specify)

[Answer]: A
