# Unit Test Instructions: U2 u2-design-foundation

## Command

```
npx vitest run tests/design-foundation tests/chrome-harmonisation.test.js tests/chrome-decomposition.test.ts tests/chrome-i18n-hero.test.ts tests/render-lib.test.ts tests/theme-toggle.test.js tests/theme-init-ssot.test.ts tests/browser-i18n.test.ts tests/no-external-cdn.test.ts
```

Run it from the project root. It needs no setup beyond `npm ci`. The text-check tests use fixture locale and record files written to a temporary directory, and the session tests stub `fetch`. The existing chrome, theme and i18n test files are in the command because this unit changes the behaviour they check. If Step 9 retires one of them (`theme-toggle.test.js` goes when the old toggle is deleted), its replacement in `tests/design-foundation/` takes its place and the file is dropped from this command.

## Frontend behaviour (Cypress)

```
npm run build
```

```
npx start-server-and-test 'npx vite preview --port 4173' http://localhost:4173 'npx cypress run --spec cypress/e2e/frame.cy.js'
```

The build runs the full prebuild chain (over 15 minutes). If `start-server-and-test` is not installed, start `npx vite preview --port 4173` in one terminal and run `npx cypress run --spec cypress/e2e/frame.cy.js` in another.

## Separate checks

- `npx tsc -p tsconfig.browser.json --noEmit`
- `npx tsc -p tsconfig.scripts.json --noEmit`
- `npx eslint styles src/browser/frame src/browser/i18n scripts/interface-text scripts/check-interface-text.ts scripts/copy-vendor-fonts.ts scripts/render-lib/chrome scripts/normalize-static-html-chrome tests/design-foundation`
- `npm run check:interface-text` (build mode, expected to pass)
- `npm run check:interface-text -- --release` (expected to fail until native checks and approvals are recorded; record what it names)

## Expected tests

| File | Tests (about) | What it covers |
|---|---|---|
| `tokens.test.ts` | 5 | every frame token in light and dark; no raw colours in frame CSS (AC1.3.2) |
| `contrast.test.ts` | 6 | text 4.5:1, borders and focus 3:1, light and dark (AC1.3.3, AC1.6.3, AC1.2.2) |
| `languages.test.ts` | 6 | `?lang=` wins, Arabic browser, unoffered language, 14 native names, RTL (AC1.4.1, AC1.4.3, AC1.4.4, AC1.5.1) |
| `current-section.test.ts` | 5 | news, dashboards, learn and other paths (AC1.1.2) |
| `interface-text-records.test.ts` | 5 | record files parse; malformed entries named |
| `interface-text-checks.test.ts` | 8 | parity, sentence case, jargon, approvals, native checks (AC7.1.1–AC7.1.3, AC7.2.1–AC7.2.3) |
| `frame-locales.test.ts` | 3 | every `frame` key in 14 languages; English and Swedish pass the checks |
| `header.test.ts` | 7 | order, skip link, name `dir="ltr"`, `aria-current`, Subscribe (AC1.1.1, AC1.1.2, AC1.2.1, AC1.5.2) |
| `footer.test.ts` | 3 | same links on every page type (AC1.1.3) |
| `normalize-frame.test.ts` | 4 | main id added or kept; skip link points at it |
| `theme-init.test.ts` | 4 | light without a saved choice, saved dark wins (AC1.6.1) |
| `theme-switch.test.ts` | 5 | dark on, `aria-pressed`, saved, back to light, storage failure (AC1.6.2) |
| `session-state.test.ts` | 7 | signed in, signed out, 500, network error, timeout, email never shown (AC8.3.2, AC8.9.2) |
| `check-interface-text-cli.test.ts` | 5 | build and release modes, exit codes, named keys and languages |
| `cypress/e2e/frame.cy.js` | 9 | frame contents, skip link, 44 px, no sideways scroll, axe, dark theme, Arabic RTL, long labels, fonts |

## Coverage

The project floor (lines 80 / statements 80 / functions 70 / branches 70) is checked on the full suite by Build and Test. This unit targets at least 90% lines and 80% branches on `src/browser/frame/**`, `scripts/interface-text/**` and `scripts/render-lib/chrome/{header,footer}.ts`.

## Mocking and test data

- `fetch` is stubbed per test for `/api/session`; fake timers drive the 3-second timeout.
- `localStorage` is the happy-dom one, replaced by a throwing stub for the storage-failure test.
- Locale and record fixtures live in `tests/fixtures/design-foundation/`; the CLI test copies them to a temporary directory.
- Contrast is calculated from the values parsed out of `styles/foundation/tokens.css`, so a token change is checked automatically.
