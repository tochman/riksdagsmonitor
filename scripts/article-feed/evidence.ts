/**
 * @module scripts/article-feed/evidence
 * @description The evidence file of an article, `evidence.json` in its folder
 * (US-0210: FR3): the period it covers, the documents it was written from and
 * what each specialist found. The newsroom writes it, the publish job checks
 * it, and the feed gives it to other publications. It is published as it is,
 * so it may hold the fields below and no others. Pure functions only.
 */

/** The file's name, beside `article.md`. It is no source of the article, so the article never lists it. */
export const EVIDENCE_FILE = 'evidence.json';

const CONFIDENCES = ['high', 'medium', 'low'] as const;
type Confidence = (typeof CONFIDENCES)[number];

/** What a finding rests on: a document's id, or the name of a data source such as `imf`. */
interface FindingSource {
  source: string;
  /** The source's own words. */
  excerpt: string;
  url?: string;
}

/** What one specialist found, in the specialist's own words. */
interface SpecialistEvidence {
  role: string;
  summary: string;
  confidence: Confidence;
  findings: { statement: string; confidence: Confidence; evidence: FindingSource[] }[];
  openQuestions: string[];
}

/** A document the article was written from. */
interface SourceDocument {
  id: string;
  title: string;
  published: string;
  /** Missing when the source gave none. */
  url?: string;
}

/** A finding that was wrong and was corrected by hand. */
interface CorrectedStatement {
  role: string;
  /** As it now stands in the findings. */
  statement: string;
  reason: string;
}

export interface ArticleEvidence {
  schemaVersion: 1;
  articleId: string;
  /** The first and the last day of the documents. */
  covers: { start: string; end: string };
  documents: SourceDocument[];
  specialists: SpecialistEvidence[];
  corrections?: CorrectedStatement[];
}

/** What is wrong with a value, named by its place, or undefined when nothing is. */
export type Check = (value: unknown, place: string) => string | undefined;

/** True for a day that exists, as YYYY-MM-DD. */
function isDay(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** True for an http(s) address without spaces, quotes or hidden characters. */
export function isWebAddress(value: unknown): value is string {
  return typeof value === 'string' && /^https?:\/\/[^\s\p{C}"'<>]+$/u.test(value);
}

const rule = (test: (value: unknown) => boolean, wanted: string): Check => (value, place) => (test(value) ? undefined : `${place} is not ${wanted}`);

export const text = rule((value) => typeof value === 'string' && value.trim() !== '', 'a text');
export const day = rule(isDay, 'a day');
export const oneOf = (...values: readonly unknown[]): Check => rule((value) => values.includes(value), values.join(', ').replace(/, ([^,]+)$/, ' or $1'));
export const optional = (check: Check): Check => (value, place) => (value === undefined ? undefined : check(value, place));

function firstProblem<T>(items: Iterable<T>, check: (item: T) => string | undefined): string | undefined {
  for (const item of items) {
    const problem = check(item);
    if (problem !== undefined) return problem;
  }
  return undefined;
}

export const listOf = (check: Check): Check => (value, place) => (
  Array.isArray(value) ? firstProblem(value.entries(), ([index, item]) => check(item, `${place}[${index}]`)) : `${place} is not a list`
);

/** An object with these fields and no other. */
export const fields = (checks: Readonly<Record<string, Check>>): Check => (value, place) => {
  const name = place === '' ? 'it' : place;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return `${name} is not an object`;
  if (Object.keys(value).some((key) => !Object.hasOwn(checks, key))) return `${name} has an unknown field`;
  return firstProblem(Object.entries(checks), ([key, check]) => check((value as Record<string, unknown>)[key], place === '' ? key : `${place}.${key}`));
};

const anyString = rule((value) => typeof value === 'string', 'a text');
const address = rule(isWebAddress, 'a web address');
const confidence = oneOf(...CONFIDENCES);

const evidenceFields = fields({
  schemaVersion: oneOf(1),
  articleId: text,
  covers: fields({ start: day, end: day }),
  documents: listOf(fields({ id: text, title: text, published: day, url: optional(address) })),
  specialists: listOf(fields({
    role: text,
    summary: text,
    confidence,
    findings: listOf(fields({
      statement: text,
      confidence,
      evidence: listOf(fields({ source: text, excerpt: anyString, url: optional(address) })),
    })),
    openQuestions: listOf(text),
  })),
  corrections: optional(listOf(fields({ role: text, statement: text, reason: text }))),
});

/** What no single field shows. */
function contentProblem({ covers, specialists, corrections = [] }: ArticleEvidence): string | undefined {
  if (covers.end < covers.start) return 'covers ends before it starts';
  return firstProblem(corrections.entries(), ([index, { role, statement }]) => (
    specialists.some((item) => item.role === role && item.findings.some((finding) => finding.statement === statement))
      ? undefined
      : `corrections[${index}].statement is not a statement of ${role}`
  ));
}

/** Reads an evidence file and checks that it belongs to the article; throws when it does not fit. */
export function parseEvidence(json: string, articleId: string): ArticleEvidence {
  const refuse = (problem: string): Error => new Error(`${EVIDENCE_FILE} of ${articleId}: ${problem}`);
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw refuse('it is not JSON');
  }
  const problem = evidenceFields(value, '');
  if (problem !== undefined) throw refuse(problem);
  const evidence = value as ArticleEvidence;
  if (evidence.articleId !== articleId) throw refuse('it belongs to another article');
  const wrong = contentProblem(evidence);
  if (wrong !== undefined) throw refuse(wrong);
  return evidence;
}
