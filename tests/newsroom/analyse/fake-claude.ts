/**
 * @module tests/newsroom/analyse/fake-claude
 * @description A Claude that answers well, with replies built from the
 * request: handoffs on the documents it was sent, an article on them, and a
 * Swedish version. {@link FakeGateway} stands in for U1's gateway, and
 * {@link FakeClient} for the API client behind the real one.
 */

import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import type {
  CallResult,
  ClaudeClient,
  ClaudeGateway,
  ClaudeReply,
  ClaudeRequest,
  ClaudeUsage,
  SendParams,
} from '../../../scripts/newsroom/claude/gateway.js';
import type { CallKind, Outcome } from '../../../scripts/newsroom/shared/types.js';
import { makeCallRecord } from '../helpers.js';
import { goodFiles, replyWith } from './articles.js';

/** The text of a request's user message. */
export function messageOf(request: ClaudeRequest): string {
  const { content } = request.messages[0];
  return typeof content === 'string' ? content : content.map((block) => block.text).join('');
}

/** The text of a request's system part. */
export function systemOf({ system = '' }: ClaudeRequest): string {
  return typeof system === 'string' ? system : system.map((block) => block.text).join('');
}

/** The text of one data block, or undefined when the request has none of that name. */
export function blockOf(request: ClaudeRequest, name: string): string | undefined {
  const message = messageOf(request);
  const start = message.indexOf(`<<<${name}>>>\n`);
  return start === -1 ? undefined : message.slice(start + name.length + 7, message.indexOf(`\n<<<END ${name}>>>`, start));
}

function listedDocuments(request: ClaudeRequest): { dokId: string; address?: string }[] {
  return (blockOf(request, 'DOCUMENTS') ?? '').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line) as { dokId: string; address?: string });
}

/** A specialist's valid handoff on the first documents it was sent. */
export function goodHandoff(request: ClaudeRequest): string {
  return JSON.stringify({
    summary: 'The documents ask for more money for rail upkeep.',
    findings: listedDocuments(request).slice(0, 3).map(({ dokId }) => ({
      statement: 'The state would pay more for rail upkeep from 2027.',
      confidence: 'high',
      evidence: [{ source: dokId, excerpt: 'Regeringen föreslår 4,5 miljarder kronor till underhåll.' }],
    })),
    confidence: 'medium',
    openQuestions: ['Who pays for the buses?'],
  });
}

/** A writer's good reply on the documents in its list. */
export function goodArticle(request: ClaudeRequest): string {
  const documents = listedDocuments(request).map(({ dokId, address = '' }) => ({ dokId, address }));
  const documentType = /"articleId":"\d{4}-\d{2}-\d{2}-([A-Za-z-]+)"/.exec(messageOf(request))?.[1] as ArticleType;
  return replyWith(goodFiles({ documentType, documents }));
}

const SWEDISH_WORDS: Readonly<Record<string, string>> = { billion: 'miljarder', January: 'januari', February: 'februari', March: 'mars' };

/** A text with the same marks, links and figures, and every other word a Swedish one. */
function inSwedish(text: string): string {
  return text.replace(
    /<!--[\s\S]*?--!?>|\]\([^)]*\)|`[^`]*`|https?:\/\/\S+|\d{4}\/\d{2}:\w+|\b[A-Z]{2}\d\w+|(\d)\.(\d)|[A-Za-z]+(?:['’][a-z]+)?/g,
    (match, whole?: string, decimals?: string) => {
      if (whole !== undefined) return `${whole},${decimals}`;
      return /^[A-Za-z'’]+$/.test(match) ? SWEDISH_WORDS[match] ?? 'ord' : match;
    },
  );
}

/** A translator's good reply. */
export function goodTranslation(request: ClaudeRequest): string {
  return ['TITLE', 'DESCRIPTION', 'ARTICLE']
    .map((name) => `<<<${name}>>>\n${inSwedish(blockOf(request, name) ?? '')}\n<<<END ${name}>>>`)
    .join('\n');
}

/** The writer's answer that rejects every finding. */
function goodCorrection(request: ClaudeRequest): string {
  const findings = (blockOf(request, 'FINDINGS') ?? '').split('\n').map((line) => (JSON.parse(line) as { number: number }).number);
  return JSON.stringify({ answers: [{ findings, reason: 'HD03101 says so.', decision: 'rejected', alsoIn: [], changes: [] }] });
}

/** A source reviewer's report without findings, with an answer for every claim it was sent. */
function goodSourceReview(request: ClaudeRequest): string {
  const claims = (blockOf(request, 'CLAIMS') ?? '').split('\n').filter((line) => line !== '')
    .map((line) => ({ number: (JSON.parse(line) as { number: number }).number, basis: 'HD03101 says so.', verdict: 'holds' }));
  return JSON.stringify({ claims, findings: [] });
}

/** A cold reader's report without findings. */
const GOOD_COLD_REVIEW = JSON.stringify({ understood: 'The state would pay more for rail upkeep from 2027.', findings: [] });

const GOOD_REPLIES: Readonly<Record<CallKind, (request: ClaudeRequest) => string>> = {
  specialist: goodHandoff,
  writer: goodArticle,
  'writer-repair': goodArticle,
  translation: goodTranslation,
  'translation-repair': goodTranslation,
  'cold-review': () => GOOD_COLD_REVIEW,
  'source-review': goodSourceReview,
  correction: goodCorrection,
  'weekly-review': () => JSON.stringify({ summary: 'The week is even in tone.', findings: [] }),
};

/** The good reply to any request of the newsroom. */
export function goodReply(kind: CallKind, request: ClaudeRequest): string {
  return GOOD_REPLIES[kind](request);
}

/** One call as the gateway got it. */
export interface GatewayCall {
  kind: CallKind;
  agent: string;
  articleId: string | undefined;
  request: ClaudeRequest;
}

/** A reply's text, the outcome of a failed call, or an error to throw; undefined for the good reply. */
export type Answer = string | { outcome: Exclude<Outcome, 'ok'> } | Error | undefined;

/** A gateway that answers as told. */
export class FakeGateway implements Pick<ClaudeGateway, 'callClaude'> {
  readonly calls: GatewayCall[] = [];
  /** Most calls that were open at the same time, and calls open now. */
  mostOpen = 0;
  open = 0;
  private readonly answer: (call: GatewayCall) => Answer;

  constructor(answer: (call: GatewayCall) => Answer = () => undefined) {
    this.answer = answer;
  }

  /** How many calls of each kind were made. */
  get kinds(): Partial<Record<CallKind, number>> {
    const counts: Partial<Record<CallKind, number>> = {};
    for (const { kind } of this.calls) counts[kind] = (counts[kind] ?? 0) + 1;
    return counts;
  }

  async callClaude(kind: CallKind, agent: string, articleId: string | undefined, request: ClaudeRequest): Promise<CallResult> {
    const call: GatewayCall = { kind, agent, articleId, request };
    this.calls.push(call);
    this.open += 1;
    this.mostOpen = Math.max(this.mostOpen, this.open);
    await new Promise((resolve) => { setImmediate(resolve); });
    this.open -= 1;
    const answer = this.answer(call) ?? goodReply(kind, request);
    if (answer instanceof Error) throw answer;
    if (typeof answer !== 'string') return { ok: false, outcome: answer.outcome };
    const reply: ClaudeReply = { content: [{ type: 'text', text: answer }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } };
    return { ok: true, reply, text: answer, record: makeCallRecord({ kind, agent }) };
  }
}

/** The call kind of a request as the API client sees it. */
function kindOf(params: SendParams): CallKind {
  const { model, max_tokens: maxTokens } = params;
  const hasDocuments = blockOf(params, 'DOCUMENTS') !== undefined;
  if (model.includes('opus')) return maxTokens === 8_000 ? 'correction' : 'writer';
  if (maxTokens === 6_000) return hasDocuments ? 'specialist' : 'cold-review';
  if (maxTokens === 8_000) return hasDocuments ? 'source-review' : 'weekly-review';
  return 'translation';
}

/** What a test may do with one request to the API. */
export interface ClientAnswer {
  text?: string;
  usage?: Partial<ClaudeUsage>;
}

/** An API client that answers well; it counts 3 characters as one token. */
export class FakeClient implements ClaudeClient {
  readonly sent: { kind: CallKind; params: SendParams }[] = [];
  private readonly answer: (kind: CallKind, params: SendParams) => ClientAnswer | undefined;

  /** `answer` may change a reply, or throw as the API would. */
  constructor(answer: (kind: CallKind, params: SendParams) => ClientAnswer | undefined = () => undefined) {
    this.answer = answer;
  }

  countTokens(params: { messages: unknown; system?: unknown }): Promise<{ input_tokens: number }> {
    return Promise.resolve({ input_tokens: Math.ceil(JSON.stringify(params).length / 3) });
  }

  stream(params: SendParams): { finalMessage(): Promise<ClaudeReply> } {
    const kind = kindOf(params);
    this.sent.push({ kind, params });
    return {
      finalMessage: async () => {
        const { text = goodReply(kind, params), usage = {} } = this.answer(kind, params) ?? {};
        return { content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1_000, output_tokens: 1_000, ...usage } };
      },
    };
  }
}
