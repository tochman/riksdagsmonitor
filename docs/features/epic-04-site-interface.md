# Epic 04: Site interface and design

How the site looks and feels: the shared header and footer, the visual design, themes and accessibility. The current interface grew page by page; the planned redesign rebuilds it as one consistent, calmer design.

**Stories:** US-0401 to US-0405

**Status (2026-12-08):** 🚧 In progress (4 of 5 stories done; the design overhaul US-0405 was built and approved on 2026-12-08)

---

**US-0401: Shared header and footer** ✅ Done, Released in v0.9.0

- **As a** visitor
- **in order to** find my way around every page the same way
- **I would like to** see the same header, navigation, breadcrumb and footer on every page
- **Epic:** 04 Site interface and design
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given any page built by `scripts/render-lib/chrome/`, when it renders, then it carries the shared skip link, header, navigation and footer
- **Notes:** The redesign (US-0403) replaces this chrome.
- **Dependencies:** None.

**US-0402: Accessibility and dark/light theme** ✅ Done, Released in v0.7.1

- **As a** visitor using a screen reader, keyboard or my own colour preference
- **in order to** use the site comfortably
- **I would like to** have pages that meet WCAG 2.1 AA and a theme switch between dark and light
- **Epic:** 04 Site interface and design
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given any page, when the accessibility tests run, then it meets WCAG 2.1 AA with at least 4.5:1 text contrast
  - [x] Given the theme switch, when I press it, then the page changes theme and remembers my choice
- **Notes:** Accessibility is checked in Cypress (`accessibility.cy.js`) and Lighthouse CI.
- **Dependencies:** None.

**US-0403: Interface redesign** ✅ Done

- **As a** visitor
- **in order to** understand parliament without wading through clutter
- **I would like to** use a redesigned interface where every element, from navigation to dashboards and articles, follows one clear and modern design
- **Epic:** 04 Site interface and design
- **Priority:** High
- **Complexity:** XL
- **Acceptance Criteria:**
  - [x] Given two or three visual directions for the homepage, the news list and a dashboard, when the maintainer picks one, then that direction becomes the design for the whole site
  - [ ] Given the chosen direction, when it is built, then every page uses it and nothing of the old interface is kept for its own sake
  - [x] Given any redesigned page, when the accessibility tests run, then it still meets WCAG 2.1 AA
  - [x] Given any redesigned page, when I switch among the 14 interface languages, then labels are translated and Arabic and Hebrew read right to left
- **Notes:** Built with Anthropic's frontend-design skill. Directions are shown as a private page first. Starts after the language clean-up pull request is merged. Built and approved on 2026-12-06 (AI-DLC intent `261204-persona-ui-redesign`): accounts, subscriptions, alerts, briefings and the members' area came with it. The second criterion is not met yet: page bodies still differ from the Direction A mockups, which US-0405 fixes. Twelve of the 14 interface languages are AI drafts awaiting native checks.
- **Later change (2026-12-18):** the homepage seat chart no longer stops the build when the seat data adds up to more than the Riksdag's 349 seats. It draws the data as given and the build log warns, naming the excess. The maintainer chose this so the CIA refresh of 2026-12-18 could be published; that export counts two members on leave as active, 351 seats in all (reported as Hack23/cia#9140).
- **Dependencies:** US-0503, US-0504.

**US-0404: Neutral, explanatory tone for three audiences** 📋 Planned

- **As a** citizen, journalist or teacher
- **in order to** trust and use what I read
- **I would like to** read a calmer site with fewer, deeper articles written for citizens and voters, journalists and researchers, and teachers and students
- **Epic:** 04 Site interface and design
- **Priority:** Medium
- **Complexity:** L
- **Acceptance Criteria:**
  - [ ] Given the site's texts, when they are rewritten, then they explain instead of using the "political intelligence" framing
  - [ ] Given each of the three audiences, when they reach the homepage, then a clear path leads them to what they need
- **Notes:** Described under "Where it is going" in `README.md`.
- **Dependencies:** US-0403.

**US-0405: Professional design overhaul matching Direction A** ✅ Done

- **As a** visitor
- **in order to** trust the site at first sight
- **I would like to** see pages with a polished, professional design that matches the chosen Direction A mockups closely
- **Epic:** 04 Site interface and design
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the homepage, when it loads, then its top section matches the Direction A mockup, and the old banner image and gradient hero are gone
  - [x] Given any page with cards, when it loads, then the cards share one size system, spacing and alignment on a common grid
  - [x] Given any page with a repeating background, when it is viewed at any width, then the background shows no visible seams or misalignment where it repeats
  - [ ] Given any page, when it loads at 360 px and 1600 px, then every section (hero, cards, bands) shares one content width and edges, and cards in a row start at the same top with their headings on one line
  - [x] Given any page body, when it renders, then headings use Source Serif 4 without hyphenation, body text uses Public Sans, and no old `styles.css` rule (list bullets, hero gradient, section numbers) shows through
  - [ ] Given the Direction A canvas pages (`A-*.dc.html`), when each redesigned page is compared side by side, then the header, footer, type, colours and layout match, and every difference is listed and agreed by the maintainer
- **Notes:** Raised by the maintainer on 2026-12-05 during US-0403 (persona UI redesign intent). They called it "the overall feel": the hero image differs from the mockup, the cards are not consistent and well aligned, the background does not line up where it repeats, and the site "needs an overhaul and a professional design". Also covers the U2 frame differences: the header tagline and footer language row were removed, and the dark-mode Subscribe colour differs. Their screenshot of the Swedish homepage (2026-12-05) shows the problems:
  - the green background stops in a hard line under the hero;
  - the two cards are inset about 24 px from the hero's edges, start 32 px apart vertically, and have unequal widths;
  - old green list bullets show in the seat list and the search hints;
  - the hero heading is a heavy rounded sans and is hyphenated;
  - the section numbers are almost invisible;
  - the hemicycle is cut off and its "349" label is tiny.

  Those come from U4's homepage body, which passed its review without a side-by-side check against the mockup. Deferred until the redesign intent is finished.

  Built and approved on 2026-12-08 (AI-DLC intent `261206-design-overhaul`, units U1–U9). Two criteria are not met yet: three layout gaps are open (news-list section width, article sources grid, hub key-figures grid), and 25 side-by-side differences in `tests/design-foundation/side-by-side.json` wait for the maintainer to agree or reject. Lighthouse mobile performance is 93–100 on 15 of 16 sampled pages; `political-intelligence.html` (82, 80 before) is accepted as an existing problem for its own story. The AI-drafted texts in 13 languages need the maintainer's approval before release.
- **Dependencies:** US-0403.
