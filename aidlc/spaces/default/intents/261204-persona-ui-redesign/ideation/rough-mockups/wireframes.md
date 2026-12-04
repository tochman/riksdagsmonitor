# Wireframes: Persona-led interface redesign (US-0403)

Two visual directions were drawn as rendered pages on a private design canvas: https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC. A copy of every page's source is kept in this record under `canvas/` (open `canvas/canvas.json` for the layout; each `.dc.html` file is one page).

Built from `intent-statement.md`, `scope-document.md` and `intent-backlog.md`.

**Chosen at Approval & Handoff: Direction A, The Chamber.** Direction B stays on the canvas and in `canvas/` as the alternative that was considered.

## The two directions

| | A. The Chamber (chosen) | B. Study circle |
|---|---|---|
| Feel | Civic and institutional: calm, exact, trustworthy | Friendly and educational: warm, plain, made for first-time readers |
| Picture on the homepage | The 349 seats of the Riksdag drawn as a hemicycle, coloured by party, with a seat list beside it | The five stops of a decision (idea, committee, debate, vote, law) drawn as large cards, with this week's decision marked |
| Type | Source Serif 4 for headings, Public Sans for text | Atkinson Hyperlegible Next and Atkinson Hyperlegible |
| Colour | White ground, ink #15191f, one civic blue #1f45b5, party colours only in the data | Sunflower-yellow header #ffd84d, navy ink #1d2340, link blue #1f56c4, lilac and mint panels |
| Shapes | Square corners, fine rules, tables | Round corners, pill buttons, dashed dividers |
| Charts | Horizontal bars with exact percentages, ruled table of close votes | Ten squares per party, exact table folded away |
| Identity kept | Only the name "Riksdagsmonitor" [Q1] | Only the name "Riksdagsmonitor" [Q1] |

Both are light by default [Q3] and lead each audience to its content without naming the audiences [Q4].

## Information architecture (Direction A)

```
Riksdagsmonitor
├── Home
├── News                        English and Swedish articles; empty state for the other 12 languages
│   └── Article
├── Dashboards                  hub, nine existing dashboards, politician dashboard, new views on CIA data
├── Learn                       numbered lessons with discussion questions (scope change, see below)
├── Search (on the homepage)    votes, members and documents
├── Subscribe → Members' area   offer and plans, payment on the provider's page, signed-in area
└── Footer: About · Open data · Accessibility · Source code
```

Learn is new content. The maintainer kept it as a scope change at Approval & Handoff; it is recorded in `decision-log.md` and added to the backlog there.

### Page types and their frame

Every page uses the same frame: skip link, header (name, main menu, language picker, theme switch, Subscribe or the signed-in account), `main`, footer.

| Page type | Screen on the canvas | Layout inside the frame |
|---|---|---|
| Homepage | `Main.dc.html` | Headline, hemicycle with seat list, tinted band (this week, search), how a bill becomes law, subscription band |
| News list | `A-News.dc.html`, `A-News-German.dc.html` | Filter column beside a dated list; empty state for languages without articles |
| Article | not drawn | Same column width as the news list: headline, date and kind, summary, body, "how each party voted" bars, related dashboard link |
| Dashboard hub | not drawn | List of dashboards in a ruled table, each with a one-line finding |
| Dashboard (existing and new views) | `A-Dashboard.dc.html` | Finding as heading, period control, four ruled figures, main chart with "What this shows" panel, table |
| Politician dashboard | not drawn | Dashboard layout with the member's name as heading and their voting record as the table |
| Political-intelligence and sitemap pages | not drawn | Long-text layout: heading, contents list, sections under the same column width |
| Learn | `A-Learn.dc.html` | Numbered lesson list (the lessons are a sequence) |
| Subscribe | `A-Subscribe.dc.html` | Free and subscriber comparison table beside the plan choice and email; three-step "how signing up works" |
| Members' area | `A-Members.dc.html` | Signed-in header; weekly briefing with forecast table beside alerts and subscription panel |

### Clicks from the homepage, per audience

| Audience | Path | Clicks |
|---|---|---|
| Citizens and voters | Homepage → "This week in the chamber" item → article | 1 |
| Citizens and voters | Homepage → News → article | 2 |
| Journalists and researchers | Homepage → search → vote or member page → Download CSV | 3 |
| Journalists and researchers | Homepage → Dashboards → dashboard | 2 |
| Teachers and students | Homepage → Learn → lesson | 2 |

Every path is three clicks or fewer, the goal in `intent-statement.md`.

## Screens (Direction A)

Homepage, news list and dashboard as first drawn; subscription, members' area, Learn, Arabic and German screens added after review.

```
Homepage                                Subscribe
┌─────────────────────────────────┐     ┌─────────────────────────────────┐
│ Name  News Dashboards Learn [Lang][Dark][Subscribe]│ Name  News … Learn  Sign in │
├─────────────────────────────────┤     ├─────────────────────────────────┤
│ What Sweden's parliament        │     │ Subscribe for the analysis …    │
│ decided this week               │     │ ┌ Free vs subscriber table ┐┌ plan ┐│
│ ( hemicycle of 349 seats ) │list│     │ └──────────────────────────┘│email ││
├──────── tinted band ────────────┤     │ How signing up works 1 2 3       │
│ This week in the chamber │Search│     └─────────────────────────────────┘
│ How a bill becomes law 1 2 3 4  │     Members' area (signed in)
│███ dark band: subscription ███  │     │ Name  News … Members' area  (AL) Your account │
└─────────────────────────────────┘     │ Your briefing, week 24 │ alerts  │
                                        │ forecast table         │ plan    │
```

Accessibility for each screen:
- **Homepage:** one `h1`, `h2` per section, `h3` per step. Landmarks `header`, `nav`, `main`, `footer`. Keyboard: the skip link comes first, then the logo, the menu, language, theme and Subscribe. The hemicycle has a text alternative and its seat list repeats the numbers.
- **News list:** `h1` "News"; articles in an ordered list; filters in a labelled form. Keyboard starts at search.
- **Dashboard:** `h1` states the finding; each chart has an `h2`; every bar carries its number as text; the table has `th` cells and scrolls in its own box on phones. Keyboard starts at the period control.
- **Subscribe:** plan choice is a radio group with a legend; email has a visible label and `autocomplete="email"`; the payment step happens on the provider's page.
- **Members' area:** the signed-in header replaces Subscribe with the account link; briefing is an `article`; alerts and subscription are labelled sections.
- **Learn:** numbered list because lessons build on each other.

## Right to left and long labels

- `A-Home-Arabic.dc.html` draws the homepage with `dir="rtl"` and `lang="ar"`. The menu, bars and skip link start on the right, and the name stays in Latin script with `dir="ltr"`.
- `A-News-German.dc.html` draws the news list in German. The long menu labels (Datenübersichten, Abgeordnete) wrap onto a second line without overlapping. Hyphenation is on, and the empty state links to the English and Swedish articles.
- Both texts are drafts for a native speaker to check before release.

## Theme switch

Kept: the header has a "Dark" toggle button (`aria-pressed`), and the light theme is the default [Q3]. The dark palette is the same idea at night: ground #12161c, ink #e8ebf0, secondary #b7bfcb, link #8fb0ff, tinted band #1c222b.

## Contrast (Direction A)

Checked with the WCAG 2.1 formula. AA needs 4.5:1 for text and 3:1 for interface borders.

| Pair | Foreground | Background | Ratio |
|---|---|---|---|
| Body text | #15191f | #ffffff | 17.6 |
| Secondary text | #3d4654 | #ffffff | 9.5 |
| Dates and small labels | #4a5361 | #ffffff | 7.8 |
| Small labels on tinted band | #4a5361 | #eef1f6 | 6.9 |
| Links | #1f45b5 | #ffffff | 8.1 |
| Links on tinted band | #1f45b5 | #eef1f6 | 7.2 |
| Button text | #ffffff | #1f45b5 | 8.1 |
| Text on dark band | #d4d9e1 | #15191f | 12.4 |
| Focus outline | #1f45b5 | #ffffff | 8.1 |
| Input border | #8a94a3 | #ffffff | 3.1 |
| Dark theme: body text | #e8ebf0 | #12161c | 15.2 |
| Dark theme: links | #8fb0ff | #12161c | 8.5 |

Party colours in charts are not relied on alone: every bar and seat count carries its number as text, so a pale party colour (Moderates #52bdec) carries no information by colour only.

Focus: a 3 px solid civic-blue outline with 2 px offset on every link, button and field.

## Shared rules

- WCAG 2.1 AA as above; 44 px touch targets; no information by colour alone (`intent-statement.md`, success measures).
- All 14 interface languages, Arabic and Hebrew right to left (`intent-statement.md`, success measures).
- Mobile first: rows wrap, tables scroll in their own box, side panels stack under the main content below about 600 px.
- No CSS framework; colours and spacing become CSS custom properties in backlog item 1.

## Sources

- Initial description: persona-led UI redesign using Anthropic's design skill, US-0403 [desc]
- `intent-statement.md`: the problem (clutter), three equal audiences, and success measures (three clicks, WCAG 2.1 AA, 14 languages)
- `scope-document.md`: every page in scope, subscription in scope, one release
- `intent-backlog.md`: items 1–8, foundations first
- `rough-mockups-questions.md`: keep only the name [Q1], civic and friendly directions [Q2], light default [Q3], sections without naming audiences [Q4]
- `approval-handoff-questions.md`: Direction A chosen, Learn kept as a scope change, review findings fixed before handoff

## Assumptions & Open Questions

- [assumption] Headlines, summaries, briefing text and dashboard figures on the canvas are sample content shaped like the real site; the build uses real data.
- [assumption] The hemicycle uses seats per party, which the site already publishes from Riksdagen data; the finding headlines on dashboards are computed from the existing Citizen Intelligence Agency vote data. If a finding cannot be computed, the dashboard falls back to a descriptive heading.
- [assumption] Prices are left as [YOUR PRICE]; plans and prices are decided with the subscription's design in Domain Design.
- Arabic and German texts on the canvas need a native speaker's check before release.
