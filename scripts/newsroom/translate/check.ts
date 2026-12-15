/**
 * @module scripts/newsroom/translate/check
 * @description Checks a Swedish article against its English source (BR2.1 to
 * BR2.8): headings, link targets, document references, figures, blocks,
 * length, quotations and leftover English. It is a pure comparison of two texts, with no
 * file, network or clock access. Every check runs and reports, in a fixed
 * order; only a text over {@link MAX_CHECK_CHARS} is not read at all. The
 * translator and the command both use {@link checkTranslation}.
 */

import { countWords } from '../../validators/executive-brief-translations/counters/words.js';
import { extractDokIds } from '../../validators/executive-brief-translations/extractors/dok-ids.js';
import { findBannedEnglishPhrases } from '../../validators/executive-brief-translations/rules/banned-english.js';
import { readMarkdown, type Fence, type Heading, type MarkdownText } from '../../render-lib/markdown/markdown-readers.js';
import { compareFigures, readFigures, type FigureLanguage, type FigureToken } from './figures.js';
import { checkQuotations } from './quotations.js';
import {
  MAX_CHECK_CHARS,
  boundMismatches,
  makeMismatch,
  oneLine,
  type CheckedTexts,
  type Mismatch,
  type MismatchCheck,
  type TranslationCheckResult,
} from './types.js';

/** One version of the article, read once for all checks. */
interface Side {
  body: MarkdownText;
  /** The body's text, safe for the shared helpers that strip fences and comments themselves. */
  text: string;
  /** The title and description that both versions have. */
  headLines: string[];
}

/** How the number of times differs per key, in order of appearance. */
function differences(english: ReadonlyMap<string, number>, swedish: ReadonlyMap<string, number>): { kind: 'missing' | 'extra'; key: string; times: number }[] {
  const more = (kind: 'missing' | 'extra', a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>) => (
    [...a].map(([key, times]) => ({ kind, key, times: times - (b.get(key) ?? 0) })).filter(({ times }) => times > 0)
  );
  return [...more('missing', english, swedish), ...more('extra', swedish, english)];
}

function countEach(items: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

/** One mismatch per key, with the number of times when it is more than one. */
function countMismatches(check: MismatchCheck, english: ReadonlyMap<string, number>, swedish: ReadonlyMap<string, number>): Mismatch[] {
  return differences(english, swedish).map(({ kind, key, times }) => (
    makeMismatch(check, kind, times === 1 ? key : `${oneLine(key, 150)} (${times} times)`)
  ));
}

/** A mismatch when two numbers differ, or none. */
function numberMismatch(what: string, english: number, swedish: number): Mismatch[] {
  if (english === swedish) return [];
  return [makeMismatch('blocks', english > swedish ? 'missing' : 'extra', `${what}: English ${english}, Swedish ${swedish}`)];
}

function checkHeadings(english: readonly Heading[], swedish: readonly Heading[]): Mismatch[] {
  const length = Math.max(english.length, swedish.length);
  for (let index = 0; index < length; index += 1) {
    const [source, translated] = [english[index], swedish[index]] as (Heading | undefined)[];
    if (source?.level === translated?.level) continue;
    const show = (heading: Heading | undefined): string => (
      heading === undefined ? 'none' : `"${'#'.repeat(heading.level)} ${oneLine(heading.text, 60)}"`
    );
    let kind: Mismatch['kind'] = 'different';
    if (source === undefined) kind = 'extra';
    else if (translated === undefined) kind = 'missing';
    return [makeMismatch('headings', kind, `at heading ${index + 1}: English ${show(source)}, Swedish ${show(translated)}`)];
  }
  return [];
}

/** A parliamentary number such as 2025/26:139 or 2025/26:JuU44. */
const PARLIAMENTARY_NUMBER = /(?<!\d)\d{4}\/(?:\d{4}|\d{2}):[A-Za-zÅÄÖåäö]{0,6}\d{1,5}(?!\d)/g;

function checkReferences(english: Side, swedish: Side): Mismatch[] {
  const read = ({ text, headLines }: Side): Map<string, number> => {
    const whole = [text, ...headLines].join('\n\n');
    return countEach([...extractDokIds(whole), ...new Set(whole.match(PARLIAMENTARY_NUMBER) ?? [])]);
  };
  return countMismatches('document-references', read(english), read(swedish));
}

function checkFigures(english: Side, swedish: Side): Mismatch[] {
  const read = ({ body, headLines }: Side, language: FigureLanguage): FigureToken[] => (
    [body.prose, ...headLines].flatMap((text) => readFigures(text.replace(PARLIAMENTARY_NUMBER, ' '), language))
  );
  const { missing, extra, tooManyAmbiguous } = compareFigures(read(english, 'en'), read(swedish, 'sv'));
  const none = new Map<string, number>();
  return [
    // First, so that the bound on the list never cuts the reason off.
    ...(tooManyAmbiguous ? [makeMismatch('figures', 'different', 'too many ambiguous figures to compare')] : []),
    ...countMismatches('figures', countEach(missing), none),
    ...countMismatches('figures', none, countEach(extra)),
  ];
}

function checkFence(english: Fence, swedish: Fence, number: number): Mismatch[] {
  const versus = (what: string, a: string, b: string): Mismatch[] => (
    a === b ? [] : [makeMismatch('blocks', 'different', `${what} of fence ${number}: English "${oneLine(a, 60)}", Swedish "${oneLine(b, 60)}"`)]
  );
  const numbers = differences(countEach(english.numbers), countEach(swedish.numbers));
  return [
    ...versus('language', english.language, swedish.language),
    ...(english.language === swedish.language ? versus('first line', english.firstLine, swedish.firstLine) : []),
    ...numbers.map(({ kind, key }) => makeMismatch('blocks', kind, `number ${oneLine(key, 60)} in fence ${number}`)),
  ];
}

function checkBlocks(english: MarkdownText, swedish: MarkdownText): Mismatch[] {
  const sameFences = english.fences.length === swedish.fences.length;
  const tags = new Set([...english.tags.keys(), ...swedish.tags.keys()]);
  return [
    ...numberMismatch('table rows', english.tableRows, swedish.tableRows),
    ...numberMismatch('code fences', english.fences.length, swedish.fences.length),
    // With a fence too many or too few, comparing them one by one would only give noise.
    ...(sameFences ? english.fences.flatMap((fence, index) => checkFence(fence, swedish.fences[index], index + 1)) : []),
    ...[...tags].flatMap((tag) => numberMismatch(`HTML tag <${oneLine(tag, 60)}>`, english.tags.get(tag) ?? 0, swedish.tags.get(tag) ?? 0)),
  ];
}

/** The brief validator's limit: at most 25 % more or fewer words (BR2.6). */
function checkLength(english: Side, swedish: Side): Mismatch[] {
  const [source, translated] = [countWords(english.text), countWords(swedish.text)];
  if (Math.abs(translated - source) * 4 <= source) return [];
  return [makeMismatch('length', 'different', `${translated} words, English ${source}`)];
}

const HEAD_FIELDS = ['title', 'description'] as const;
/** A Markdown link target or a web address; bounded, because the text may be hostile. */
const HEAD_LINK = /\]\([^)\s]{0,300}\)?|(?:https?:\/\/|www\.)[^\s<>"]{0,300}/gi;
const HEAD_HTML = /<[a-z/!][^<>]{0,300}>?/gi;
/** What the page shows of each; it cuts off the rest. */
const MAX_HEAD_CHARS = { title: 70, description: 200 } as const;

/**
 * The title and description are plain text in the front matter, so links and
 * HTML are read as written, not as Markdown. A Swedish one is checked also
 * when there is no English one.
 */
function checkHeadTexts(english: CheckedTexts, swedish: CheckedTexts, check: 'links' | 'blocks' | 'length'): Mismatch[] {
  return HEAD_FIELDS.flatMap((field) => {
    const [source, translated] = [english[field], swedish[field]];
    if (translated === undefined) return [];
    if (check === 'length') {
      const limit = MAX_HEAD_CHARS[field];
      if (translated.length <= limit) return [];
      return [makeMismatch('length', 'different', `${field} of ${translated.length} characters, at most ${limit}`)];
    }
    const read = (text: string): Map<string, number> => (
      countEach((text.match(check === 'links' ? HEAD_LINK : HEAD_HTML) ?? []).map((found) => found.replace(/[.,;:!?]$/, '')))
    );
    return differences(read(source ?? ''), read(translated)).map(({ kind, key }) => (
      makeMismatch(check, kind, `${check === 'links' ? '' : 'HTML '}${oneLine(key, 150)} in the ${field}`)
    ));
  });
}

/** Common English words that are no common Swedish ones. */
const FUNCTION_WORDS = /\b(?:the|of|and|to|is|was|were|are|with|that|this|these|which|from|for|on|as|it|its|their|has|have|had|will|would|not|but|or)\b/gi;
const MIN_UNTRANSLATED_WORDS = 12;
const MIN_FUNCTION_WORDS = 3;

function isEnglishText(block: string): boolean {
  return block.split(' ').filter((word) => /[\p{L}\p{N}]/u.test(word)).length >= MIN_UNTRANSLATED_WORDS
    && (block.match(FUNCTION_WORDS)?.length ?? 0) >= MIN_FUNCTION_WORDS;
}

/** Checks everything a Swedish reader sees, titles without an English counterpart included (BR2.7, NFR7.3). */
function checkEnglishLeft(english: MarkdownText, swedish: MarkdownText, swedishTexts: CheckedTexts): Mismatch[] {
  const { title = '', description = '' } = swedishTexts;
  const readersText = [title, description, swedish.prose, ...swedish.fences.flatMap((fence) => fence.labels)].join('\n');
  const source = new Set(english.blocks);
  return [
    ...findBannedEnglishPhrases(readersText).map((phrase) => makeMismatch('english-left', 'extra', `phrase "${phrase}"`)),
    ...swedish.blocks
      .filter((block) => source.has(block) && isEnglishText(block))
      .map((block) => makeMismatch('english-left', 'extra', `untranslated text "${block.slice(0, 80)}"`)),
  ];
}

/** A `length` mismatch for each text that is too long to check, or none. */
function checkSize(english: CheckedTexts, swedish: CheckedTexts): Mismatch[] {
  return ([['English', english], ['Swedish', swedish]] as const).flatMap(([name, { title = '', description = '', body }]) => {
    const size = title.length + description.length + body.length;
    if (size <= MAX_CHECK_CHARS) return [];
    return [makeMismatch('length', 'different', `${name} text of ${size} characters, at most ${MAX_CHECK_CHARS} are checked`)];
  });
}

/**
 * Compares a Swedish text with its English source and reports every
 * difference. A title or description takes part in the reference and figure
 * checks only when both versions have it. Quotations are checked only when the
 * original words are given.
 */
export function checkTranslation(english: CheckedTexts, swedish: CheckedTexts, originals?: readonly string[]): TranslationCheckResult {
  const tooLong = checkSize(english, swedish);
  if (tooLong.length > 0) return { passed: false, ...boundMismatches(tooLong) };

  const shared = HEAD_FIELDS.filter((field) => english[field] !== undefined && swedish[field] !== undefined);
  const read = (texts: CheckedTexts): Side => {
    const body = readMarkdown(texts.body);
    return {
      body,
      // The marks are gone except in inline code, where the helpers would take them for real ones.
      text: body.visible.replace(/```|<!--/g, ' '),
      headLines: shared.map((field) => texts[field] ?? ''),
    };
  };
  const [source, translated] = [read(english), read(swedish)];
  const all = [
    ...checkHeadings(source.body.headings, translated.body.headings),
    ...countMismatches('links', source.body.links, translated.body.links),
    ...checkHeadTexts(english, swedish, 'links'),
    ...checkReferences(source, translated),
    ...checkFigures(source, translated),
    ...checkBlocks(source.body, translated.body),
    ...checkHeadTexts(english, swedish, 'blocks'),
    ...checkLength(source, translated),
    ...checkHeadTexts(english, swedish, 'length'),
    ...(originals === undefined ? [] : checkQuotations([swedish.title ?? '', swedish.description ?? '', translated.body.prose].join('\n\n'), originals)),
    ...checkEnglishLeft(source.body, translated.body, swedish),
  ];
  return { passed: all.length === 0, ...boundMismatches(all) };
}
