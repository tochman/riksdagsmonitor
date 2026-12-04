# Personas: Persona-led interface redesign (US-0403)

Five personas [Q1]:
- three for the audiences that count equally (`intent-statement.md`);
- the paying subscriber the subscription needs (`requirements.md` FR8);
- a reader who uses another interface language (FR1.6, FR3.3, NFR4).

They are composites, not real people.

## P1 Anna Lindqvist: citizen and voter

- **Role:** nurse in Örebro, 44, votes in every election and reads the news on her phone during breaks.
- **Goals:** find out what parliament decided this week and how her party voted, in a few minutes, without needing to know how the Riksdag works.
- **Pain points:** today's homepage is cluttered, with too many sections, badges and links (`intent-statement.md`). Phrases like "political intelligence" make the site feel like it's for experts.
- **Context:** uses a phone and Swedish most of the time, sometimes English. Doesn't sign in or pay.
- **Success:** reaches an article about this week's decisions in two clicks or fewer (FR2.2).

## P2 Erik Nordin: journalist and researcher

- **Role:** data journalist at a regional newspaper, and part-time political science researcher.
- **Goals:** check a vote or a member's record quickly, get exact figures and download the data behind a chart to quote or analyse.
- **Pain points:** dense dashboards hide the finding. Charts carry meaning in colour only, and the data download is hard to find.
- **Context:** uses a laptop, English and Swedish, keyboard-heavy. Uses the free site and may later subscribe through his newsroom.
- **Success:** reaches downloadable data in three clicks or fewer (FR2.2), and every chart value can be read as text (FR4.2).

## P3 Maria Ekström: teacher, with her students

- **Role:** civics teacher at an upper secondary school in Uppsala. Her class includes a student who uses a screen reader.
- **Goals:** a ready lesson that explains one part of parliament using real votes from this term, with questions to discuss in class.
- **Pain points:** existing material is either too abstract or too dense to use in a 45-minute lesson.
- **Context:** projects the site in the classroom and sends links to students. Needs every page to work with a keyboard and a screen reader (NFR1).
- **Success:** reaches a lesson in two clicks or fewer (FR2.2).

## P4 Johan Berg: paying subscriber

- **Role:** public-affairs consultant in Stockholm who follows committee work for clients.
- **Goals:** a weekly briefing in his inbox, committee forecasts, full voting histories and alerts on topics he tracks, without searching each day.
- **Pain points:** collecting this by hand from many sources takes hours each week.
- **Context:** desktop and phone, English. Pays by card with a company address and expects a receipt with correct tax (NFR7).
- **Success:** subscribes, gets his first briefing, and can manage or cancel his plan himself (FR8.1–FR8.8).

## P5 Noor Al-Sayed: reader using another interface language

- **Role:** social-work student in Malmö who moved to Sweden four years ago. Uses the site in Arabic, and reads articles in English.
- **Goals:** understand how Swedish democracy works and follow decisions that affect newcomers, in an interface she reads easily.
- **Pain points:** a site that switches language halfway, or mirrors badly from right to left, is hard to trust.
- **Context:** phone, Arabic interface (right to left). Articles exist only in English and Swedish (FR3.3).
- **Success:** the whole interface is in Arabic and mirrored correctly (FR1.7). Where content isn't in Arabic, she's told clearly and given English and Swedish links (FR3.3, FR9.4).

## Relationships and priority

| Persona | Weight | Relationship |
|---|---|---|
| P1 Anna | Equal (primary) | The largest group; the homepage's default reader |
| P2 Erik | Equal (primary) | Uses the same pages as Anna, but goes deeper into dashboards and data; may become P4 |
| P3 Maria | Equal (primary) | Uses Learn and shares links with students; her students act like P1 |
| P4 Johan | Secondary | A paying P2; the only persona who signs in |
| P5 Noor | Secondary | Any of P1–P3 using one of the 12 other interface languages |

The three audiences count equally [`intent-statement.md`]. The homepage doesn't name them (FR2.4).

## Sources

- Initial description: persona-led UI redesign [desc]
- `intent-statement.md`: audiences of equal weight, clutter, success measures
- `requirements.md`: FR1.6, FR1.7, FR2.2, FR3.3, FR4.2, FR8, FR9.4, NFR1, NFR7
- `business-overview.md`: audiences named in the docs (citizens, journalists, researchers)
- `user-stories-questions.md`: five personas [Q1]

## Assumptions & Open Questions

- [assumption] The personas are illustrative composites built from the documented audiences, not drawn from user research. No user research exists for this project.
