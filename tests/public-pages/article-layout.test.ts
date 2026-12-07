/**
 * @module Tests/PublicPages/ArticleLayout
 * @description The article page: order of parts, the party vote table as
 * text, and the related dashboard (U4, US3.3: AC3.3.1, AC3.3.2), and the
 * Direction A reading column (US-0405 U4, US1.7 AC1.7.2, FR5.1).
 */
import { describe, it, expect } from 'vitest';

import { loadBallotVotes } from '../../scripts/render-lib/article-votes.js';
import { renderArticleHtml, relatedDashboardFor } from '../../scripts/render-lib/article.js';
import { fixturePath } from './fixtures.js';
import { articleVisibleTextHash } from './news-visible-text.js';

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
    const order = ['h1', '.rm-article-meta', '.rm-article-dek', '.rm-article-body', '.rm-article-votes', '.rm-article-related']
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

/** An article with three sections, so it gets a table of contents, votes and one source. */
const RICH_MARKDOWN = [
  '---',
  'title: "Mobility services 2025-02-26"',
  'description: "The Riksdag voted on mobility services."',
  'date: 2025-02-26',
  'subfolder: committee-reports',
  'votes: C-2025:SAKFRÅGAN',
  '---',
  '',
  '## Executive Brief',
  '',
  'The body of the article.',
  '',
  '## What Happened',
  '',
  'The committee reported.',
  '',
  '### Detail',
  '',
  'More detail.',
  '',
  '## Scenario Analysis',
  '',
  'Two scenarios.',
  '',
].join('\n');

/** The visible-text hash of RICH_MARKDOWN as rendered before U4 (recorded 2026-12-07). */
const RICH_TEXT_SHA256 = '459e45510310552f2cfd8988ad742a158649dc3ad62469fe3c1ae8d61b3519bf';

async function renderRich(): Promise<{ readonly html: string; readonly article: Element }> {
  const html = await renderArticleHtml({
    markdown: RICH_MARKDOWN,
    lang: 'en',
    canonicalPath: 'news/2025-02-26-committee-reports-en.html',
    artifactsUsed: ['executive-brief.md'],
    subfolderRepoRelPath: 'analysis/daily/2025-02-26/committee-reports',
    ballotVotes: VOTES,
  });
  const article = new DOMParser().parseFromString(html, 'text/html').querySelector('article.rm-article')!;
  return { html, article };
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

describe('article reading column (US-0405 U4, AC1.7.2)', () => {
  it('has one reading column: no sidebar grid, and the table of contents sits above the body', async () => {
    const { article } = await renderRich();
    expect(article.querySelector('.rm-article-layout, .rm-article-content')).toBeNull();
    expect(article.classList.contains('rm-article--with-toc')).toBe(false);
    const toc = article.querySelector('.rm-article-toc-container')!;
    expect(toc).not.toBeNull();
    expect(toc.parentElement).toBe(article);
    const all = [...article.querySelectorAll('*')];
    expect(all.indexOf(toc)).toBeLessThan(all.indexOf(article.querySelector('.rm-article-body')!));
    expect(article.querySelector('.rm-article-toc')).not.toBeNull();
  });

  it('keeps the order headline, date and kind, summary, body, votes, related', async () => {
    const { article } = await renderRich();
    const parts = ['h1', '.rm-article-meta', '.rm-article-dek', '.rm-article-body', '.rm-article-votes', '.rm-article-related']
      .map((sel) => article.querySelector(sel));
    parts.forEach((el, i) => expect(el, `part ${i}`).not.toBeNull());
    const all = [...article.querySelectorAll('*')];
    const positions = parts.map((el) => all.indexOf(el!));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(article.querySelector('.rm-article-eyebrow')).toBeNull();
  });

  it('puts a <time> and the kind on the metadata line, with no emoji', async () => {
    const { article } = await renderRich();
    const meta = article.querySelector('.rm-article-meta')!;
    expect(meta.querySelector('time')?.getAttribute('datetime')).toBe('2025-02-26T00:00:00Z');
    expect(meta.querySelector('.rm-article-kind')?.textContent?.trim()).toBe('Committee Reports');
    expect(meta.textContent).not.toMatch(EMOJI);
    expect(article.querySelector('.rm-article-header')!.textContent).not.toMatch(EMOJI);
  });

  it('has no inline style attribute and no <style> element in the article', async () => {
    const { article } = await renderRich();
    expect(article.querySelectorAll('[style]')).toHaveLength(0);
    expect(article.querySelectorAll('style')).toHaveLength(0);
  });

  it('goes h1, then h2, and never skips a heading level', async () => {
    const { article } = await renderRich();
    const levels = [...article.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    expect(levels[1]).toBe(2);
    const skips = levels.slice(1).map((l, i) => [levels[i]!, l] as const).filter(([prev, next]) => next > prev + 1);
    expect(skips).toEqual([]);
  });

  it('leaves the visible text unchanged against the recorded hash', async () => {
    const { html } = await renderRich();
    expect(articleVisibleTextHash(html)).toBe(RICH_TEXT_SHA256);
  });

  it('gives the related-dashboard and source links a data-testid', async () => {
    const { article } = await renderRich();
    expect(article.querySelector('.rm-article-related a')?.getAttribute('data-testid')).toBe('article-related-dashboard-link');
    const sources = [...article.querySelectorAll('a.rm-source-card')];
    expect(sources.length).toBeGreaterThan(0);
    for (const a of sources) expect(a.getAttribute('data-testid')).toBe('article-source-link');
  });
});
