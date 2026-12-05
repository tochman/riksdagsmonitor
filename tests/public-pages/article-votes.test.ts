/**
 * @module Tests/PublicPages/ArticleVotes
 * @description Votes named in an article's front matter, resolved against
 * the CIA ballot export (U4, US3.3: AC3.3.2).
 */
import { describe, it, expect } from 'vitest';

import {
  ArticleVoteError,
  loadBallotVotes,
  resolveArticleVotes,
  voteIdsFromFrontMatter,
} from '../../scripts/render-lib/article-votes.js';
import { fixturePath } from './fixtures.js';

const VOTES = loadBallotVotes(fixturePath('ballot-party-rows.csv'));

describe('voteIdsFromFrontMatter', () => {
  it('reads one id or a list of ids from the votes key', () => {
    expect(voteIdsFromFrontMatter({ votes: 'A-2024:SAKFRÅGAN' })).toEqual(['A-2024:SAKFRÅGAN']);
    expect(voteIdsFromFrontMatter({ votes: ['A-2024:SAKFRÅGAN', ' C-2025:SAKFRÅGAN '] })).toEqual(['A-2024:SAKFRÅGAN', 'C-2025:SAKFRÅGAN']);
  });

  it('gives no ids when there is no votes key, so the article has no vote section', () => {
    expect(voteIdsFromFrontMatter({ date: '2025-02-26' })).toEqual([]);
    expect(resolveArticleVotes([], VOTES, 'news/x-en.html')).toEqual([]);
  });
});

describe('resolveArticleVotes', () => {
  it('gives each party\'s yes, no, abstain and absent counts with the title, date and result', () => {
    const [vote] = resolveArticleVotes(['C-2025:SAKFRÅGAN'], VOTES, 'news/x-en.html');
    expect(vote).toMatchObject({
      voteId: 'C-2025:SAKFRÅGAN',
      title: 'Färdtjänst',
      committeeReport: 'TU6',
      date: '2025-02-26',
      yes: 200,
      no: 21,
      result: 'passed',
    });
    expect(vote!.parties.map((p) => p.party)).toEqual(['V', 'S', 'SD']);
    expect(vote!.parties.find((p) => p.party === 'SD')).toEqual({ party: 'SD', yes: 0, no: 0, abstain: 63, absent: 9 });
  });

  it('fails naming the article and the id when a vote is not in the ballot data', () => {
    expect(() => resolveArticleVotes(['NOPE:SAKFRÅGAN'], VOTES, 'news/2025-02-26/x-en.html')).toThrow(ArticleVoteError);
    expect(() => resolveArticleVotes(['NOPE:SAKFRÅGAN'], VOTES, 'news/2025-02-26/x-en.html'))
      .toThrow(/news\/2025-02-26\/x-en\.html.*NOPE:SAKFRÅGAN/);
  });
});

describe('loadBallotVotes', () => {
  it('fails naming the file when the ballot export cannot be read', () => {
    expect(() => loadBallotVotes(fixturePath('missing.csv'))).toThrow(/missing\.csv/);
  });
});
