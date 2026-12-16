/**
 * @module scripts/newsroom/analyse/handoff
 * @description What a specialist hands over, and how it is read from a reply
 * (US-0207, U4: BR1.4 to BR1.6). Known fields are copied into a new object,
 * evidence must point to something the role was given, every address comes
 * from the bundle, and what is too long is cut. Pure functions only.
 */

import { isWebAddress, type ArticleEvidence } from '../../article-feed/evidence.js';
import { isRecord } from '../bundle/guards.js';
import type { ElectionRead } from '../bundle/readers.js';
import type { BundleDocument, ContextFileName, RunWindow } from '../bundle/types.js';
import { oneLine } from '../translate/types.js';
import type { RoleId } from './outcome.js';

/** The largest finished handoff, as JSON, so that six fit in the writer's request. */
export const MAX_HANDOFF_CHARS = 12_000;

export const MAX_SUMMARY_CHARS = 800;
export const MAX_FINDINGS = 8;
export const MAX_STATEMENT_CHARS = 500;
export const MAX_EVIDENCE = 4;
export const MAX_EXCERPT_CHARS = 300;
export const MAX_QUESTIONS = 5;
export const MAX_QUESTION_CHARS = 300;

/** The evidence source that stands for the election result summary. */
export const ELECTION_RESULT_SOURCE = 'election-result';

const CONFIDENCES = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

const TEXT = { type: 'string' } as const;

/** The form of a specialist's answer. Numbers and lengths stand in the instructions, since a schema cannot hold them. */
export const HANDOFF_SCHEMA = {
  type: 'object',
  properties: {
    summary: TEXT,
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          statement: TEXT,
          confidence: { type: 'string', enum: CONFIDENCES },
          evidence: {
            type: 'array',
            items: { type: 'object', properties: { source: TEXT, excerpt: TEXT }, required: ['source', 'excerpt'], additionalProperties: false },
          },
        },
        required: ['statement', 'confidence', 'evidence'],
        additionalProperties: false,
      },
    },
    confidence: { type: 'string', enum: CONFIDENCES },
    openQuestions: { type: 'array', items: TEXT },
  },
  required: ['summary', 'findings', 'confidence', 'openQuestions'],
  additionalProperties: false,
} as const;

/** What a finding rests on. */
export interface Evidence {
  /** A dokId, the name of a context digest, or `election-result`. */
  source: string;
  excerpt: string;
  /** From the bundle, never from the reply; absent for a context digest. */
  url?: string;
}

/** One statement a specialist stands behind. */
export interface Finding {
  statement: string;
  confidence: Confidence;
  evidence: Evidence[];
}

/** One specialist's result, in the one schema all roles share. */
export interface Handoff {
  schemaVersion: 1;
  articleId: string;
  roleId: RoleId;
  summary: string;
  /** Most important first. */
  findings: Finding[];
  confidence: Confidence;
  openQuestions: string[];
  /** What the check cut or dropped, one line each. */
  adjustments: string[];
}

/** The sources a role was given, each with its address when it has one. */
export type HandoffSources = ReadonlyMap<string, string | undefined>;

/** What a role was given to read. */
export interface GivenMaterial {
  /** The article's documents; in an election run the formation documents too. */
  documents: readonly BundleDocument[];
  digests: readonly ContextFileName[];
  election?: ElectionRead;
}

/** The valid evidence sources of a role (BR1.6). */
export function handoffSources({ documents, digests, election }: GivenMaterial): HandoffSources {
  const sources = new Map<string, string | undefined>(documents.map((doc) => [doc.dokId, doc.sourceUrl]));
  for (const name of digests) sources.set(name, undefined);
  if (election?.summary !== undefined) {
    const { sourceFile } = election.summary;
    const file = election.context.resultFiles.find((item) => item.file === sourceFile);
    sources.set(ELECTION_RESULT_SOURCE, file?.pageUrl ?? file?.url);
  }
  return sources;
}

/** A checked handoff, or the first thing wrong with the reply. */
export type HandoffResult = { ok: true; handoff: Handoff } | { ok: false; detail: string };

/** A field is missing or has the wrong type; the message is the field's place, never a text from the reply. */
export class FieldError extends Error {}

/** The reply's one JSON object; text around it is ignored. */
export function readObject(reply: string): Record<string, unknown> | undefined {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start === -1 || end < start) return undefined;
  try {
    const value = JSON.parse(reply.slice(start, end + 1)) as unknown;
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Why {@link readObject} gave nothing: no JSON at all, or JSON with a fault in it. */
export function noObject(reply: string): string {
  return reply.includes('{') ? 'the reply holds JSON that cannot be read' : 'the reply holds no JSON object';
}

/** The name in the list that a value stands for; the API does not promise the capitals of a schema's names. */
export function readName<T extends string>(names: readonly T[], value: unknown): T | undefined {
  return typeof value === 'string' ? names.find((name) => name.toLowerCase() === value.toLowerCase()) : undefined;
}

/** A field that must hold a text. */
export function readText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new FieldError(field);
  return value;
}

/** A field that must hold a list. */
export function readList(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new FieldError(field);
  return value;
}

function readConfidence(value: unknown, field: string): Confidence {
  const known = readName(CONFIDENCES, value);
  if (known === undefined) throw new FieldError(field);
  return known;
}

function readEvidence(value: unknown, field: string): Evidence {
  if (!isRecord(value) || typeof value.source !== 'string' || typeof value.excerpt !== 'string') throw new FieldError(field);
  return { source: value.source.trim(), excerpt: value.excerpt };
}

function readFinding(value: unknown, field: string): Finding {
  if (!isRecord(value)) throw new FieldError(field);
  return {
    statement: readText(value.statement, `${field}.statement`),
    confidence: readConfidence(value.confidence, `${field}.confidence`),
    evidence: readList(value.evidence, `${field}.evidence`).map((item, index) => readEvidence(item, `${field}.evidence[${index}]`)),
  };
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** Drops findings from the end until the finished handoff fits, keeping one. */
function fit(handoff: Handoff): Handoff {
  for (let dropped = 0; ; dropped += 1) {
    const findings = handoff.findings.slice(0, handoff.findings.length - dropped);
    const adjustments = dropped === 0
      ? handoff.adjustments
      : [...handoff.adjustments, `${plural(dropped, 'finding', 'findings')} dropped to keep the handoff within 12,000 characters`];
    const fitted = { ...handoff, findings, adjustments };
    if (findings.length === 1 || JSON.stringify(fitted).length <= MAX_HANDOFF_CHARS) return fitted;
  }
}

/** Drops what rests on nothing given, fills in the addresses, then cuts (BR1.6 before BR1.5). */
function finish(found: Omit<Handoff, 'adjustments'>, sources: HandoffSources): HandoffResult {
  const adjustments: string[] = [];
  let cutTexts = 0;
  const cut = (value: string, max: number): string => {
    const text = value.toWellFormed().trim();
    if (text.length > max) cutTexts += 1;
    return oneLine(text, max);
  };

  const known = found.findings.map((finding) => ({ ...finding, evidence: finding.evidence.filter((item) => sources.has(item.source)) }));
  // The source's name is left out on purpose: the writer reads these lines, and an invented dok_id must not reach it.
  const unknown = found.findings.flatMap((finding) => finding.evidence).length - known.flatMap((finding) => finding.evidence).length;
  if (unknown > 0) adjustments.push(`${plural(unknown, 'evidence item', 'evidence items')} dropped: source not given to this role`);
  const supported = known.filter((finding) => finding.evidence.length > 0);
  if (supported.length === 0) return { ok: false, detail: 'no finding rests on a source the role was given' };
  if (supported.length < known.length) adjustments.push(`${plural(known.length - supported.length, 'finding', 'findings')} dropped: no evidence left`);

  const first = supported.slice(0, MAX_FINDINGS);
  const longLists = first.filter((finding) => finding.evidence.length > MAX_EVIDENCE).length;
  const summary = cut(found.summary, MAX_SUMMARY_CHARS);
  const findings = first.map((finding) => ({
    ...finding,
    statement: cut(finding.statement, MAX_STATEMENT_CHARS),
    evidence: finding.evidence.slice(0, MAX_EVIDENCE).map(({ source, excerpt }): Evidence => {
      const url = sources.get(source);
      return { source, excerpt: cut(excerpt, MAX_EXCERPT_CHARS), ...(url === undefined ? {} : { url }) };
    }),
  }));
  const openQuestions = found.openQuestions.slice(0, MAX_QUESTIONS).map((question) => cut(question, MAX_QUESTION_CHARS));
  if (supported.length > MAX_FINDINGS) adjustments.push(`findings cut from ${supported.length} to ${MAX_FINDINGS}`);
  if (longLists > 0) adjustments.push(`evidence cut to ${MAX_EVIDENCE} items in ${plural(longLists, 'finding', 'findings')}`);
  if (found.openQuestions.length > MAX_QUESTIONS) adjustments.push(`open questions cut from ${found.openQuestions.length} to ${MAX_QUESTIONS}`);
  if (cutTexts > 0) adjustments.push(`${plural(cutTexts, 'text', 'texts')} cut to the maximum length`);
  return { ok: true, handoff: fit({ ...found, summary, findings, openQuestions, adjustments }) };
}

/**
 * Reads a specialist's reply against the schema. The ids and every address
 * are set here; such fields in the reply are ignored.
 */
export function readHandoff(reply: string, identity: { articleId: string; roleId: RoleId }, sources: HandoffSources): HandoffResult {
  const value = readObject(reply);
  if (value === undefined) return { ok: false, detail: noObject(reply) };
  try {
    return finish({
      schemaVersion: 1,
      articleId: identity.articleId,
      roleId: identity.roleId,
      summary: readText(value.summary, 'summary'),
      findings: readList(value.findings, 'findings').map((item, index) => readFinding(item, `findings[${index}]`)),
      confidence: readConfidence(value.confidence, 'confidence'),
      openQuestions: readList(value.openQuestions, 'openQuestions').map((item) => readText(item, 'openQuestions')),
    }, sources);
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, detail: `missing or wrong field: ${error.message}` };
    throw error;
  }
}

/** What an article's evidence is made from. */
interface EvidenceArticle {
  articleId: string;
  window: Pick<RunWindow, 'start' | 'end'>;
  documents: readonly BundleDocument[];
}

/** An address is left out when the check of the evidence would refuse it. */
const address = (url: string | undefined): { url?: string } => (isWebAddress(url) ? { url } : {});

/**
 * What the article rests on, as it is published beside it (US-0210: FR3.1).
 * The adjustments stay behind: they are about the reply and not the article.
 */
export function articleEvidence({ articleId, window, documents }: EvidenceArticle, handoffs: readonly Handoff[]): ArticleEvidence {
  return {
    schemaVersion: 1,
    articleId,
    // An election article also rests on documents from before the run's own period.
    covers: { start: [window.start, ...documents.map(({ published }) => published)].sort()[0], end: window.end },
    documents: documents.map(({ dokId, title, published, sourceUrl }) => ({
      id: dokId, title: oneLine(title, Math.max(title.length, 1)) || dokId, published, ...address(sourceUrl),
    })),
    specialists: handoffs.map(({ roleId, summary, confidence, findings, openQuestions }) => ({
      role: roleId,
      summary,
      confidence,
      findings: findings.map(({ statement, confidence: certainty, evidence }) => ({
        statement,
        confidence: certainty,
        evidence: evidence.map(({ source, excerpt, url }) => ({ source, excerpt, ...address(url) })),
      })),
      openQuestions,
    })),
  };
}
