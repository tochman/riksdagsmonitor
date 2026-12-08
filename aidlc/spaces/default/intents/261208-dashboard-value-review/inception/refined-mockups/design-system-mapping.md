# Design system mapping (US-0106)

Each value on the refined boards maps to an existing Direction A token in `styles/foundation/tokens.css`. Four new tokens are needed; nothing else is new. Square corners (`--rm-radius: 0`), Source Serif 4 headings and Public Sans text throughout.

## Colour

| Board use | Light value | Token | Dark value |
|---|---|---|---|
| Page ground | #ffffff | `--rm-color-ground` | #15191f |
| Text, bars (main series) | #15191f | `--rm-color-ink` | #eef0f3 |
| Secondary text, notes | #3d4654 | `--rm-color-secondary` | #c3cad4 |
| Labels, "Data as of" | #4a5361 | `--rm-color-label` | #aab3bf |
| Links, picked bar, panel top rule | #1f45b5 | `--rm-color-link` / `--rm-color-accent` | #8fb0ff |
| Link hover | #15318a | `--rm-color-link-hover` | (dark hover token) |
| Drill-down panel and summary ground | #eef1f6 | `--rm-color-band` | #1c222b |
| Rules between items | #d9dde3 | `--rm-color-rule` | #353c47 |
| Button and Copy borders | #858e9b | `--rm-color-input-border` | #6b7482 |
| Subscribe and Try again buttons | #1f45b5 on #fff | `--rm-color-subscribe` / `--rm-color-on-subscribe` | #8fb0ff on #15191f |
| Focus ring | #1f45b5, 3 px | `--rm-color-focus` | #8fb0ff |
| Failed state | #a4161a on #fbeeee | `--rm-color-error` / `--rm-color-error-ground` | #ff8a8a on #2e1a1c |
| Locked view note | #eef2fb | `--rm-color-info-ground` | #1b2333 |

### New tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--rm-color-placeholder` | #dfe3ea | #2a313b | Loading bars and lines |
| `--rm-color-compare` | #858e9b at 4 px | #6b7482 | Thin comparison bar or column (2021, last term, usual) |
| `--rm-party-<letter>` | per party | same | Profile initials ground, one per party, replacing the per-module copies in `party-dashboard.ts`, `risk-dashboard.ts` and `election-cycle.ts` |
| `--rm-party-<letter>-ink` | #ffffff or #15191f | same | Initials text, chosen per party for 4.5:1 |

The party colours already differ across modules (for example `#E8112D` and `#E8112d` for S). One shared set removes the drift (requirements FR5.1). Party colour is never the only cue: the party name or letter is always in the text.

## Type

| Board use | Font | Size | Weight |
|---|---|---|---|
| Dashboard and profile name (`h1`) | `--rm-font-heading` | 44 px (32 px phone) | 600 |
| Finding heading over the chart (`h2`) | `--rm-font-heading` | 26 px (22 px phone) | 600 |
| Key figure value | `--rm-font-heading` | 36 px | 600 |
| Body, summary | `--rm-font-text` | 17 px | 400 |
| Notes, labels, "Data as of" | `--rm-font-text` | 14–15 px | 400–600 |
| Arabic text | Noto Sans Arabic, headings Noto Naskh Arabic | same sizes | same |

Arabic fonts are new to the site; they load only on Arabic and Hebrew pages (Hebrew uses the site's existing system stack).

## Space and layout

| Board use | Token |
|---|---|
| Between sections | `--rm-space-7` (3 rem) |
| Inside the drill-down panel | `--rm-space-4` / `--rm-space-5` |
| Between key figures | `--rm-space-5` |
| Text measure | `--rm-measure` (68ch) |
| Touch targets | 44 px minimum height on every button (NFR1) |

## Components reused or changed

| Component | Today | After |
|---|---|---|
| Dashboard frame, hub link, footer | `styles/foundation/frame.css` | unchanged |
| Chart panel | `styles/foundation/dashboard.css` | adds exact values, comparison bar, "Data as of", the three states |
| Older "More charts" modules | own colours, text and loading | moved into the framework with these tokens (FR5.1) |
| Dashboard gate | existing locked view | adds the "What you get" list [Q5] |

## Sources

- wireframes: approved rough canvas and `ideation/rough-mockups/wireframes.md` (Direction A look).
- requirements: FR1.7, FR5.1, NFR1, NFR2.
- stories: US1.4, US1.5.
- team-practices: `team.md` code style (CSS custom properties, no framework, no inline styles).
- `styles/foundation/tokens.css` (light and dark tokens).
- [Q7] `refined-mockups-questions.md` (dark and Arabic).

## Assumptions & Open Questions

- [assumption] The boards use inline styles only because a canvas board needs them; the build uses the tokens and classes, never inline styles (team rule).
- Open: the per-party colour and ink values are checked for 4.5:1 when the tokens are added; any party colour that fails with both white and ink is darkened for the initials only.
