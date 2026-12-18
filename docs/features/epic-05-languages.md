# Epic 05: Languages and translation

Which languages the site speaks and how. Until December 2026 every page and article was copied into 14 languages. Now articles are written in English and Swedish only, and the interface is translated in the browser with i18next into the same 14 languages, keeping the original maintainer's aim of reaching readers in many languages.

**Stories:** US-0501 to US-0508

**Status (2026-12-15):** 🚧 In progress (4 of 8 stories done, 2 in progress; US-0505 and US-0506 planned)

---

**US-0501: Pages and articles in 14 languages** ✅ Done, Released in v0.0.1

- **As a** reader outside Sweden
- **in order to** follow Swedish politics in my own language
- **I would like to** read the site in English, Swedish, Danish, Norwegian, Finnish, German, French, Spanish, Dutch, Arabic, Hebrew, Japanese, Korean or Chinese
- **Epic:** 05 Languages and translation
- **Priority:** Medium
- **Complexity:** XL
- **Acceptance Criteria:**
  - [x] Given a page, when it was built, then a copy existed for each of the 14 languages with `hreflang` links between them
  - [x] Given an article, when the translation workflow ran, then it was translated into the 12 other languages
- **Notes:** Replaced by US-0502 to US-0504: one page per address, translated in the browser.
- **Dependencies:** None.

**US-0502: Remove copies in other languages** ✅ Done

- **As a** maintainer
- **in order to** keep the repository and the build small and maintainable
- **I would like to** remove the page copies and article translations in the 12 languages other than English and Swedish
- **Epic:** 05 Languages and translation
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the repository, when the clean-up is merged, then no page or article file exists in the 12 other languages and every English and Swedish article remains
  - [x] Given the build, when it runs, then it generates content in English and Swedish only
  - [x] Given any built page, when its links are checked, then none points at a removed file
- **Notes:** Merged on 2026-12-04 in PR #2. Branch `chore/drop-non-en-sv-languages`. The homepage, dashboards, politician dashboard and news list also lose their `_sv` copies, since each exists once (US-0503).
- **Dependencies:** None.

**US-0503: Interface translated in the browser** ✅ Done

- **As a** reader
- **in order to** use the site in my language without separate pages per language
- **I would like to** see the interface translated into my language from one page per address
- **Epic:** 05 Languages and translation
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given a visitor, when a page loads, then the language comes from `?lang=`, then the saved choice, then the browser language, then English
  - [x] Given a chosen language, when the page renders, then its labels, header and footer are translated with i18next and untranslated English never flashes on screen
  - [x] Given Arabic or Hebrew, when the page renders, then it reads right to left
  - [x] Given search engines, when they read a page, then `hreflang` links point at the `?lang=` address for all 14 languages
- **Notes:** Translations live in `src/browser/i18n/locales/`. Most strings were reused from the old pages.
- **Dependencies:** US-0502.

**US-0504: Language picker and news filtered by language** ✅ Done

- **As a** reader
- **in order to** switch language and find news I can read
- **I would like to** pick a language in the header and see only the news in that language, or a clear message when there is none
- **Epic:** 05 Languages and translation
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the header, when I pick a language, then the page reloads in that language and remembers my choice
  - [x] Given an article, when I pick a language it exists in, then I land on that version; otherwise I land on the news list in that language
  - [x] Given the news list in English or Swedish, when it loads, then it shows only articles in that language
  - [x] Given the news list in any of the other 12 languages, when it loads, then it shows a translated empty state with links to the English and Swedish articles
- **Notes:** Old articles in other languages are not restored.
- **Dependencies:** US-0503.

**US-0505: Redirect removed language addresses** 📋 Planned

- **As a** visitor following an old link or search result
- **in order to** not hit a dead page
- **I would like to** be sent to the English page when I open a removed language address
- **Epic:** 05 Languages and translation
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given an old address such as `/index_de.html` or `/news/<article>-de.html`, when I open it on riksdagsmonitor.com, then I am redirected permanently to the English page
- **Notes:** Needs a CloudFront function or redirect rules, which live outside this repository. Must be in place before the next production deploy after US-0502.
- **Dependencies:** US-0502.

**US-0506: Native-speaker review of new strings** 📋 Planned

- **As a** reader of one of the 12 other languages
- **in order to** read natural text
- **I would like to** have the newly written interface strings checked by native speakers
- **Epic:** 05 Languages and translation
- **Priority:** Low
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given the language picker label and the news empty-state strings, when a native speaker has reviewed them, then corrections are in the locale files
  - [ ] Given the dashboard and member-profile texts written for US-0106, when a native speaker of each of the 12 languages has reviewed them, then corrections are in the locale files
- **Notes:** The picker and empty-state strings were translated during US-0503 and US-0504. The dashboard and profile texts were drafted in the 12 languages during US-0106 (English and Swedish are final); the maintainer added them to this story on 2026-12-11. All other strings were reused from earlier human-reviewed pages.
- **Dependencies:** US-0504, US-0106.

**US-0507: Retire the article translation workflows** 🚧 In progress

- **As a** maintainer
- **in order to** keep CI free of jobs that no longer apply
- **I would like to** remove or narrow the workflows and validators that translate or check articles in the 12 other languages
- **Epic:** 05 Languages and translation
- **Priority:** Low
- **Complexity:** S
- **Acceptance Criteria:**
  - [ ] Given `news-translate` and the translation validation workflows, when they are retired or narrowed, then no workflow produces or checks articles outside English and Swedish
- **Notes:** Workflow changes follow the ISMS change rules. On 2026-12-11 the maintainer had the translation check (`translation-validation.yml`, `scripts/validate-translations.ts`) narrowed to the one homepage and English and Swedish articles, on PR #4; `news-translate` and the other translation workflows are still to do.
- **Dependencies:** US-0502.

**US-0508: Whole article in Swedish** 🚧 In progress

- **As a** Swedish reader
- **in order to** read the whole analysis in my own language
- **I would like to** get the full article translated into Swedish, not just the summary at the top
- **Epic:** 05 Languages and translation
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given an English article, when the translate step runs, then a script sends it to Claude Sonnet 5.5 in a direct API call, with no agent loop, and writes `article.sv.md` with the whole article in Swedish
  - [ ] Given `article.sv.md`, when the articles are rendered, then the Swedish page is Swedish throughout, without the note that the rest is in English
  - [ ] Given a translation, when the validator runs, then its headings, links, document references and figures match the English source
  - [ ] Given the translate step, when it runs, then it writes English and Swedish only
- **Notes:** Decided on 2026-12-14. Today the Swedish page shows only the translated executive brief and an English body (`render-articles.ts` passes no localized article). Replaces `news-translate`, which writes 13 languages of which 11 are never shown (US-0507). Estimated cost under $1 per article. Since 2026-12-17 the translator gets the original sentences of the documents that the article quotes before all others: in two election runs the quoted sentence had fallen off the end of the list, and the Swedish text quoted another one. The published article was corrected. The check still cannot tell whether a sentence from the list is the right one, so a person must compare the quotations.
- **Dependencies:** US-0507, US-0206.
