/**
 * @module tests/newsroom/publish/fake-github
 * @description Answers `gh api` from memory as GitHub does, and writes down
 * every call. Anything that is not `gh` goes to the runner behind it.
 */

import { CommandError, type RunCommand } from '../../../scripts/newsroom/publish/command.js';

export const REPOSITORY = 'owner/site';

/** A pull request as GitHub lists it, with the fields the code reads. */
export interface FakePullRequest {
  number: number;
  state: 'open' | 'closed';
  title: string;
  body: string | null;
  user: { login: string };
  head: { ref: string; repo: { full_name: string } | null };
  base: { ref: string };
  draft: boolean;
  node_id: string;
}

/** One call of `gh api`. */
export interface GitHubCall {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
  args: readonly string[];
  env: Readonly<Record<string, string | undefined>>;
}

/** An answer GitHub gives in place of the normal one; `lost` does the work first. */
export type Trouble = { status: number; message: string } | 'network' | 'lost';

function refusal(status: number, message: string): CommandError {
  return new CommandError('gh', { exitCode: 1, stdout: JSON.stringify({ message }), stderr: `gh: ${message} (HTTP ${status})` });
}

const NETWORK = 'error connecting to api.github.com';

export class FakeGitHub {
  readonly pullRequests: FakePullRequest[] = [];
  readonly calls: GitHubCall[] = [];
  /** Decides per call whether something goes wrong. */
  trouble: (call: GitHubCall) => Trouble | undefined = () => undefined;
  /** The common commit of main and a commit, or undefined when there is none. */
  commonCommit: (commit: string) => string | undefined = () => undefined;
  private readonly next: RunCommand;

  constructor(next: RunCommand = () => Promise.reject(new Error('not a gh command'))) {
    this.next = next;
  }

  /** Adds a pull request from the date's branch, opened by the workflow unless told otherwise. */
  add(ref: string, change: Partial<FakePullRequest> = {}): FakePullRequest {
    const number = 40 + this.pullRequests.length + 1;
    const pullRequest: FakePullRequest = {
      number,
      state: 'open',
      title: 'Newsroom',
      body: '',
      user: { login: 'github-actions[bot]' },
      head: { ref, repo: { full_name: REPOSITORY } },
      base: { ref: 'main' },
      draft: false,
      node_id: `PR_${number}`,
      ...change,
    };
    this.pullRequests.push(pullRequest);
    return pullRequest;
  }

  get open(): FakePullRequest[] {
    return this.pullRequests.filter(({ state }) => state === 'open');
  }

  readonly run: RunCommand = async (file, args, options = {}) => {
    if (file !== 'gh') return this.next(file, args, options);
    const method = args.includes('--method') ? args[args.indexOf('--method') + 1] : 'GET';
    const path = args.find((arg) => arg.startsWith('repos/') || arg === 'graphql') ?? '';
    const call: GitHubCall = {
      method, path, args, env: options.env ?? {}, body: options.input === undefined ? undefined : JSON.parse(options.input) as Record<string, unknown>,
    };
    this.calls.push(call);
    const trouble = this.trouble(call);
    if (trouble === 'network') throw new CommandError('gh', { exitCode: 1, stderr: NETWORK });
    if (typeof trouble === 'object') throw refusal(trouble.status, trouble.message);
    const answer = JSON.stringify(this.answer(call));
    if (trouble === 'lost') throw new CommandError('gh', { exitCode: 1, stderr: NETWORK });
    return { stdout: answer, stderr: '' };
  };

  /** The one GraphQL change that the newsroom may ask for. */
  private convertToDraft(body: GitHubCall['body']): unknown {
    const { id } = body?.variables as { id?: unknown };
    const pullRequest = this.open.find((candidate) => candidate.node_id === id);
    if (!String(body?.query).includes('convertPullRequestToDraft') || pullRequest === undefined) throw refusal(200, 'Could not resolve to a node');
    pullRequest.draft = true;
    return { data: { convertPullRequestToDraft: { pullRequest: { isDraft: true } } } };
  }

  private answer({ method, path, body }: GitHubCall): unknown {
    if (method === 'POST' && path === 'graphql') return this.convertToDraft(body);
    const url = new URL(`https://api.github.com/${path}`);
    const rest = url.pathname.slice(`/repos/${REPOSITORY}/`.length);
    if (method === 'GET' && rest === 'pulls') {
      const head = url.searchParams.get('head')?.split(':')[1];
      return this.open.filter(({ head: { ref } }) => ref === head);
    }
    if (method === 'GET' && rest.startsWith('compare/main...')) {
      const commit = this.commonCommit(rest.slice('compare/main...'.length));
      if (commit === undefined) throw refusal(404, 'No common ancestor');
      return { merge_base_commit: { sha: commit } };
    }
    if (method === 'POST' && rest === 'pulls') {
      const ref = String(body?.head);
      if (this.open.some(({ head }) => head.ref === ref && head.repo?.full_name === REPOSITORY)) throw refusal(422, 'A pull request already exists');
      return this.add(ref, { title: String(body?.title), body: String(body?.body), base: { ref: String(body?.base) }, draft: body?.draft === true });
    }
    const pullRequest = this.pullRequests.find(({ number }) => rest === `pulls/${number}`);
    if (method === 'PATCH' && pullRequest !== undefined) return Object.assign(pullRequest, body);
    throw refusal(404, 'Not Found');
  }
}
