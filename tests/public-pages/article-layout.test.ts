/**
 * @module Tests/PublicPages/ArticleLayout
 * @description The article page: order of parts, the party vote table as
 * text, and the related dashboard (U4, US3.3: AC3.3.1, AC3.3.2).
 */
import { describe, it, expect } from 'vitest';

import { loadBallotVotes } from '../../scripts/render-lib/article-votes.js';
import { renderArticleHtml, relatedDashboardFor } from '../../scripts/render-lib/article.js';
import { fixturePath } from './fixtures.js';

const VOTES = loadBallotVotes(fixturePath('ballot-party-rows.csv'));

function markdown(extra: string[]): string {
  return [
    '---',
    'title: "Mobility services 2025-02-26"',
    'description: "The Riksdag voted on mobility services."',
    'date: 2025-02-26',
    'subfolder: committee-reports',
    ...extra,
    '---',
    '',
    '## Executive Brief',
    '',
    'The body of the article.',
    '',
  ].join('\n');
}

async function render(extra: string[], canonicalPath = 'news/2025-02-26-committee-reports-en.html'): Promise<Document> {
  const html = await renderArticleHtml({ markdown: markdown(extra), lang: 'en', canonicalPath, artifactsUsed: [], ballotVotes: VOTES });
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('article layout', () => {
  it('shows headline, date and kind, summary, body, party votes and related dashboard in that order', async () => {
    const doc = await render(['votes: C-2025:SAKFRÅGAN']);
    const article = doc.querySelector('article.rm-article')!;
    const order = ['h1', '.rm-article-meta', '.rm-article-eyebrow', '.rm-article-dek', '.rm-article-body', '.rm-article-votes', '.rm-article-related']
      .map((sel) => article.querySelector(sel));
    order.forEach((el, i) => expect(el, `part ${i}`).not.toBeNull());
    const all = [...article.querySelectorAll('*')];
    const positions = order.map((el) => all.indexOf(el!));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('gives each party\'s yes, no, abstain and absent counts as text in a captioned table', async () => {
    const doc = await render(['votes: C-2025:SAKFRÅGAN']);
    const table = doc.querySelector('.rm-article-votes table')!;
    expect(table.querySelector('caption')?.textContent).toContain('Färdtjänst');
    expect([...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim()))
      .toEqual(['Party', 'Yes', 'No', 'Abstained', 'Absent']);
    const sd = [...table.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')?.textContent?.includes('SD'))!;
    expect([...sd.querySelectorAll('td')].map((td) => td.textContent?.trim())).toEqual(['0', '0', '63', '9']);
    expect(doc.querySelector('.rm-article-votes')?.textContent).toMatch(/Passed/);
    for (const bar of doc.querySelectorAll('.rm-vote-bar')) expect(bar.getAttribute('aria-hidden')).toBe('true');
  });

  it('has no vote section when the front matter names no votes', async () => {
    const doc = await render([]);
    expect(doc.querySelector('.rm-article-votes')).toBeNull();
    expect(doc.querySelector('.rm-article-related a')).not.toBeNull();
  });

  it('fails naming the article and the vote when a vote id is unknown', async () => {
    await expect(render(['votes: NOPE:SAKFRÅGAN'], 'news/2025-02-26-x-en.html'))
      .rejects.toThrow(/news\/2025-02-26-x-en\.html.*NOPE:SAKFRÅGAN/);
  });

  it('links a related dashboard that follows the kind, unless the front matter names one', async () => {
    expect(relatedDashboardFor('committee-reports', {})).toEqual({ slug: 'committees', path: 'dashboards/committees.html' });
    expect(relatedDashboardFor('evening-analysis', {})).toEqual({ slug: 'parties', path: 'dashboards/parties.html' });
    expect(relatedDashboardFor('propositions', {})).toEqual({ slug: 'hub', path: 'dashboard/index.html' });
    expect(relatedDashboardFor('propositions', { dashboard: 'risk' })).toEqual({ slug: 'risk', path: 'dashboards/risk.html' });
    const doc = await render([], 'news/2025/02/2025-02-26-committee-reports-en.html');
    expect(doc.querySelector('.rm-article-related a')?.getAttribute('href')).toBe('../../../dashboards/committees.html');
  });
});
