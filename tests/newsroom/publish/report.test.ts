/**
 * @module tests/newsroom/publish/report
 * @description The publish report, the messages for the maintainer and the
 * job's log lines (US-0207, U5: NFR4.13, NFR8.2, NFR8.5).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { consoleText, logLine } from '../../../scripts/newsroom/publish/console.js';
import type { PublishArticle } from '../../../scripts/newsroom/publish/plan.js';
import { MAX_ERROR_CHARS, PUBLISH_ERRORS, PublishError, errorText, failedReport, makeReport } from '../../../scripts/newsroom/publish/report.js';
import { setRedactionSecret } from '../../../scripts/newsroom/run-log/redact.js';
import { DATE } from './outcomes.js';

const ARTICLES: PublishArticle[] = [
  { articleId: `${DATE}-motions`, documentType: 'motions', files: ['article.md'], replaces: 'nothing', status: 'prepared' },
  { articleId: `${DATE}-propositions`, documentType: 'propositions', files: ['article.md'], replaces: 'nothing', status: 'left-out', leftOutReason: 'page-check-failed', detail: 'no h1' },
];
const SHORT = [
  { articleId: `${DATE}-motions`, status: 'prepared' },
  { articleId: `${DATE}-propositions`, status: 'left-out', reason: 'page-check-failed' },
];

afterEach(() => {
  setRedactionSecret(undefined);
  vi.restoreAllMocks();
});

describe('the report', () => {
  it.each(['opened', 'updated'] as const)('names the pull request that was %s', (outcome) => {
    expect(makeReport(outcome, ARTICLES, { pullRequest: 41 })).toEqual({ outcome, pullRequest: 41, articles: SHORT });
  });

  it('says why nothing was published', () => {
    expect(makeReport('nothing-to-publish', [], { reason: 'no-new-documents' })).toEqual({ outcome: 'nothing-to-publish', articles: [], reason: 'no-new-documents' });
  });

  it('names the step of a known error, and the type of any other', () => {
    expect(failedReport(new PublishError('branch-moved'), ARTICLES)).toEqual({ outcome: 'failed', articles: SHORT, reason: 'branch-moved' });
    expect(failedReport(new TypeError('secret text'), [])).toEqual({ outcome: 'failed', articles: [], reason: 'TypeError' });
    expect(failedReport('text', []).reason).toBe('non-error');
  });
});

describe('the messages', () => {
  // One for each row of the specification's table of errors that ends the job.
  it.each<[keyof typeof PUBLISH_ERRORS, string, string]>([
    ['pull-requests-not-permitted', 'Allow GitHub Actions to create and approve pull requests', 'start the failed job again'],
    ['pull-request-update', 'already has the new articles', 'Start the failed job again'],
    ['pull-request-by-someone-else', 'Close it or rename its branch', 'start the failed job again'],
    ['pull-request-draft', 'Do not merge it yet', 'Start the failed job again'],
    ['branch-read', 'Nothing was pushed', 'Start the failed job again'],
    ['branch-moved', 'Nothing was changed', 'Start the failed job again'],
    ['every-article-left-out', 'left out', 'job summary'],
  ])('%s says what to do', (code, first, second) => {
    const { message } = new PublishError(code);
    expect(message).toContain(first);
    expect(message).toContain(second);
  });

  it.each(Object.keys(PUBLISH_ERRORS) as (keyof typeof PUBLISH_ERRORS)[])('%s is whole, and stays within the limit with a long detail', (code) => {
    expect(PUBLISH_ERRORS[code].length).toBeLessThanOrEqual(MAX_ERROR_CHARS);
    const { message } = new PublishError(code, `#41\n${'x'.repeat(500)}`);
    expect(message.startsWith(PUBLISH_ERRORS[code])).toBe(true);
    expect(message.length).toBeLessThanOrEqual(MAX_ERROR_CHARS);
    expect(message).not.toContain('\n');
  });

  it('never shows the token', () => {
    setRedactionSecret('ghs_token-value');
    expect(new PublishError('push', 'fatal: ghs_token-value refused').message).not.toContain('ghs_token-value');
  });

  it('gives only the type of an unknown error', () => {
    expect(errorText(new RangeError('from a reply'))).toBe('Publishing ended with an unexpected error: RangeError');
    expect(errorText(new PublishError('commit'))).toBe(PUBLISH_ERRORS.commit);
  });
});

describe('console lines', () => {
  it('are one line and no command for the runner', () => {
    expect(consoleText('a\n::error::b\r##[error]c')).toBe('a : :error: :b ## [error]c');
  });

  it('start with the name of the job', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    logLine('motions prepared');
    expect(log).toHaveBeenCalledWith('newsroom publish: motions prepared');
  });
});
