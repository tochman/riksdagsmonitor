# User Stories: US-0405 design overhaul

The stories are grouped by persona [Q2], with one story per area of the site [Q3]: US1 for the visitor, US2 for the maintainer (`personas.md`). Each traces to `requirements.md` (requirements) by its FR and NFR IDs.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [Q1]–[Q3] `user-stories-questions.md` in this folder.

## US1 Visitor

### US1.1 A consistent page everywhere

As a visitor, I want every page to use the same type, width and background, so that the site feels like one trustworthy publication.

- **Priority:** Must Have
- **Traces:** FR1, FR1.1, FR1.2, FR1.4, FR1.6
- **Depends on:** none
- **AC1.1.1** Given any public page at 360 px or 1600 px wide, when it loads, then headings use Source Serif 4 without hyphenation and body text uses Public Sans.
- **AC1.1.2** Given any public page, when I compare two sections at 360 px or at 1600 px, then they share the same left and right edges.
- **AC1.1.3** Given any public page in the light theme, when it loads, then the ground is white with ink #15191f and civic blue #1f45b5 for links and actions, and no join between sections is visible.

### US1.2 No leftovers from the old design

As a visitor, I want the old decorations gone, so that pages look finished and calm.

- **Priority:** Must Have
- **Traces:** FR1.5
- **Depends on:** US1.1
- **AC1.2.1** Given any public page, when it loads, then no "01"-style number appears before a heading and no ▸ marker appears before a list item.
- **AC1.2.2** Given any public page, when it loads, then no rounded translucent section panel, hero gradient or banner image is shown.
- **AC1.2.3** Given any public page in either theme, when it loads, then no scan-line or hex-pattern background is shown.

### US1.3 Cards that line up

As a visitor, I want every set of cards to line up the same way, so that I can scan a page quickly.

- **Priority:** Must Have
- **Traces:** FR1.3
- **Depends on:** US1.1
- **AC1.3.1** Given any page with cards, when it loads at 360 px or 1600 px, then all its card groups use the same grid columns and gap.
- **AC1.3.2** Given a card with long text in German, when it loads, then its text wraps inside the card and the grid stays aligned.

### US1.4 A header that tells me where I am

As a visitor, I want a clear header with the site's tagline in my language, so that I know at once what the site is.

- **Priority:** Must Have
- **Traces:** FR2, FR2.1, FR2.4
- **Depends on:** US1.1
- **AC1.4.1** Given my interface language is any of the 14, when a page loads, then the header shows "Sweden's parliament, explained. Open source." in that language under the site name.
- **AC1.4.2** Given the dark theme, when the header loads, then the Subscribe button uses the mockup's dark colour with contrast of at least 4.5:1.
- **AC1.4.3** Given the interface is in Arabic or Hebrew, when the header loads, then it is laid out right to left.

### US1.5 Find my language in the footer

As a visitor, I want every language listed in the footer by its own name, so that I can switch even if I can't read the current one.

- **Priority:** Must Have
- **Traces:** FR2.3
- **Depends on:** US1.4
- **AC1.5.1** Given any public page, when I reach the footer, then I see the 14 languages by their own names, each a link marked with its language.
- **AC1.5.2** Given I pick a language for a page that exists only in English and Swedish, when the link opens, then I land on a page in that interface language and nothing breaks.

### US1.6 The front door

As a visitor, I want the homepage to look like the Direction A mockup, so that my first impression is a serious, modern publication.

- **Priority:** Must Have
- **Traces:** FR3.1
- **Depends on:** US1.1, US1.3, US1.4
- **AC1.6.1** Given the homepage, when it loads, then its top section matches the mockup, with no banner image or gradient hero.
- **AC1.6.2** Given the homepage, when it loads, then the cards, seat list and hemicycle match the mockup at 360 px and 1600 px.

### US1.7 News I can read

As a visitor, I want the news list and every article, old or new, to look the same and match the mockups, so that reading is comfortable wherever I land.

- **Priority:** Must Have
- **Traces:** FR3.2, FR2.5
- **Depends on:** US1.1, US1.4
- **AC1.7.1** Given the news list, when it loads, then it matches its mockup.
- **AC1.7.2** Given any article, when it loads, then it uses one reading column with the vote table as drawn in the article mockup.
- **AC1.7.3** Given a news page published from February to early April 2026, when it loads, then it shows the shared header and footer and the Direction A look like a newer page.

### US1.8 Dashboards that look like the rest

As a visitor, I want the dashboard hub and every dashboard to match their mockups, so that the data feels part of the same site.

- **Priority:** Must Have
- **Traces:** FR3.3
- **Depends on:** US1.1, US1.3, US1.4
- **AC1.8.1** Given the dashboard hub, when it loads, then it lists the dashboards in a ruled table as in its mockup.
- **AC1.8.2** Given any dashboard, when it loads, then it matches the dashboard mockup, and its charts, filters and CSV downloads work as before.

### US1.9 Learn, Subscribe, sign in and my account

As a visitor, I want Learn, Subscribe, sign-in, my account and the members' area to match their mockups, so that everything I do on the site feels consistent.

- **Priority:** Must Have
- **Traces:** FR3.4, FR3.5
- **Depends on:** US1.1, US1.4
- **AC1.9.1** Given Learn or Subscribe, when it loads, then it matches its mockup.
- **AC1.9.2** Given sign-in, when I enter an address without "@", then the error shows as in the sign-in mockup, and sign-in still works as before.
- **AC1.9.3** Given I am signed in, when I open my account or the members' area, then it matches its mockup, and download and delete still work as before.

### US1.10 Privacy, open data and the other pages

As a visitor, I want privacy, open data, the politician dashboard, the political-intelligence pages and the sitemap pages to look like the rest of the site, so that no page feels abandoned.

- **Priority:** Must Have
- **Traces:** FR3.6, FR3.7
- **Depends on:** US1.1, US1.4
- **AC1.10.1** Given privacy or open data, when it loads, then it matches its mockup, with the contents list and ruled tables.
- **AC1.10.2** Given the politician dashboard, a political-intelligence page or a sitemap page, when it loads, then it has the shared header and footer and passes the US1.1 to US1.3 checks.

### US1.11 Light or dark, my choice

As a visitor, I want the site's theme switch to decide light or dark, so that the page looks the way I chose.

- **Priority:** Must Have
- **Traces:** FR4, FR4.1, FR4.2, FR4.3
- **Depends on:** US1.1
- **AC1.11.1** Given I have not chosen a theme, when a page loads, then it starts in my computer's light or dark setting.
- **AC1.11.2** Given my computer is set to dark and the site's switch is set to light, when a page loads, then it looks exactly as in light mode.
- **AC1.11.3** Given either theme, when a page loads, then no patterned background shows and text contrast is at least 4.5:1.

### US1.12 Everything still works

As a visitor, I want sign-in, alerts, billing, dashboards and data downloads to work as before, so that the new look costs me nothing.

- **Priority:** Must Have
- **Traces:** FR5, FR5.1, NFR2
- **Depends on:** none
- **AC1.12.1** Given the restyled site, when the existing Cypress specs for the homepage, dashboards, news, sign-in and account run, then they pass, with only deliberate markup updates.
- **AC1.12.2** Given any page, when I use only the keyboard, then focus is always visible and every action is reachable.

## US2 Maintainer

### US2.1 Proof the design holds

As the maintainer, I want automated tests that fail when the old styles or wrong fonts, widths or patterns come back, so that the design can't silently regress.

- **Priority:** Must Have
- **Traces:** NFR4, NFR5
- **Depends on:** none (written first, before each change)
- **AC2.1.1** Given each kind of page (homepage, news list, article, older article, dashboard hub, dashboard, politician dashboard, political-intelligence, sitemap, Learn, Subscribe, sign-in, account, members, privacy, open data), when the tests run at 360 px and 1600 px, then they check fonts, edges, card grid, no old decorations and the theme rule.
- **AC2.1.2** Given a change, when its test is first written, then it fails before the change and passes after it.
- **AC2.1.3** Given the whole suite, when it runs, then unit coverage stays at or above 80/80/70/70, and tests that pin today's header and footer are updated on purpose, not deleted.

### US2.2 Side-by-side approval

As the maintainer, I want each page set beside its mockup, with every difference listed, so that I can approve or reject each one.

- **Priority:** Must Have
- **Traces:** FR3, FR3.8
- **Depends on:** US1.6 to US1.10
- **AC2.2.1** Given a finished page area, when it is ready for review, then I get a list of its remaining differences from the mockup, each to agree or reject.
- **AC2.2.2** Given the points carried from Rough Mockups (phone tables, dark mode, account states, open data placeholders, free/subscriber split), when Refined Mockups is done, then each is settled before its page is built.

### US2.3 Lighthouse on every page

As the maintainer, I want Lighthouse scores for every page before and after, so that I know the new look didn't make the site slower or less accessible.

- **Priority:** Must Have
- **Traces:** NFR1, NFR6
- **Depends on:** none (baseline first)
- **AC2.3.1** Given the built site before work starts, when the Lighthouse batch runs, then every HTML page's mobile performance and accessibility scores are recorded.
- **AC2.3.2** Given the finished site, when the batch runs again, then every page scores 90 or more, and any page below is listed for my decision.
- **AC2.3.3** Given the finished site, when the CSS per page is measured, then it is no larger than the baseline and no new font family or third-party CSS has been added.

### US2.4 Translations I can sign off

As the maintainer, I want every new interface text drafted in all 14 languages and checked, so that I only add my approval records before the release.

- **Priority:** Must Have
- **Traces:** FR2.2, NFR3
- **Depends on:** US1.4, US1.5
- **AC2.4.1** Given any of the 14 languages, when the tests run, then they fail if the tagline or any new interface text is missing in that language.
- **AC2.4.2** Given the release is near, when I add the approval and native-check records in `i18n/`, then the interface-text check passes.

## Dependencies

```mermaid
flowchart LR
  US2_1[US2.1 Proof] --> US1_1[US1.1 Consistent page]
  US2_3[US2.3 Lighthouse baseline] --> US1_1
  US1_1 --> US1_2[US1.2 No leftovers]
  US1_1 --> US1_3[US1.3 Cards]
  US1_1 --> US1_4[US1.4 Header]
  US1_1 --> US1_11[US1.11 Theme]
  US1_4 --> US1_5[US1.5 Footer languages]
  US1_4 --> US2_4[US2.4 Translations]
  US1_3 --> US1_6[US1.6 Homepage]
  US1_4 --> US1_6
  US1_4 --> US1_7[US1.7 News]
  US1_4 --> US1_8[US1.8 Dashboards]
  US1_4 --> US1_9[US1.9 Learn, account]
  US1_4 --> US1_10[US1.10 Other pages]
  US1_6 --> US2_2[US2.2 Side by side]
  US1_10 --> US2_2
```

Text version: the proof tests and the Lighthouse baseline come first. Then the shared page (US1.1), which the old-styles removal, cards, header and theme build on. The header leads to the footer languages, translations and every page area. The side-by-side approval closes each area.

## INVEST Notes

- **Independent:** each page-area story can be built and checked on its own once US1.1 and US1.4 exist.
- **Testable:** every acceptance criterion has a pass/fail form, except the mockup match, which is the maintainer's judgement through US2.2.
- **Small:** the largest are US1.7 (all news pages, mostly generated) and US1.8 (14 dashboards). Both repeat one template change.

## Assumptions & Open Questions

None.
