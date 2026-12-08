# Wireframes: US-0405 design overhaul

The six public pages that had no Direction A mockup are now drawn as rendered pages, plus phone views of two of them. They sit on the existing Direction A design canvas, https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC, in a new row titled "Direction A: pages added for the design overhaul (US-0405)", below the pages drawn earlier. [Q1] [memory:M2] A copy of each page's source is kept in this record under `canvas/`, and `canvas/canvas.json` holds the canvas layout.

Built from `intent-statement.md` (intent-statement), `scope-document.md` (scope-document) and `intent-backlog.md` (intent-backlog), backlog item B4.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Corrections`: "ALWAYS make rough mockups as real rendered visual directions (HTML pages on a private design canvas, built with the frontend-design skill), never text-only wireframes."
- [Q1]–[Q6] `rough-mockups-questions.md` in this folder.
- Scope document: the six pages without a mockup get one drawn first, then are matched side by side like the others.

## What was drawn

| Page | Canvas file | What it shows | Source |
|---|---|---|---|
| Article | `A-Article.dc.html` | One reading column the width of the news list: breadcrumb, kind, headline, date and reading time, summary, body, "how each party voted" as a ruled table with bars and exact counts, related dashboard and CSV link | [Q2] |
| Article, phone | `A-Article-Phone.dc.html` | The same page at 360 px | [Q6] |
| Dashboard hub | `A-Dashboards-Hub.dc.html` | A ruled table of the 14 dashboards: name, what it shows, free or subscribers | [Q3] |
| Sign in | `A-SignIn.dc.html` | The email form, then the "check your email" state and an error state below it | [Q4] |
| Sign in, phone | `A-SignIn-Phone.dc.html` | The same page and states at 360 px | [Q6] |
| Your account | `A-Account.dc.html` | Subscription, emails, data download and account deletion, then the delete confirmation | [Q4] |
| Privacy | `A-Privacy.dc.html` | Long-text layout with an "On this page" list, using today's privacy text; the three companies as a ruled table | [Q5] |
| Open data | `A-OpenData.dc.html` | Long-text layout with an "On this page" list and a ruled downloads table (dataset, format, size, last updated, licence) | [Q5] |

Every page is drawn in English at desktop width. [Q6] Right-to-left and long-label behaviour was already drawn for the homepage and news list (Arabic and German), so it was not repeated. [Q6] Every page's text is updated in all 14 language variants when it is built. [memory:M1]

## The shared frame on these pages

All eight artboards use the Direction A frame from the earlier mockups: skip link, header, `main`, footer. The type is Source Serif 4 for headings and Public Sans for text, on a white ground with ink #15191f and civic blue #1f45b5. Corners are square and rules are fine.

The scope's must-haves bring back two pieces of the frame that the earlier Direction A mockups did not show (scope-document, intent-backlog B2):

- **Header tagline:** a 14 px line under the name, drawn as "Sweden's parliament, explained. Open source." The old tagline read "Swedish parliamentary intelligence · Open source · Apache-2.0". The new wording is a proposal for you to settle in Refined Mockups.
- **Footer language row:** the 14 languages listed by their own names, each a link marked with its language, under the footer links.

The main menu is News, Dashboards and Learn, as on the live site. Signed in, Subscribe is replaced by "Your account" with initials, as in the members' area mockup.

## Information architecture

```
Riksdagsmonitor
├── Home
├── News
│   └── Article ............................ drawn (A-Article)
├── Dashboards hub ......................... drawn (A-Dashboards-Hub)
│   └── 14 dashboards (A-Dashboard is the pattern)
├── Learn
├── Subscribe
├── Sign in ................................ drawn (A-SignIn)
│   └── Your account ....................... drawn (A-Account)
│       └── Members' area
└── Footer: About · Open data (drawn) · Privacy (drawn) · Accessibility · Source code
            then the 14-language row
```

## Screens

```
Article (desktop)                         Dashboard hub
┌───────────────────────────────────┐     ┌───────────────────────────────────┐
│ Name / tagline  News Dash Learn … │     │ Name / tagline  News Dash Learn … │
├───────────────────────────────────┤     ├───────────────────────────────────┤
│ News / Decisions and votes        │     │ Dashboards                        │
│ ┌ reading column ─────┐           │     │ intro                             │
│ │ kind                │           │     │ ════════════════════════════════  │
│ │ Headline            │           │     │ Dashboard  │ What it shows │Access│
│ │ date · also in sv   │           │     │ Attendance │ …             │Free  │
│ │ summary (serif 22)  │           │     │ Close votes│ …             │Free  │
│ │ body with h2s       │           │     │ … 14 rows                         │
│ │ ══ How each party   │           │     ├───────────────────────────────────┤
│ │    voted: bars+nums │           │     │ footer links / 14 languages       │
│ │ related dashboard   │           │     └───────────────────────────────────┘
│ └─────────────────────┘           │
├───────────────────────────────────┤
│ footer links / 14 languages       │
└───────────────────────────────────┘

Sign in                                   Your account
┌───────────────────────────────────┐     ┌───────────────────────────────────┐
│ Sign in            │ What an      │     │ Your account · signed in as …     │
│ ════ email [     ] │ account is   │     │ ════ Subscription (plan, status)  │
│ [Email me a link]  │ for          │     │ ──── Emails                       │
│- - other states - - - - - - - - - │     │ ──── Your data [Download my data] │
│ Check your email │ Error + field  │     │ ──── Delete account [Delete]      │
└───────────────────────────────────┘     │- - Delete your account? dialog - -│
                                          └───────────────────────────────────┘
Privacy / Open data
┌───────────────────────────────────┐
│ Title, serif summary              │
│ ════ On this page (list)          │
│ ──── section h2 + text            │
│ open data: ════ downloads table   │
│   Dataset │ Format │ Size │ Updated │ Licence │ Download │
└───────────────────────────────────┘
```

## Accessibility per screen

| Screen | Headings | Landmarks | Keyboard entry |
|---|---|---|---|
| Article | h1 headline; h2 body sections and "How each party voted" | header, nav (Main, Breadcrumb, Languages), main with article, aside (related dashboard), footer | Skip link to `main`, then the breadcrumb |
| Dashboard hub | h1 Dashboards; table with caption and row headers | header, nav, main, footer | Skip link, then the first dashboard link |
| Sign in | h1 Sign in; h2 for the side note and each extra state | header, nav, main, aside, footer | Skip link, then the email field; errors use `role="alert"` and `aria-invalid` with `aria-describedby` |
| Your account | h1 Your account; h2 per section; the dialog has its own h2 | header, nav, main, footer; confirmation is `role="dialog"` with `aria-modal` | Skip link, then Sign out; focus moves into the dialog on Delete account |
| Privacy | h1 Privacy; h2 "On this page" and each section | header, nav (Main, On this page, Languages), main, footer | Skip link, then the contents list |
| Open data | h1 Open data; h2 sections; table with row headers | header, nav (Main, On this page, Languages), main, footer | Skip link, then the contents list; each Download link names its dataset for screen readers |

Contrast: body text #15191f and secondary text #3d4654 or #4a5361 on white pass 4.5:1. The error red #a4161a on #fbeeee passes 4.5:1, and every error also has an icon and words, so it never relies on colour alone.

## Points to settle in Refined Mockups

- The tagline wording (see the frame above).
- The licence shown in the open data table is a placeholder, `[Licence]`, and so are the "last updated" dates.
- Which dashboards are free and which are for subscribers is drawn from the current site's split as best understood. Check it against the live gate list.
- The article and vote figures are sample content.

## Assumptions & Open Questions

None.
