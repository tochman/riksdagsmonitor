# User Stories Assessment: subscriber value review of each dashboard (US-0106)

## Decision

Execute.

## Rationale

The work is user-facing throughout: 14 dashboard pages and two new kinds of profile page, read by four distinct reader groups (journalists and editors, political analysts and public-affairs professionals, researchers and students, engaged citizens) under two access levels (free visitor, subscriber), plus the maintainer, who reviews and approves each dashboard (intent-statement; requirements.md, Intent analysis). Stories turn the requirement groups FR1 to FR7 into slices each reader can recognise and the maintainer can approve one at a time.

## Factors considered

- **Project type:** brownfield enhancement of an integrated static site with a shared dashboard framework (codekb `business-overview.md`, `component-inventory.md`).
- **User-facing scope:** every requirement group except FR7 changes what a reader sees.
- **Complexity signals:** two access levels with a partly free profile (FR6.3); honest-data rules that change what three dashboards show (FR2.1); a per-dashboard review loop decided with the maintainer (FR4.2, FR4.3).

## Where stories add the most value

- Slicing the work in the approved build order: shared building blocks, honest data, then each dashboard in hub order, then the profiles (initiative-brief).
- Giving each dashboard a story with acceptance criteria the quality engineer can test before its review.
- Making the free-versus-subscriber difference explicit per story, so the gate behaviour is tested from both sides.
