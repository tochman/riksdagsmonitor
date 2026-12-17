/**
 * @module scripts/newsroom/analyse/parts
 * @description The files an article is made of, and how they are read from a
 * writer's reply (US-0207, U4: BR2.2, NFR4.2). The names come from fixed
 * lists and checked dokIds; a name in a reply is only compared with them and
 * never used. Pure functions only.
 */

import { AGGREGATION_ORDER } from '../../render-lib/aggregator/order.js';
import { oneLine } from '../translate/types.js';

/** The file that holds the title and the opening. */
export const BRIEF_FILE = 'executive-brief.md';

/** The files of every article. */
export const ORDINARY_FILES = [
  BRIEF_FILE,
  'synthesis-summary.md',
  'intelligence-assessment.md',
  'forward-indicators.md',
  'risk-assessment.md',
] as const;

/** The files an election article has as well. */
export const ELECTION_FILES = [
  'pestle-analysis.md',
  'wildcards-blackswans.md',
  'quantitative-swot.md',
  'political-stride-assessment.md',
  'cycle-trajectory.md',
] as const;

/** Notes are written only for this many documents, the most significant ones. */
export const MAX_NOTES = 5;

/** The least number of notes, when there are that many documents. */
export const MIN_NOTES = 3;

/** A longer writer's reply is refused unread; 16,000 output tokens give far less. */
export const MAX_WRITER_REPLY_CHARS = 120_000;

/** The files one article may and must have. */
export interface ArticleParts {
  required: readonly string[];
  /** The document notes that may be written. */
  notes: readonly string[];
  minNotes: number;
}

/** The parts of an article on these documents, the most significant first. */
export function articleParts({ electionMode, dokIds }: { electionMode: boolean; dokIds: readonly string[] }): ArticleParts {
  const notes = dokIds.slice(0, MAX_NOTES).map((dokId) => `documents/${dokId}-analysis.md`);
  const files: readonly string[] = electionMode ? [...ORDINARY_FILES, ...ELECTION_FILES] : ORDINARY_FILES;
  // The aggregator drops or misplaces a file it has no place for.
  const unknown = files.find((name) => !AGGREGATION_ORDER.includes(name));
  if (unknown !== undefined) throw new Error(`${unknown} is not in the aggregator's order list`);
  return { required: files, notes, minNotes: Math.min(MIN_NOTES, notes.length) };
}

/** What a reply holds. */
export interface ReadReply {
  /** The listed files with text, in the order of the parts. */
  files: ReadonlyMap<string, string>;
  /** What is wrong, one line each. */
  failures: string[];
  /** True when every file that is needed is there. */
  complete: boolean;
}

const FILE_START = /^<<<FILE (.+)>>>[ \t]*$/;
const FILE_END = /^<<<END FILE>>>[ \t]*$/;

/** Longest name from a reply that is shown in a failure. */
const MAX_SHOWN_NAME = 100;

/**
 * The aggregator reads a block between `---` lines at the start of a file as
 * front matter, and its parser can run one marked as JavaScript. A reply is
 * never run, so such a file is not written at all.
 */
const FRONT_MATTER = /^\s*---/;

/** The files as a writer's reply, so that a corrected article goes through the same check as a new one. */
export function replyOf(files: ReadonlyMap<string, string>): string {
  return [...files].map(([name, text]) => `<<<FILE ${name}>>>\n${text.trim()}\n<<<END FILE>>>`).join('\n');
}

/** Cuts the reply at its marker lines; a file without an end marker gets no text. */
function cutFiles(reply: string): { name: string; text?: string }[] {
  const found: { name: string; text?: string }[] = [];
  let open: { name: string; lines: string[] } | undefined;
  for (const line of reply.split(/\r\n?|\n/)) {
    const start = FILE_START.exec(line);
    if (start !== null) {
      if (open !== undefined) found.push({ name: open.name });
      open = { name: start[1], lines: [] };
    } else if (FILE_END.test(line)) {
      if (open !== undefined) found.push({ name: open.name, text: open.lines.join('\n').trim() });
      open = undefined;
    } else {
      open?.lines.push(line);
    }
  }
  if (open !== undefined) found.push({ name: open.name });
  return found;
}

/** Reads the files of a writer's reply; text outside the markers is ignored. */
export function readReply(reply: string, parts: ArticleParts): ReadReply {
  if (reply.length > MAX_WRITER_REPLY_CHARS) {
    return { files: new Map(), failures: ['the reply is over 120,000 characters and was not read'], complete: false };
  }
  const allowed = [...parts.required, ...parts.notes];
  const texts = new Map<string, string>();
  const seen = new Set<string>();
  const failures: string[] = [];
  for (const { name, text } of cutFiles(reply)) {
    const listed = allowed.find((entry) => entry === name);
    if (listed === undefined) failures.push(`${oneLine(name, MAX_SHOWN_NAME)} is not a file of this article`);
    else if (seen.has(listed)) failures.push(`the file ${listed} stands more than once`);
    else if (text === undefined) failures.push(`the file ${listed} has no <<<END FILE>>> line`);
    else if (text === '') failures.push(`the file ${listed} is empty`);
    else if (FRONT_MATTER.test(text)) failures.push(`the file ${listed} starts with ---, which is not allowed`);
    else texts.set(listed, `${text}\n`);
    if (listed !== undefined) seen.add(listed);
  }
  for (const name of parts.required) if (!seen.has(name)) failures.push(`the file ${name} is missing`);
  const notes = parts.notes.filter((name) => texts.has(name)).length;
  if (notes < parts.minNotes) {
    failures.push(`${notes} document ${notes === 1 ? 'note' : 'notes'}, but at least ${parts.minNotes} are needed, from: ${parts.notes.join(', ')}`);
  }
  return {
    files: new Map(allowed.flatMap((name) => {
      const text = texts.get(name);
      return text === undefined ? [] : [[name, text] as const];
    })),
    failures,
    complete: notes >= parts.minNotes && parts.required.every((name) => texts.has(name)),
  };
}
