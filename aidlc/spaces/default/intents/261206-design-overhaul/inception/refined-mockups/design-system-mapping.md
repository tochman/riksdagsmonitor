# Design System Mapping: US-0405 design overhaul

The Direction A tokens for both themes, mapped to what the boards use. They come from `wireframes.md` (wireframes) and `requirements.md` (requirements) FR1 and FR4, as settled here.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q3], [Q4] `refined-mockups-questions.md` in this folder.

## Colour tokens

| Role | Light | Dark [Q4] | Contrast on its ground |
|---|---|---|---|
| Ground | #ffffff | #15191f | n/a |
| Ink (text, headings, heavy rules) | #15191f | #eef0f3 | 17.6:1 / 15.4:1 |
| Secondary text | #3d4654 | #c3cad4 | 9.5:1 / 10.7:1 |
| Muted text (captions, labels) | #4a5361 | #aab3bf | 7.8:1 / 8.3:1 |
| Link and action | #1f45b5 | #8fb0ff | 8.1:1 / 8.2:1 |
| Link hover | #15318a | #b5caff | 11.4:1 / 10.8:1 |
| Primary button (Subscribe) | #1f45b5 fill, #ffffff text | #8fb0ff fill, #15191f text | 8.1:1 / 8.2:1 |
| Fine rule | #d9dde3 | #353c47 | decorative |
| Control border | #858e9b (was #9aa3b0, only 2.5:1 on white) | #6b7482 | 3.3:1 / 3.7:1 (UI parts, 3:1 needed) |
| Info notice | #1f45b5 rule on #eef2fb | #8fb0ff rule on #1b2333 | text uses ink |
| Error | #a4161a on #fbeeee | #ff8a8a on #2e1a1c | 6.9:1 / 7.2:1 |
| Party colours | own values | own values, unchanged | always paired with names and numbers |

The light control border in the earlier boards, #9aa3b0, fails the 3:1 rule for form controls (2.5:1). The build uses #858e9b instead.

## Type

- Headings: Source Serif 4 (600 and 700), no hyphenation. Body: Public Sans (400, 500, 600). There are no other families. (requirements FR1.1)
- The scale is as in the earlier boards: h1 48 px desktop and 34 px phone, h2 26 px, body 17 px, captions 14–15 px.

## Layout

- The same `max-width: 1200px` container with 24 px side padding on desktop and 16 px on phone, on every board. (requirements FR1.2)
- Square corners on panels and tables. Buttons and fields keep 4 px.
- Tables have a 4 px ink top rule, a 1 px ink header rule and fine rules between rows. On phone they become stacked rows. [Q3]

## Assumptions & Open Questions

None.
