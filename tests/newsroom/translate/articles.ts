/**
 * @module tests/newsroom/translate/articles
 * @description A made-up article in English and Swedish with every construct
 * the check reads, shared by the U3 tests. Nothing in it comes from a real
 * article, and it names no person.
 */

import type { ArticleTexts } from '../../../scripts/newsroom/translate/types.js';

/** The English article; {@link SWEDISH} is a correct translation of it. */
export const ENGLISH: ArticleTexts = {
  title: 'Riksdag backs SEK 1.5 billion for rail: what it means',
  description: 'The vote on report 2025/26:TU12 ended 176 to 173.',
  body: `## What Happened

The Riksdag voted **176 to 173** on 2026-06-13 for report [2025/26:TU12](https://data.riksdagen.se/dokument/HD01TU12), which gives rail upkeep SEK 1.5 billion over three years.

The vote was taken at 14:30. Turnout was 99.5 per cent, and 13,200 people had signed a petition against the report.

<!-- source: ../TU12/documents.json -->

## Key Findings

- The grant grows by 4.5% a year, see [the table](#the-grant-year-by-year).
- The Social Democrats wanted 2.5 billion in motion 2025/26:3412.
- The minister said: "Vi satsar mer än någonsin på järnvägen i hela landet".

### The grant, year by year

| Year | Grant (SEK million) | Change |
|------|---------------------|--------|
| 2026 | 1,234.5 | -2% |
| 2027 | 1,500 | 4.5% |

\`\`\`mermaid
pie title Votes on the report
  "For" : 176
  "Against" : 173.0
\`\`\`

## Forward Indicators

1. The Government must report back by 2027-03-01.
2. The 1990s rail reform is under review, says <b>the authority</b>. More at https://www.riksdagen.se/sv/.
`,
};

/** A correct Swedish translation of {@link ENGLISH}. */
export const SWEDISH: ArticleTexts = {
  title: 'Riksdagen säger ja till 1,5 miljarder kronor till järnvägen: det betyder beslutet',
  description: 'Omröstningen om betänkande 2025/26:TU12 slutade 176 mot 173.',
  body: `## Vad som hände

Riksdagen röstade den 2026-06-13 med **176 mot 173** för betänkande [2025/26:TU12](https://data.riksdagen.se/dokument/HD01TU12), som ger järnvägsunderhållet 1 500 miljoner kronor under tre år.

Omröstningen hölls kl. 14.30. Deltagandet var 99,5 procent, och 13 200 personer hade skrivit under ett upprop mot betänkandet.

<!-- source: ../TU12/documents.json -->

## Nyckelfynd

- Anslaget växer med 4,5 % om året, se [tabellen](#the-grant-year-by-year).
- Socialdemokraterna ville ge 2,5 miljarder i motion 2025/26:3412.
- Ministern sade: "Vi satsar mer än någonsin på järnvägen i hela landet".

### Anslaget år för år

| År | Anslag (miljoner kronor) | Förändring |
|----|--------------------------|------------|
| 2026 | 1 234,5 | -2 % |
| 2027 | 1 500 | 4,5 % |

\`\`\`mermaid
pie title Rösterna om betänkandet
  "För" : 176
  "Emot" : 173.0
\`\`\`

## Framåtblickande indikatorer

1. Regeringen ska återkomma senast 2027-03-01.
2. 1990-talets järnvägsreform ses över, säger <b>myndigheten</b>. Läs mer på https://www.riksdagen.se/sv/.
`,
};

/** A reply of Claude with these texts, in the form the instructions ask for. */
export function replyFor({ title, description, body }: ArticleTexts): string {
  return [
    '<<<TITLE>>>', title, '<<<END TITLE>>>',
    '<<<DESCRIPTION>>>', description, '<<<END DESCRIPTION>>>',
    '<<<ARTICLE>>>', body, '<<<END ARTICLE>>>',
    '',
  ].join('\n');
}

/** The text repeated until it is as long as `length` allows, whole copies only. */
export function repeatTo(text: string, length: number): string {
  return text.repeat(Math.floor(length / text.length));
}
