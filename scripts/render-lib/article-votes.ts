/**
 * @module Infrastructure/RenderLib/ArticleVotes
 * @description Real Riksdag votes shown on article and lesson pages
 * (NewsCatalogue and LearnSection, U4, AC3.3.2, AC9.2.1).
 *
 * An article names its votes in the front matter (`votes: <id>` or a list
 * of ids), where an id is `ballotId:concern` as the CIA ballot export and
 * `groupPartyRowsByVote` key them. This module reads the export, resolves
 * the ids (an unknown id fails the build, naming the article and the id),
 * and renders "How each party voted": a table with every count as text,
 * plus bars that are decoration only (`aria-hidden`).
 *
 * Direction A (US-0405 U4, AC1.7.2, A-Tables-Phone): the table is a ruled
 * `.rm-table` (it keeps `.rm-vote-table` for existing selectors), and every
 * count cell carries `data-label` with its column header in the page's
 * language, so below the stack breakpoint each party reads as a block of
 * label and value pairs. Learn lessons use the same renderer.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import {
  groupPartyRowsByVote,
  parseBallotPartyRows,
  type BallotPartyRecord,
} from '../../src/browser/shared/analytics/records.js';
import { RIKSDAGEN_URLS } from '../../src/browser/shared/analytics/search.js';
import { escapeHtml } from '../html-utils.js';

/** Party rows per vote id, as `groupPartyRowsByVote` returns them. */
export type VoteLookup = ReadonlyMap<string, ReadonlyMap<string, BallotPartyRecord>>;

/** Parties as they sit in the chamber, from left to right. */
export const CHAMBER_ORDER: readonly string[] = ['V', 'S', 'MP', 'C', 'L', 'KD', 'M', 'SD'];

/** The party code the CIA export uses for members without a party. */
export const INDEPENDENT_PARTY = '-';

/** One party's votes in one decision. */
export interface PartyVote {
  readonly party: string;
  readonly yes: number;
  readonly no: number;
  readonly abstain: number;
  readonly absent: number;
}

/** One decision, with the whole chamber's result and each party's votes. */
export interface ArticleVote {
  readonly voteId: string;
  readonly title: string;
  readonly committeeReport: string;
  readonly date: string;
  readonly yes: number;
  readonly no: number;
  readonly abstain: number;
  readonly absent: number;
  readonly result: 'passed' | 'rejected';
  readonly parties: readonly PartyVote[];
}

/** A vote that cannot be shown. */
export class ArticleVoteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArticleVoteError';
  }
}

/** Read the CIA ballot export into a vote lookup. Fails naming the file. */
export function loadBallotVotes(csvPath: string): VoteLookup {
  let text: string;
  try {
    text = readFileSync(csvPath, 'utf8');
  } catch (error: unknown) {
    throw new ArticleVoteError(`Cannot read the ballot data ${csvPath}: ${(error as Error).message}`);
  }
  return groupPartyRowsByVote(parseBallotPartyRows(parseCSV(text)).records);
}

/** The vote ids in an article's front matter (`votes:` as one id or a list). */
export function voteIdsFromFrontMatter(data: Readonly<Record<string, unknown>>): string[] {
  const raw = data.votes;
  const list = Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw];
  return list.map((id) => String(id).trim()).filter((id) => id !== '');
}

function partyRank(party: string): number {
  if (party === INDEPENDENT_PARTY) return CHAMBER_ORDER.length + 1;
  const index = CHAMBER_ORDER.indexOf(party);
  return index >= 0 ? index : CHAMBER_ORDER.length;
}

/** Sort party codes as the chamber sits, unknown parties next, independents last. */
export function byChamberOrder(a: string, b: string): number {
  return partyRank(a) - partyRank(b) || a.localeCompare(b);
}

function toArticleVote(voteId: string, rows: ReadonlyMap<string, BallotPartyRecord>): ArticleVote {
  const records = [...rows.values()];
  const first = records[0]!;
  const parties = records
    .map((r): PartyVote => ({ party: r.party, yes: r.partyYesVotes, no: r.partyNoVotes, abstain: r.partyAbstainVotes, absent: r.partyAbsentVotes }))
    .sort((p, q) => byChamberOrder(p.party, q.party));
  const sum = (key: 'abstain' | 'absent'): number => parties.reduce((total, p) => total + p[key], 0);
  return {
    voteId,
    title: first.title,
    committeeReport: first.committeeReport,
    date: first.voteDate,
    yes: first.yesVotes,
    no: first.noVotes,
    abstain: sum('abstain'),
    absent: sum('absent'),
    result: first.yesVotes > first.noVotes ? 'passed' : 'rejected',
    parties,
  };
}

/**
 * Resolve vote ids against the ballot data. Throws {@link ArticleVoteError}
 * naming `sourcePath` (the article or lesson) and the id that is missing.
 */
export function resolveArticleVotes(ids: readonly string[], votes: VoteLookup, sourcePath: string): ArticleVote[] {
  return ids.map((id) => {
    const rows = votes.get(id);
    if (!rows || rows.size === 0) {
      throw new ArticleVoteError(`${sourcePath} names vote ${id}, which is not in the ballot data`);
    }
    return toArticleVote(id, rows);
  });
}

/** The languages vote sections are written in (articles and lessons are English or Swedish). */
export type VoteTextLanguage = 'en' | 'sv';

interface VoteText {
  readonly heading: string;
  readonly party: string;
  readonly yes: string;
  readonly no: string;
  readonly abstain: string;
  readonly absent: string;
  readonly passed: string;
  readonly rejected: string;
  readonly record: string;
  readonly independent: string;
  readonly parties: Readonly<Record<string, string>>;
}

/** Labels for the vote section, in the page's content language. */
export const VOTE_TEXT: Readonly<Record<VoteTextLanguage, VoteText>> = {
  en: {
    heading: 'How each party voted',
    party: 'Party',
    yes: 'Yes',
    no: 'No',
    abstain: 'Abstained',
    absent: 'Absent',
    passed: 'Passed',
    rejected: 'Rejected',
    record: 'The vote in the Riksdag\'s records',
    independent: 'Independent',
    parties: {
      V: 'Left Party', S: 'Social Democrats', MP: 'Green Party', C: 'Centre Party',
      L: 'Liberals', KD: 'Christian Democrats', M: 'Moderates', SD: 'Sweden Democrats',
    },
  },
  sv: {
    heading: 'Så röstade partierna',
    party: 'Parti',
    yes: 'Ja',
    no: 'Nej',
    abstain: 'Avstod',
    absent: 'Frånvarande',
    passed: 'Bifallet',
    rejected: 'Avslaget',
    record: 'Omröstningen i riksdagens protokoll',
    independent: 'Politisk vilde',
    parties: {
      V: 'Vänsterpartiet', S: 'Socialdemokraterna', MP: 'Miljöpartiet', C: 'Centerpartiet',
      L: 'Liberalerna', KD: 'Kristdemokraterna', M: 'Moderaterna', SD: 'Sverigedemokraterna',
    },
  },
};

/** The vote text for a page language; pages in other languages use English. */
export function voteTextFor(lang: string): VoteText {
  return lang === 'sv' ? VOTE_TEXT.sv : VOTE_TEXT.en;
}

function partyLabel(party: string, text: VoteText): string {
  if (party === INDEPENDENT_PARTY) return escapeHtml(text.independent);
  const name = text.parties[party];
  const code = `<span class="rm-ltr" dir="ltr">${escapeHtml(party)}</span>`;
  return name ? `${escapeHtml(name)} (${code})` : code;
}

/** A small stacked bar of one party's votes. Decoration only: the counts are in the row as text. */
function voteBar(p: PartyVote): string {
  const total = p.yes + p.no + p.abstain + p.absent;
  if (total === 0) return '';
  let x = 0;
  const rects = (['yes', 'no', 'abstain', 'absent'] as const).map((key) => {
    const width = Math.round((p[key] / total) * 1000) / 10;
    const rect = `<rect class="rm-vote-bar-${key}" x="${x}" y="0" width="${width}" height="8"></rect>`;
    x = Math.round((x + width) * 10) / 10;
    return rect;
  }).join('');
  return `<svg class="rm-vote-bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">${rects}</svg>`;
}

function renderVote(vote: ArticleVote, text: VoteText): string {
  const ballotId = vote.voteId.split(':')[0] ?? vote.voteId;
  // data-label repeats the column header on each count cell, so below the
  // stack breakpoint every row reads as label and value pairs (A-Tables-Phone).
  const cell = (label: string, count: number): string => `<td data-label="${escapeHtml(label)}">${count}</td>`;
  const rows = vote.parties.map((p) => `            <tr>
              <th scope="row">${partyLabel(p.party, text)}${voteBar(p)}</th>
              ${cell(text.yes, p.yes)}
              ${cell(text.no, p.no)}
              ${cell(text.abstain, p.abstain)}
              ${cell(text.absent, p.absent)}
            </tr>`).join('\n');
  return `      <div class="rm-vote" data-vote-id="${escapeHtml(vote.voteId)}">
        <p class="rm-vote-result"><strong>${escapeHtml(vote.result === 'passed' ? text.passed : text.rejected)}</strong>: ${vote.yes} ${escapeHtml(text.yes.toLowerCase())}, ${vote.no} ${escapeHtml(text.no.toLowerCase())}, ${vote.abstain} ${escapeHtml(text.abstain.toLowerCase())}, ${vote.absent} ${escapeHtml(text.absent.toLowerCase())}. <a href="${escapeHtml(RIKSDAGEN_URLS.vote(ballotId))}" rel="noopener noreferrer">${escapeHtml(text.record)}</a></p>
        <div class="rm-table-scroll">
          <table class="rm-table rm-vote-table">
            <caption><span class="rm-ltr" dir="ltr">${escapeHtml(vote.committeeReport)}</span> ${escapeHtml(vote.title)}, <time datetime="${escapeHtml(vote.date)}">${escapeHtml(vote.date)}</time></caption>
            <thead><tr><th scope="col">${escapeHtml(text.party)}</th><th scope="col">${escapeHtml(text.yes)}</th><th scope="col">${escapeHtml(text.no)}</th><th scope="col">${escapeHtml(text.abstain)}</th><th scope="col">${escapeHtml(text.absent)}</th></tr></thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
      </div>`;
}

/**
 * "How each party voted" (AC3.3.2): one captioned table per vote, every
 * count as text, with a link to the vote in the Riksdag's records. Returns
 * an empty string when there are no votes, so the page has no such section.
 */
export function renderVoteSection(votes: readonly ArticleVote[], lang: string, opts: { readonly headingId: string }): string {
  if (votes.length === 0) return '';
  const text = voteTextFor(lang);
  return `    <section class="rm-article-votes" aria-labelledby="${escapeHtml(opts.headingId)}">
      <h2 id="${escapeHtml(opts.headingId)}">${escapeHtml(text.heading)}</h2>
${votes.map((vote) => renderVote(vote, text)).join('\n')}
    </section>`;
}
