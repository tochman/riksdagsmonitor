/**
 * @module scripts/newsroom/review/report
 * @description Reads a reviewer's reply (US-0209: FR2.1 to FR2.6, FR3.1,
 * FR3.2, FR6.1). Known fields are copied into a new object, with every text
 * redacted and cut. A reply that cannot be read gives a reason, and never an
 * empty list of findings. Pure functions only.
 */

import { FieldError, readList, readObject, readText } from '../analyse/handoff.js';
import { outcomeText } from '../analyse/outcome.js';
import { isRecord } from '../bundle/guards.js';
import type { Outcome } from '../shared/types.js';
import { holdsWords, plainWords } from '../translate/quotations.js';
import {
  MAX_EXPLANATION_CHARS,
  MAX_QUOTE_CHARS,
  MAX_REVIEW_FINDINGS,
  MAX_UNDERSTOOD_CHARS,
  REVIEW_GRADES,
  REVIEW_KINDS,
  type ReviewFinding,
  type ReviewGrade,
  type ReviewOutcome,
  type Reviewer,
} from './outcome.js';

/** A longer reply is refused unread; 8,000 output tokens give far less. */
const MAX_REPLY_CHARS = 60_000;

const CALL_FAILURES: Readonly<Record<Outcome, string>> = {
  ok: 'the call gave no text',
  'refused-by-budget': 'there was not enough money left for the call',
  'input-too-large': 'the material is too long for one call',
  'count-failed': 'the length of the material could not be measured',
  'out-of-time': 'there was not enough time left for the call',
  truncated: 'the answer was cut off because it was too long',
  refusal: 'Claude refused to answer',
  'api-error': 'the call to Claude failed',
  timeout: 'Claude did not answer in time',
  'monthly-limit': 'the monthly limit for Claude is reached',
};

/** Why a call gave no answer, for a person, with the outcome's name in the run log. */
export function callFailure(outcome: Outcome): string {
  return `${CALL_FAILURES[outcome]} (${outcome})`;
}

/** What one reviewer reported: every finding, sorted A, B, C. */
export interface ReviewReport {
  /** The cold reader only. */
  understood?: string;
  findings: ReviewFinding[];
}

/** A report, or the first thing wrong with the reply; the detail never holds a text from it. */
export type ReadResult<T> = { ok: true; report: T } | { ok: false; detail: string };

/** Reads the one JSON object of a reply with `read`, which throws a `FieldError` at the first wrong field. */
export function readReply<T>(reply: string, read: (value: Record<string, unknown>) => T): ReadResult<T> {
  if (reply.trim() === '') return { ok: false, detail: 'the reply is empty' };
  if (reply.length > MAX_REPLY_CHARS) return { ok: false, detail: 'the reply is over 60,000 characters and was not read' };
  const value = readObject(reply);
  if (value === undefined) return { ok: false, detail: 'the reply holds no JSON object' };
  try {
    return { ok: true, report: read(value) };
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, detail: `missing or wrong field: ${error.message}` };
    throw error;
  }
}

/** A text that must be there, on one line, redacted and cut. */
export function readLine(value: unknown, field: string, max: number): string {
  return readText(outcomeText(readText(value, field).toWellFormed(), max), field);
}

/** The words of a text as its readers see them: without link targets, the added source comments and Markdown marks. */
export function shownWords(markdown: string): string {
  return plainWords(markdown.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\]\([^()\s]*\)/g, '] '));
}

/** A quotation, and whether it stands in the text with these words. It is looked up before it is cut. */
export function readQuote(value: unknown, field: string, words: string): Pick<ReviewFinding, 'quote' | 'quoteFound'> {
  if (value !== undefined && value !== null && typeof value !== 'string') throw new FieldError(field);
  const full = (value ?? '').toWellFormed();
  const wanted = shownWords(full);
  const quote = outcomeText(full, MAX_QUOTE_CHARS);
  return { quote, quoteFound: quote !== '' && wanted !== '' && holdsWords(words, wanted) };
}

function readGrade(value: unknown, field: string): ReviewGrade {
  const grade = REVIEW_GRADES.find((name) => name === value);
  if (grade === undefined) throw new FieldError(field);
  return grade;
}

function readFinding(value: unknown, field: string, words: string): ReviewFinding {
  if (!isRecord(value)) throw new FieldError(field);
  const grade = readGrade(value.grade, `${field}.grade`);
  const kind = REVIEW_KINDS.find((name) => name === value.kind) ?? 'other';
  return {
    // The run's material is often too short to decide, which is no proof against the article (FR3.2).
    grade: kind === 'cannot-be-checked' && grade === 'A' ? 'B' : grade,
    kind,
    ...readQuote(value.quote, `${field}.quote`, words),
    explanation: readLine(value.explanation, `${field}.explanation`, MAX_EXPLANATION_CHARS),
  };
}

/** Reads a reviewer's reply; `text` is the article as it was sent. */
export function readReview(reply: string, reviewer: Reviewer, text: string): ReadResult<ReviewReport> {
  return readReply(reply, (value) => {
    const words = shownWords(text);
    const understood = reviewer === 'cold-reader' ? { understood: readLine(value.understood, 'understood', MAX_UNDERSTOOD_CHARS) } : {};
    const findings = readList(value.findings, 'findings').map((item, index) => readFinding(item, `findings[${index}]`, words));
    return { ...understood, findings: findings.sort((a, b) => REVIEW_GRADES.indexOf(a.grade) - REVIEW_GRADES.indexOf(b.grade)) };
  });
}

/** The outcome of a review that gave a report: its first findings, and a count of the rest. */
export function reportedOutcome(reviewer: Reviewer, { understood, findings }: ReviewReport): ReviewOutcome {
  const rest = findings.slice(MAX_REVIEW_FINDINGS);
  const count = (grade: ReviewGrade): number => rest.filter((finding) => finding.grade === grade).length;
  return {
    reviewer,
    status: 'reported',
    ...(understood === undefined ? {} : { understood }),
    findings: findings.slice(0, MAX_REVIEW_FINDINGS),
    leftOut: { A: count('A'), B: count('B'), C: count('C') },
  };
}
