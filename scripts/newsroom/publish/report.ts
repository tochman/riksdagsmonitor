/**
 * @module scripts/newsroom/publish/report
 * @description How publishing ended: the field `publish` in the run log, and
 * the errors that end the job with what the maintainer can do about each
 * (US-0207, U5: NFR8.2, NFR8.5).
 */

import { MAX_DETAIL_CHARS } from '../analyse/outcome.js';
import { redactString } from '../run-log/redact.js';
import { oneLine } from '../translate/types.js';
import type { LeftOutReason, PublishArticle } from './plan.js';

/** The longest error message, GitHub's or git's own words included. */
export const MAX_ERROR_CHARS = MAX_DETAIL_CHARS;

/** What can end the job, and what it means for the maintainer. */
export const PUBLISH_ERRORS = {
  'run-log': 'The run log is not valid, so nothing was published.',
  'stand-in': 'This run did not use the real data sources and the real Claude, so nothing was published.',
  bundle: 'bundle.json is missing or not valid, so nothing was published.',
  'run-date': 'The run date is not a real day, so nothing was published.',
  'plan-file': 'publish-plan.json is missing or not valid, so nothing was published.',
  'every-article-left-out': 'Every ready article was left out, so nothing was published. The job summary has the reasons.',
  'path-not-allowed': 'A file outside the articles of this date was changed, so nothing was published.',
  'no-token': 'GH_TOKEN or GITHUB_REPOSITORY is missing, so nothing was published.',
  'branch-read': 'GitHub could not be reached, or the branch could not be read. Nothing was pushed. Start the failed job again.',
  'branch-content': 'The branch has a link or a submodule where an article should be. Nothing was pushed. Remove it from the branch.',
  'pull-request-by-someone-else': 'Someone else has an open pull request from this branch. Close it or rename its branch, then start the failed job again.',
  commit: 'The commit could not be made. Nothing was pushed. Start the failed job again.',
  'branch-moved': 'Someone pushed to the branch during the run. Nothing was changed. Start the failed job again.',
  push: 'The branch could not be pushed. Start the failed job again.',
  'pull-requests-not-permitted': 'The articles are pushed, but GitHub refused the pull request. Turn on "Allow GitHub Actions to create and approve pull requests", then start the failed job again.',
  'pull-request-open': 'The articles are pushed, but the pull request could not be opened. Start the failed job again.',
  'pull-request-update': 'The pull request already has the new articles, but its text could not be changed. Start the failed job again.',
  'pull-request-draft': 'The pull request has the articles and the findings, but GitHub refused to make it a draft. Do not merge it yet. Start the failed job again.',
} as const;

/** One way the job can fail. */
export type PublishErrorCode = keyof typeof PUBLISH_ERRORS;

/** Ends the job. `detail` is what `git` or GitHub said, or the name of the thing in question. */
export class PublishError extends Error {
  override name = 'PublishError';
  readonly code: PublishErrorCode;

  constructor(code: PublishErrorCode, detail = '') {
    // Only the detail is redacted: the fixed words must be readable also when it holds a secret.
    super(oneLine(`${PUBLISH_ERRORS[code]} ${redactString(detail)}`.trim(), MAX_ERROR_CHARS));
    this.code = code;
  }
}

/** How publishing ended, as the run log holds it. */
export interface PublishReport {
  outcome: 'opened' | 'updated' | 'nothing-to-publish' | 'failed';
  /** Present when opened or updated. */
  pullRequest?: number;
  articles: { articleId: string; status: PublishArticle['status']; reason?: LeftOutReason }[];
  /** Why nothing was published, or what failed. */
  reason?: string;
}

/** The report of a job that ended as planned. */
export function makeReport(
  outcome: PublishReport['outcome'],
  articles: readonly PublishArticle[],
  { pullRequest, reason }: Pick<PublishReport, 'pullRequest' | 'reason'> = {},
): PublishReport {
  return {
    outcome,
    ...(pullRequest === undefined ? {} : { pullRequest }),
    articles: articles.map(({ articleId, status, leftOutReason }) => ({
      articleId, status, ...(leftOutReason === undefined ? {} : { reason: leftOutReason }),
    })),
    ...(reason === undefined ? {} : { reason }),
  };
}

/** An error's type, with the system's code when it has one, and never its text. */
function typeOf(error: unknown): string {
  if (!(error instanceof Error)) return 'non-error';
  const code = 'code' in error && typeof error.code === 'string' && /^[A-Z_]+$/.test(error.code) ? ` ${error.code}` : '';
  return `${error.name}${code}`;
}

/** The report of a job that failed. */
export function failedReport(error: unknown, articles: readonly PublishArticle[]): PublishReport {
  return makeReport('failed', articles, { reason: error instanceof PublishError ? error.code : typeOf(error) });
}

/** What the maintainer reads about an error. An error without its own message shows only its type. */
export function errorText(error: unknown): string {
  return error instanceof PublishError ? error.message : `Publishing ended with an unexpected error: ${typeOf(error)}`;
}
