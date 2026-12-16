/**
 * @module tests/newsroom/review/weekly/job
 * @description The weekly review over the real gateway, guard and journal,
 * with a fake Claude (US-0209: FR8.2 to FR8.7, NFR2, NFR5, NFR6).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ClaudeCallError, ClaudeGateway } from '../../../../scripts/newsroom/claude/gateway.js';
import { WEEKLY_REPORT_FILE, runWeeklyReview, type WeeklyReviewResult } from '../../../../scripts/newsroom/review/weekly/job.js';
import { TestClock } from '../../../../scripts/newsroom/shared/clock.js';
import { main } from '../../../../scripts/newsroom/weekly-review.js';
import { FakeClient } from '../../analyse/fake-claude.js';
import { makeRunDir, readJson, removeRunDir } from '../../helpers.js';
import { publish, recordChanges } from './site.js';

let root: string;
let runDir: string;
let lines: string[];

beforeEach(() => {
  root = makeRunDir();
  // The job makes its folder itself, since nothing has run before it.
  runDir = path.join(root, 'run');
  lines = [];
  recordChanges(root, {});
});

afterEach(() => {
  removeRunDir(root);
});

const review = (client: FakeClient, week = '2026-W51'): Promise<WeeklyReviewResult> => runWeeklyReview({
  root, runDir, week, clock: new TestClock(), info: (line) => lines.push(line), createGateway: (parts) => new ClaudeGateway({ ...parts, client, random: () => 0 }),
});

const kept = (): Record<string, unknown> => readJson(runDir, WEEKLY_REPORT_FILE) as Record<string, unknown>;

/** A week with two articles, and a third that was withdrawn. */
function twoArticles(): void {
  publish(root, '2026-12-15', 'motions', 'The question now goes to the committee.');
  publish(root, '2026-12-16', 'motions', 'The question now goes to the chamber.');
  const gone = publish(root, '2026-12-17', 'motions', 'GONE');
  recordChanges(root, { [gone]: [{ on: '2026-12-18', kind: 'withdrawn', reason: 'x' }] });
}

describe('a good week', () => {
  it('makes one call, and shows and keeps the report with its articles and cost', async () => {
    twoArticles();
    const hostile = '| @maintainer [x](https://evil.example) <img src=x>';
    const client = new FakeClient(() => ({
      text: JSON.stringify({
        summary: 'The endings are alike.',
        findings: [{
          kind: 'repeated-phrasing',
          explanation: hostile,
          passages: [{ article: '2026-12-15-motions', quote: 'The question now goes to the' }, { article: '2026-12-16-motions', quote: hostile }, { article: '2026-12-17-motions', quote: 'GONE' }],
        }],
      }),
      usage: { input_tokens: 12_000, output_tokens: 1_500 },
    }));
    const { exitCode, summary } = await review(client);
    expect(exitCode).toBe(0);
    expect(client.sent.map(({ kind }) => kind)).toEqual(['weekly-review']);
    expect(JSON.stringify(client.sent)).not.toContain('GONE');

    expect(summary).toContain('## Newsroom: review of 2026-W51');
    expect(summary).toContain('Articles read: 2026-12-15-motions, 2026-12-16-motions');
    expect(summary).toContain('Withdrawn and not read: 2026-12-17-motions');
    expect(summary).toContain('`The endings are alike.`');
    expect(summary).toContain('### 1. Repeated phrasing');
    expect(summary).toContain('- 2026-12-15-motions: `The question now goes to the`\n');
    expect(summary).toContain('1 passage named an article outside the week and was dropped.');
    expect(summary).toContain('(not in the article)');
    expect(summary.replace(/`[^`]*`/g, '')).not.toMatch(/evil|@|<img/);
    expect(summary).toMatch(/Cost: \$0\.\d\d for 12,000 tokens in and 1,500 tokens out/);

    expect(kept()).toMatchObject({
      schemaVersion: 1, week: '2026-W51', status: 'reported', claudeFrom: 'stand-in',
      articles: ['2026-12-15-motions', '2026-12-16-motions'], withdrawn: ['2026-12-17-motions'],
      report: { summary: 'The endings are alike.', droppedPassages: 1 },
      cost: { calls: 1, inputTokens: 12_000, outputTokens: 1_500 },
    });
    expect(lines.at(-1)).toBe('newsroom weekly review: 2026-W51 reported (2 articles)');
  });

  it('says so when there are no findings', async () => {
    twoArticles();
    const { summary } = await review(new FakeClient());
    expect(summary).toContain('The reader has no findings.');
  });
});

describe('a week with nothing to compare', () => {
  it.each([0, 1])('ends well without a call for %i articles, and says why', async (count) => {
    if (count === 1) publish(root, '2026-12-15', 'motions');
    const client = new FakeClient();
    const { exitCode, summary } = await review(client);
    expect(exitCode).toBe(0);
    expect(client.sent).toHaveLength(0);
    expect(summary).toContain(`The week has ${count} ${count === 1 ? 'article' : 'articles'}, and at least two are needed`);
    expect(kept()).toMatchObject({ status: 'too-few-articles', cost: { calls: 0, costMicros: 0 } });
  });
});

describe('what fails the job, with a plain reason', () => {
  it('is a week that does not exist, before anything else', async () => {
    const client = new FakeClient();
    const { exitCode, summary } = await review(client, '2026-W99 <b>');
    expect(exitCode).toBe(1);
    expect(client.sent).toHaveLength(0);
    expect(summary).toContain('The week must be written as YYYY-Www');
    expect(summary).not.toContain('<b>');
  });

  it('is a week that does not fit in one call, which is then not read at all', async () => {
    publish(root, '2026-12-15', 'motions', 'A long text. '.repeat(20_000));
    publish(root, '2026-12-16', 'motions', 'A long text. '.repeat(20_000));
    const client = new FakeClient();
    const { exitCode, summary } = await review(client);
    expect(exitCode).toBe(1);
    expect(client.sent).toHaveLength(0);
    expect(summary).toContain('the material is too long for one call (input-too-large)');
    expect(summary).toContain('No article was reviewed.');
    expect(kept()).toMatchObject({ status: 'failed' });
  });

  it('is a failed call, and the cost is still shown', async () => {
    twoArticles();
    const client = new FakeClient(() => { throw new ClaudeCallError({ status: 400, errorType: 'invalid_request_error' }); });
    const { exitCode, summary } = await review(client);
    expect(exitCode).toBe(1);
    expect(summary).toContain('the call to Claude failed (api-error)');
    expect(summary).toContain('Cost: ');
  });

  it('is an answer that cannot be read, and never counts as no findings', async () => {
    twoArticles();
    const { exitCode, summary } = await review(new FakeClient(() => ({ text: 'All is well.' })));
    expect(exitCode).toBe(1);
    expect(summary).toContain('the reply holds no JSON object');
    expect(summary).not.toContain('no findings');
    expect(kept()).toMatchObject({ status: 'failed', cost: { calls: 1 } });
  });

  it('is an error in the files, of which only the type is shown', async () => {
    fs.writeFileSync(path.join(root, 'data/article-changes.json'), 'broken');
    const { exitCode, summary } = await review(new FakeClient());
    expect(exitCode).toBe(1);
    expect(summary).toContain('The job ended with an error: Error');
  });
});

describe('the entry point', () => {
  it('refuses to start without a run folder', async () => {
    await expect(main({})).rejects.toThrow('NEWSROOM_RUN_DIR');
  });

  it('takes the week from the environment, writes the run\'s page and returns the exit code', async () => {
    const page = path.join(root, 'page.md');
    expect(await main({ NEWSROOM_RUN_DIR: runDir, NEWSROOM_WEEK: 'last week', GITHUB_STEP_SUMMARY: page })).toBe(1);
    expect(fs.readFileSync(page, 'utf8')).toContain('The week must be written as YYYY-Www');
    expect(await main({ NEWSROOM_RUN_DIR: runDir })).toBe(1);
    // A week before the newsroom has no articles, so no key is needed.
    expect(await main({ NEWSROOM_RUN_DIR: runDir, NEWSROOM_WEEK: '2026-W01' })).toBe(0);
  });
});
