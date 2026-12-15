/**
 * @module tests/newsroom/analyse/articles
 * @description Documents and good articles on them, as the writer's
 * instructions ask for them. They pass the real checks, so a test that wants
 * a failure changes one thing.
 */

import { articleParts } from '../../../scripts/newsroom/analyse/parts.js';
import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import type { BundleDocument } from '../../../scripts/newsroom/bundle/types.js';
import { makeBundleDocument } from '../bundle/builders.js';

/** Documents HD03101, HD03102, … with falling significance. */
export function makeDocuments(count: number, first = 3_101): BundleDocument[] {
  return Array.from({ length: count }, (_value, index) => {
    const dokId = `HD0${first + index}`;
    return makeBundleDocument({
      dokId,
      title: `Proposition 2026/27:${101 + index} om järnvägsunderhåll`,
      published: '2026-12-14',
      organ: 'Trafikutskottet',
      authors: ['Infrastrukturdepartementet'],
      significance: 40 - index,
      summary: `Regeringen föreslår ${4 + index},5 miljarder kronor till underhåll.`,
      fullTextExcerpt: 'Regeringens förslag: Riksdagen godkänner medel för underhåll av järnväg.',
      sourceUrl: `https://data.riksdagen.se/dokument/${dokId}.html`,
    });
  });
}

/** What the generated article refers to. */
export interface ArticleSubject {
  documentType: ArticleType;
  documents: readonly { dokId: string; address: string }[];
}

/** The subject of an article on some documents of the bundle. */
export function subjectOf(documentType: ArticleType, documents: readonly BundleDocument[]): ArticleSubject {
  return { documentType, documents: documents.map(({ dokId, sourceUrl }) => ({ dokId, address: sourceUrl })) };
}

const TITLES: Readonly<Record<ArticleType, string>> = {
  propositions: 'Government asks parliament for SEK 4.5 billion more for rail',
  motions: 'Opposition parties want more money for rail upkeep and nurses',
  committeeReports: 'Transport committee backs the rail plan against four parties',
  interpellations: 'Ministers must answer for late trains and closed care wards',
  'election-cycle': 'Narrow majority gives smaller parties a say over the new budget',
};

/** The files of a good article, in the order the writer is asked for them. */
export function goodFiles({ documentType, documents }: ArticleSubject): Map<string, string> {
  const doc = (index: number): { dokId: string; address: string } => documents[index % documents.length];
  const [first, second, third] = [doc(0), doc(1), doc(2)];
  const texts: Record<string, string> = {
    'executive-brief.md': `# ${TITLES[documentType]}

## BLUF

The state would spend SEK 4.5 billion more on rail upkeep from 2027 to 2030 under [the main proposal](${first.address}), ${first.dokId}. The money would go to lines where trains run late most often, and the chamber is likely to vote in February 2027.

Two other documents pull in the same direction. ${second.dokId} asks for a yearly report on delays, and ${third.dokId} wants the regions to share the cost.

## Decisions This Brief Supports

- Whether a region should plan its own traffic around closed lines in 2027, when the first works in ${first.dokId} would start.
- Whether a company that sends goods by rail should ask for other routes before the spring.
`,
    'synthesis-summary.md': `# Why it matters

Late trains cost commuters and companies time, and the upkeep that was put off has grown for years. The proposal in ${first.dokId} is the largest single step in the documents read here, and it ties the money to named lines.

The parties agree on the goal and differ on who pays. The government puts the whole cost on the state. The authors of ${third.dokId} say that regions which gain from better lines should pay a part, because they decide on much of the traffic.

For a traveller the effect comes late. Works that start in 2027 mean closed tracks first and fewer delays only after that, so the plan asks for patience before it gives anything back.
`,
    'intelligence-assessment.md': `# Key findings

- **The money is new.** The SEK 4.5 billion in ${first.dokId} comes on top of the present plan. Confidence is high, since the document says so in plain words.
- **The report on delays has wide support.** Members of several parties signed ${second.dokId}. Confidence is medium, because no vote has been held.
- **The split between state and regions is open.** The documents give no figure for the regions' part. Confidence is low.

The government side and the opposition describe the same problem in much the same words. What divides them is the speed: the opposition wants half of the money in the first two years.
`,
    'forward-indicators.md': `# What to watch

| Sign | When | What it would mean |
|---|---|---|
| The committee takes up ${first.dokId} | January 2027 | The vote can be held in February |
| The agency names the first lines | March 2027 | Travellers can see which traffic stops |
| The minister answers on delays, ${second.dokId} | Spring 2027 | The yearly report is likely or dead |

If the committee asks the agency for new figures, the vote is likely to move to March.
`,
    'risk-assessment.md': `# Risks

**Too few workers.** The plan needs more rail engineers than the country trains each year. It is about even whether all works start on time, and a late start would push the cost into later budgets, according to ${first.dokId}.

**Closed lines hit some regions harder.** Where there is only one track, buses must replace the trains. The regions would carry that cost, and ${third.dokId} says that small regions cannot.

**The money is spent and delays remain.** This is unlikely but matters most, because the plan sets no target for delays.
`,
    'pestle-analysis.md': `# The setting

- **Political:** no bloc has a majority of its own, so ${first.dokId} needs support from outside the government.
- **Economic:** the cost is small next to the whole budget, and it is spread over four years.
- **Social:** commuters in the north would wait longest for a better line.
- **Technical:** the agency must plan several large works at the same time.
- **Legal:** the procurement rules of the European Union set the pace, as ${second.dokId} points out.
- **Environmental:** more goods by rail would mean fewer lorries on the roads.
`,
    'wildcards-blackswans.md': `# What few expect

A hard winter could close several lines at once and force the government to use the money for repairs at once. This is unlikely, and ${first.dokId} has no reserve for it.

A party that supports the government could also leave the talks. It is very unlikely before the budget vote, but it would put every proposal in ${second.dokId} back to the start.
`,
    'quantitative-swot.md': `# Strengths and weaknesses in figures

| Side | Point | Figure |
|---|---|---|
| Strength | New money for upkeep, ${first.dokId} | SEK 4.5 billion |
| Weakness | Years before the first new line opens | 3 |
| Opportunity | Parties behind the yearly report, ${second.dokId} | 5 |
| Threat | Seats above a majority | 1 |
`,
    'political-stride-assessment.md': `# Pressure on the process

The talks between the parties rest on trust. Three things could strain it: a leak from the talks, a proposal that changes after the parties agreed on it, and a vote where members are missing. The documents show none of these so far, and ${third.dokId} sets out how changes must be reported to all sides.
`,
    'cycle-trajectory.md': `# The way through the term

The first budget sets the frame for four years. If ${first.dokId} passes in February 2027, the works fall in the middle of the term and the results can be judged before the next election in 2030.

The yearly report in ${second.dokId} would give each side new figures to argue with every spring.
`,
  };
  const { required, notes } = articleParts({ electionMode: documentType === 'election-cycle', dokIds: documents.map(({ dokId }) => dokId) });
  const noteOf = (name: string): string => {
    const item = documents.find(({ dokId }) => name === `documents/${dokId}-analysis.md`) ?? first;
    return `# ${item.dokId}

The document ${item.dokId} asks the Riksdag to set aside money for rail upkeep and says which lines come first. Its authors expect fewer delays by 2030. [Read the document](${item.address}).
`;
  };
  return new Map([...required.map((name) => [name, texts[name]] as const), ...notes.map((name) => [name, noteOf(name)] as const)]);
}

/** A writer's reply with these files. */
export function replyWith(files: ReadonlyMap<string, string>): string {
  return [...files].map(([name, text]) => `<<<FILE ${name}>>>\n${text.trimEnd()}\n<<<END FILE>>>`).join('\n\n');
}

/** A copy of the files with one of them changed. */
export function withFile(files: ReadonlyMap<string, string>, name: string, change: (text: string) => string): Map<string, string> {
  return new Map([...files].map(([key, text]) => [key, key === name ? change(text) : text]));
}
