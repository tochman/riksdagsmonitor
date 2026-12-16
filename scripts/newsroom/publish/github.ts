/**
 * @module scripts/newsroom/publish/github
 * @description The date's pull request on GitHub, through `gh api`
 * (US-0207, U5: BR3.1, BR3.5, NFR3.4, NFR4.6). Titles and texts go in on
 * standard input. Reads are tried three times, changes once. Nothing here
 * merges, approves or closes a pull request, or marks a draft as ready
 * (US-0209: FR5.3).
 */

import { isRecord } from '../bundle/guards.js';
import type { Clock } from '../shared/clock.js';
import { CommandError, runCommand, withRetry, type RunCommand } from './command.js';
import { branchName } from './paths.js';
import { PublishError, type PublishErrorCode } from './report.js';

/** The account of GitHub's built-in token, which opens the newsroom's pull requests. */
const WORKFLOW_LOGIN = 'github-actions[bot]';

const REPOSITORY = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\/[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** GitHub has no other way than GraphQL to make an open pull request a draft. */
const CONVERT_TO_DRAFT = 'mutation ($id: ID!) { convertPullRequestToDraft(input: { pullRequestId: $id }) { pullRequest { isDraft } } }';

/** The date's open pull request. */
export interface OpenPullRequest {
  number: number;
  body: string;
  draft: boolean;
  /** GraphQL's name for it; empty when GitHub gave none. */
  nodeId: string;
}

/** A pull request's title and text. */
export interface PullRequestText {
  title: string;
  body: string;
}

export interface GitHubOptions {
  /** `owner/name`. */
  repository: string;
  token: string;
  run?: RunCommand;
  clock: Clock;
}

/** What the job asks of GitHub. */
export interface GitHub {
  /** The open pull request of the date's branch; one by someone else ends the job. */
  findPullRequest: (date: string) => Promise<OpenPullRequest | undefined>;
  /** The commit on main that a commit's branch started from. */
  commonCommit: (commit: string) => Promise<string>;
  /** Opens the date's pull request into main, and says whether GitHub made it a draft. */
  openPullRequest: (date: string, text: PullRequestText & { draft?: boolean }) => Promise<{ number: number; draft: boolean }>;
  updatePullRequest: (number: number, text: PullRequestText) => Promise<void>;
  /** Makes an open pull request a draft; fails unless GitHub says that it is one. */
  convertToDraft: (nodeId: string) => Promise<void>;
}

/** The status of GitHub's answer, or undefined when there was none. */
function statusOf(error: unknown): number | undefined {
  const status = error instanceof CommandError ? /\(HTTP (\d{3})\)/.exec(error.stderr)?.[1] : undefined;
  return status === undefined ? undefined : Number(status);
}

/** A network error or a fault at GitHub may go away; a refusal does not. */
function mayPass(error: unknown): boolean {
  const status = statusOf(error);
  return error instanceof CommandError && (status === undefined || status >= 500);
}

/** True when GitHub's answer to a refused command matches; its words are in either output. */
function says(error: unknown, status: number, words: RegExp): boolean {
  return statusOf(error) === status && error instanceof CommandError && words.test(error.stderr + error.stdout);
}

/** The value at the end of a path of fields, or undefined. */
function fieldAt(value: unknown, path: readonly string[]): unknown {
  return path.reduce((found: unknown, name) => (isRecord(found) ? found[name] : undefined), value);
}

function isListed(value: unknown): value is { number: number; body: unknown; user: unknown; head: Record<string, unknown>; base: unknown; draft?: unknown; node_id?: unknown } {
  return isRecord(value) && Number.isInteger(value.number) && isRecord(value.head);
}

export function createGitHub({ repository, token, run = runCommand, clock }: GitHubOptions): GitHub {
  if (!REPOSITORY.test(repository)) throw new PublishError('no-token', 'GITHUB_REPOSITORY is not owner/name.');

  async function api(args: readonly string[], input?: string): Promise<unknown> {
    const { stdout } = await run('gh', ['api', '-H', 'Accept: application/vnd.github+json', '-H', 'X-GitHub-Api-Version: 2022-11-28', ...args], {
      env: { GH_TOKEN: token, GH_PROMPT_DISABLED: '1' }, ...(input === undefined ? {} : { input }),
    });
    return JSON.parse(stdout) as unknown;
  }

  const failed = (code: PublishErrorCode, error: unknown): PublishError => new PublishError(code, error instanceof CommandError ? error.message : 'GitHub gave an answer that cannot be read.');

  async function read<T>(path: string, take: (answer: unknown) => T): Promise<T> {
    try {
      return take(await withRetry(() => api([path]), { clock, again: mayPass }));
    } catch (error) {
      throw error instanceof PublishError ? error : failed('branch-read', error);
    }
  }

  const change = (method: 'POST' | 'PATCH', path: string, body: Readonly<Record<string, unknown>>): Promise<unknown> => (
    api(['--method', method, path, '--input', '-'], JSON.stringify(body))
  );

  return {
    findPullRequest(date) {
      const branch = branchName(date);
      const query = new URLSearchParams({ state: 'open', head: `${repository.split('/')[0]}:${branch}`, per_page: '100' });
      return read(`repos/${repository}/pulls?${query}`, (answer) => {
        if (!Array.isArray(answer) || !answer.every(isListed)) throw new TypeError('no list of pull requests');
        // A fork may have a branch of the same name; its pull request is not the newsroom's.
        const own = answer.filter(({ head }) => head.ref === branch && isRecord(head.repo) && head.repo.full_name === repository);
        const foreign = own.find(({ user, base }) => !isRecord(user) || user.login !== WORKFLOW_LOGIN || !isRecord(base) || base.ref !== 'main');
        if (foreign !== undefined) throw new PublishError('pull-request-by-someone-else', `It is #${foreign.number}.`);
        const [found] = own;
        return found === undefined ? undefined : {
          number: found.number,
          body: typeof found.body === 'string' ? found.body : '',
          draft: found.draft === true,
          nodeId: typeof found.node_id === 'string' ? found.node_id : '',
        };
      });
    },

    commonCommit: (commit) => read(`repos/${repository}/compare/main...${commit}`, (answer) => {
      const common = isRecord(answer) && isRecord(answer.merge_base_commit) ? answer.merge_base_commit.sha : undefined;
      if (typeof common !== 'string') throw new TypeError('no common commit');
      return common;
    }),

    async openPullRequest(date, { title, body, draft = false }) {
      try {
        const answer = await change('POST', `repos/${repository}/pulls`, { title, body, head: branchName(date), base: 'main', ...(draft ? { draft } : {}) });
        if (!isRecord(answer) || typeof answer.number !== 'number') throw new TypeError('no number');
        return { number: answer.number, draft: answer.draft === true };
      } catch (error) {
        if (says(error, 403, /not permitted to create/i)) throw new PublishError('pull-requests-not-permitted');
        throw failed(draft && says(error, 422, /draft/i) ? 'pull-request-draft' : 'pull-request-open', error);
      }
    },

    async updatePullRequest(number, { title, body }) {
      try {
        await change('PATCH', `repos/${repository}/pulls/${number}`, { title, body });
      } catch (error) {
        throw failed('pull-request-update', error);
      }
    },

    async convertToDraft(nodeId) {
      if (nodeId === '') throw new PublishError('pull-request-draft', 'GitHub did not name the pull request.');
      try {
        const answer = await change('POST', 'graphql', { query: CONVERT_TO_DRAFT, variables: { id: nodeId } });
        if (fieldAt(answer, ['data', 'convertPullRequestToDraft', 'pullRequest', 'isDraft']) !== true) throw new TypeError('no draft');
      } catch (error) {
        throw failed('pull-request-draft', error);
      }
    },
  };
}
