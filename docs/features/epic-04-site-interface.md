# Epic 04: Site interface and design

How the site looks and feels: the shared header and footer, the visual design, themes and accessibility. The current interface grew page by page; the planned redesign rebuilds it as one consistent, calmer design.

**Stories:** US-0401 to US-0404

**Status (2026-12-04):** 🚧 In progress (2 of 4 stories done; redesign in progress)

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

**US-0403: Interface redesign** 🚧 In progress

- **As a** visitor
- **in order to** understand parliament without wading through clutter
- **I would like to** use a redesigned interface where every element, from navigation to dashboards and articles, follows one clear and modern design
- **Epic:** 04 Site interface and design
- **Priority:** High
- **Complexity:** XL
- **Acceptance Criteria:**
  - [ ] Given two or three visual directions for the homepage, the news list and a dashboard, when the maintainer picks one, then that direction becomes the design for the whole site
  - [ ] Given the chosen direction, when it is built, then every page uses it and nothing of the old interface is kept for its own sake
  - [ ] Given any redesigned page, when the accessibility tests run, then it still meets WCAG 2.1 AA
  - [ ] Given any redesigned page, when I switch among the 14 interface languages, then labels are translated and Arabic and Hebrew read right to left
- **Notes:** Built with Anthropic's frontend-design skill. Directions are shown as a private page first. Starts after the language clean-up pull request is merged.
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
