/**
 * @module Tests/PublicPages/ArticleVotes
 * @description Votes named in an article's front matter, resolved against
 * the CIA ballot export (U4, US3.3: AC3.3.2), and the vote table as a
 * ruled table that stacks on phone (US-0405 U4, AC1.7.2).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, it, expect } from 'vitest';

import {
  ArticleVoteError,
  loadBallotVotes,
  renderVoteSection,
  resolveArticleVotes,
  voteIdsFromFrontMatter,
} from '../../scripts/render-lib/article-votes.js';
import { REPO_ROOT, fixturePath } from './fixtures.js';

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

/** The vote section for one fixture vote, parsed. */
function section(lang: string): Element {
  const html = renderVoteSection(resolveArticleVotes(['C-2025:SAKFRÅGAN'], VOTES, 'news/x-en.html'), lang, { headingId: 'v' });
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.querySelector('section.rm-article-votes')!;
}

const headers = (table: Element): string[] => [...table.querySelectorAll('thead th')].map((th) => th.textContent!.trim());

describe('vote table (US-0405 U4, AC1.7.2, A-Tables-Phone)', () => {
  it('is a ruled .rm-table with a caption, column headers and a row header per party', () => {
    const table = section('en').querySelector('table')!;
    expect(table.classList.contains('rm-table')).toBe(true);
    expect(table.classList.contains('rm-vote-table')).toBe(true);
    expect(table.querySelector('caption')?.textContent).toContain('Färdtjänst');
    const cols = [...table.querySelectorAll('thead th')];
    expect(cols.length).toBe(5);
    for (const th of cols) expect(th.getAttribute('scope')).toBe('col');
    const rows = [...table.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(3);
    for (const tr of rows) expect(tr.querySelector('th')?.getAttribute('scope')).toBe('row');
  });

  it('gives every count cell a data-label equal to its column header', () => {
    const table = section('en').querySelector('table')!;
    const labels = headers(table).slice(1);
    for (const tr of table.querySelectorAll('tbody tr')) {
      expect([...tr.querySelectorAll('td')].map((td) => td.getAttribute('data-label'))).toEqual(labels);
    }
  });

  it('draws the party bar as a decorative SVG and carries the meaning in the numbers', () => {
    const table = section('en').querySelector('table')!;
    const sd = [...table.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')?.textContent?.includes('SD'))!;
    const bar = sd.querySelector('svg')!;
    expect(bar.getAttribute('aria-hidden')).toBe('true');
    expect(bar.getAttribute('focusable')).toBe('false');
    expect([...sd.querySelectorAll('td')].map((td) => td.textContent?.trim())).toEqual(['0', '0', '63', '9']);
  });

  it('puts the result line, with its counts, before the table', () => {
    const votes = section('en');
    const result = votes.querySelector('.rm-vote-result')!;
    expect(result.textContent).toMatch(/^Passed: 200 yes, 21 no, 63 abstained, 27 absent\./);
    const all = [...votes.querySelectorAll('*')];
    expect(all.indexOf(result)).toBeLessThan(all.indexOf(votes.querySelector('table')!));
  });

  it('labels the columns in Swedish on Swedish articles', () => {
    const table = section('sv').querySelector('table')!;
    expect(headers(table)).toEqual(['Parti', 'Ja', 'Nej', 'Avstod', 'Frånvarande']);
    expect([...table.querySelectorAll('tbody tr:first-child td')].map((td) => td.getAttribute('data-label')))
      .toEqual(['Ja', 'Nej', 'Avstod', 'Frånvarande']);
  });

  it('renders no vote section for an article without votes', () => {
    expect(renderVoteSection([], 'en', { headingId: 'v' })).toBe('');
    expect(renderVoteSection(resolveArticleVotes(voteIdsFromFrontMatter({}), VOTES, 'news/x-en.html'), 'sv', { headingId: 'v' })).toBe('');
  });

  it('matches the vote section the Cypress check injects (cypress/fixtures/news-vote-section.html)', () => {
    // No news article names votes yet, so news-direction-a.cy.js places this
    // rendered section on a real article to check its look; it must stay the
    // renderer's own output.
    const html = renderVoteSection(resolveArticleVotes(['C-2025:SAKFRÅGAN'], VOTES, 'news/x-en.html'), 'en', { headingId: 'rm-article-votes-title' });
    expect(readFileSync(resolve(REPO_ROOT, 'cypress/fixtures/news-vote-section.html'), 'utf8').trimEnd()).toBe(html);
  });

  it('still throws for an unknown vote id', () => {
    expect(() => renderVoteSection(resolveArticleVotes(['NOPE:SAKFRÅGAN'], VOTES, 'news/x-en.html'), 'en', { headingId: 'v' }))
      .toThrow(ArticleVoteError);
  });
});

describe('loadBallotVotes', () => {
  it('fails naming the file when the ballot export cannot be read', () => {
    expect(() => loadBallotVotes(fixturePath('missing.csv'))).toThrow(/missing\.csv/);
  });
});
