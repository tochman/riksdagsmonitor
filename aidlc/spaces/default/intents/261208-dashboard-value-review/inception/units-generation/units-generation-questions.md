# Units Generation Plan and Questions: subscriber value review of each dashboard (US-0106)

## Decomposition plan

- **Inputs:** `inception/domain-design/components.md` (seven components), `decisions.md` (ADR-001 to ADR-007), `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md` (16 story groups in build order).
- **Settled already, not asked:**
  - Everything ships in the one static site, through the maintainer's existing deploy, so every unit is embedded in that site.
  - No walking skeleton (`team.md`: off).
  - Reviews go one dashboard at a time (FR4.3), and one builder runs at a time (the maintainer's standing preference).
  - Which unit is built first is Delivery Planning's call, not this stage's.
- **How dependencies are drawn:** a unit depends on another when its code or tests need that unit's code. Units that would edit the same older chart module also get an edge, so they never change one file in two copies at once.

## Q1. [Architect] Unit boundaries and size

The stories are already grouped in build order: shared building blocks (US1.1–US1.6), honest data (US2.1), then one group per dashboard, with the member profile inside Politician and the minister profile inside Ministers.

A. One unit per story group, with the shared group split in two: the dashboard framework parts (US1.1–US1.4, US1.6) and the profile foundation (US1.5: page generator, profile view, profile index). 17 units. Each dashboard review is one unit. (Recommended: each unit is one approval, and the profile foundation is ready before the two dashboards that need it.)
B. Exactly one unit per story group: 16 units, with the shared group as one larger unit
C. Coarser: shared parts, honest data, the four free dashboards as one unit, then one unit per subscriber dashboard (13 units)
X. Other (please specify)

[Answer]: A
