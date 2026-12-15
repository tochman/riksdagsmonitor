/**
 * @module scripts/newsroom/translate/figures
 * @description Reads the figures in a text in a form that does not depend on
 * the language, and compares two texts' figures (BR2.4, NFR7.2,
 * security-design §3). A number is held as whole digits and a decimal
 * exponent, never as floating point, so 1.5 billion, 1,5 miljarder and
 * 1 500 miljoner are exactly the same figure: `15e8`.
 */

/** The two languages a text can be read in. */
export type FigureLanguage = 'en' | 'sv';

/** One figure as it stands in a text. */
export interface FigureToken {
  /** With its sign and scale word; every space is an ordinary one. */
  asWritten: string;
  /**
   * The figures it can stand for, in the order they are tried: one reading,
   * or two for a Swedish spelling with two meanings. A figure is `<digits>e<exponent>`,
   * `time <minutes after midnight>` or `date <ISO date>`.
   */
  readings: string[][];
}

/** A space that is not the ordinary one, such as a no-break or thin space. */
const GROUP_SPACE = '[^\\P{Zs} ]';

const ISO_DATE = /(\d{4})-(\d{2})-(\d{2})(?!\d)/uy;
const ENGLISH_CLOCK = /(\d{1,2})(?:[:.](\d{2}))?\s?([ap])\.?m(?!\p{L})\.?/iuy;
const CLOCK = /(\d{1,2}):(\d{2})(?![\d:])/uy;
const SWEDISH_CLOCK = /(\d{1,2})(?:[.:](\d{2}))?(?!\d)/uy;
const CLOCK_OR_DECIMAL = /(\d{1,2})\.(\d{2})(?!\d|[.,]\d)/uy;
const CENTURY: Readonly<Record<FigureLanguage, RegExp>> = {
  en: /(\d{1,2})(?:st|nd|rd|th)[\s-]centur(?:y|ies)(?!\p{L})/iuy,
  sv: /(\d{1,2}):[ea]\s(?:århundrade|sekel|sekl)\p{L}{0,4}/iuy,
};
const NUMBER: Readonly<Record<FigureLanguage, RegExp>> = {
  en: new RegExp(`(\\d{1,3}(?:(?:,\\d{3})+|(?:${GROUP_SPACE}\\d{3})+)|\\d+)(?!\\d)(?:\\.(\\d+))?`, 'uy'),
  sv: new RegExp(`(\\d{1,3}(?:${GROUP_SPACE}\\d{3})+|\\d+)(?!\\d)(?:[.,](\\d+))?`, 'uy'),
};
/** Digit groups with at least one ordinary space; tried after the groups without one. */
const GROUPED_OR_SEVERAL = /(\d{1,3}(?:\s\d{3})+)(?!\d)(?:[.,](\d+))?/uy;

const SCALE_GAP = '(?:[^\\S\\n]{0,2}\\n?[^\\S\\n]{0,2}|-)';
const SCALE: Readonly<Record<FigureLanguage, RegExp>> = {
  en: new RegExp(`${SCALE_GAP}(thousand|k|millions?|mn|mln|m|billions?|bn|trillions?|tn)(?!\\p{L})`, 'iuy'),
  sv: new RegExp(
    `${SCALE_GAP}(tusen|tkr|mn|mkr|mnkr|milj|md|mdr|mdkr|(?:miljon|miljard|biljon)(?:er(?:na)?)?s?)(?!\\p{L})`,
    'iuy',
  ),
};
const SCALE_EXPONENTS: readonly (readonly [RegExp, number])[] = [
  [/^(?:thousand|k|tusen|tkr)$/i, 3],
  [/^(?:millions?|mn|mln|m|miljon\p{L}*|milj|mkr|mnkr)$/iu, 6],
  [/^(?:billions?|bn|miljard\p{L}*|md|mdr|mdkr)$/iu, 9],
  [/^(?:trillions?|tn|biljon\p{L}*)$/iu, 12],
];

const CURRENCY_CODE = '(?<!\\p{L})(?:SEK|USD|EUR|GBP|NOK|DKK|kr|skr)';
const CURRENCY_BEFORE = new RegExp(`${CURRENCY_CODE}$`, 'iu');
/** A currency right before the number, or before the first number of a range. */
const CURRENCY_OF_NUMBER = new RegExp(`(?:[$€£]|${CURRENCY_CODE})\\s?(?:[\\d.,]{1,12}\\s?(?:[-–]|to)\\s?)?-?$`, 'iu');
const CLOCK_WORD_BEFORE = /(?<!\p{L})(?:kl\.?|klockan)\s{0,2}$/iu;

// Built from code points, because these characters look like ordinary ones in an editor.
const NO_BREAK_SPACE = String.fromCodePoint(0xa0);
/** Hyphen, no-break hyphen, figure dash and minus sign. */
const OTHER_HYPHENS = new RegExp(`[${String.fromCodePoint(0x2010, 0x2011, 0x2012, 0x2212)}]`, 'g');

/** Writes spaces, dashes and escaped characters one way, and drops emphasis marks. */
function normalise(text: string): string {
  return text
    .replace(/&(?:nbsp|thinsp|#160|#8201|#8239);/gi, NO_BREAK_SPACE)
    .replace(/&(?:ndash|#8211);/gi, '–')
    .replace(/&(?:minus|#8722);/gi, '-')
    .replace(OTHER_HYPHENS, '-')
    .replace(/\\([!-/:-@[-`{-~])/g, '$1')
    .replaceAll('*', '');
}

/** One number as digits and exponent: `decimal('13200', '', 0)` is `132e2`. */
function decimal(whole: string, fraction: string, scale: number, negative = false): string {
  const digits = (whole + fraction).replace(/^0+/, '');
  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end -= 1;
  if (end === 0) return '0e0';
  return `${negative ? '-' : ''}${digits.slice(0, end)}e${scale - fraction.length + digits.length - end}`;
}

/** Minutes after midnight, or undefined when it is no valid time. */
function clockTime(hour: string, minute: string | undefined, half?: string): string | undefined {
  let hours = Number(hour);
  const minutes = Number(minute ?? '0');
  if (half !== undefined) {
    if (hours < 1 || hours > 12) return undefined;
    hours = (hours % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  }
  return hours > 23 || minutes > 59 ? undefined : `time ${hours * 60 + minutes}`;
}

function isDate(month: string, day: string): boolean {
  return Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31;
}

/** Runs a sticky pattern at `position`. */
function matchAt(pattern: RegExp, text: string, position: number): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(text);
}

/** Where the minus sign of the number at `start` stands, or `start` when it has none. */
function signStart(text: string, start: number): number {
  const sign = /[$€£]/.test(text[start - 1] ?? '') ? start - 2 : start - 1;
  if (text[sign] !== '-' && text[sign] !== '–') return start;
  return sign === 0 || /[\s(["'“”„«|:;=<>/]/.test(text[sign - 1]) ? sign : start;
}

interface Found {
  readings: string[][];
  end: number;
}

/** Reads the figures of one text. */
class FigureReader {
  private readonly text: string;
  private readonly language: FigureLanguage;

  constructor(text: string, language: FigureLanguage) {
    this.text = normalise(text);
    this.language = language;
  }

  read(): FigureToken[] {
    const tokens: FigureToken[] = [];
    const digit = /\d/g;
    for (let match = digit.exec(this.text); match !== null; match = digit.exec(this.text)) {
      const start = match.index;
      if (this.followsLetter(start)) {
        digit.lastIndex = start + (matchAt(/\d+/y, this.text, start)?.[0].length ?? 1);
        continue;
      }
      const sign = signStart(this.text, start);
      const { readings, end } = (sign === start ? this.dateOrTime(start) : undefined) ?? this.number(start, sign !== start);
      tokens.push({ asWritten: this.text.slice(sign, end).replace(/\s+/g, ' '), readings });
      digit.lastIndex = end;
    }
    return tokens;
  }

  /** JuU44 and Q3 hold no figure, but SEK500 does. */
  private followsLetter(start: number): boolean {
    return /\p{L}/u.test(this.text[start - 1] ?? '') && !CURRENCY_BEFORE.test(this.text.slice(Math.max(0, start - 4), start));
  }

  private before(start: number, length: number): string {
    return this.text.slice(Math.max(0, start - length), start);
  }

  private dateOrTime(start: number): Found | undefined {
    const { text, language } = this;
    const single = (match: RegExpExecArray, figure: string | undefined): Found | undefined => (
      figure === undefined ? undefined : { readings: [[figure]], end: start + match[0].length }
    );
    const date = matchAt(ISO_DATE, text, start);
    if (date !== null && isDate(date[2], date[3])) return single(date, `date ${date[0]}`);

    const clocks: (RegExp | false)[] = [
      language === 'en' && ENGLISH_CLOCK,
      text[start - 1] !== ':' && CLOCK,
      language === 'sv' && CLOCK_WORD_BEFORE.test(this.before(start, 11)) && SWEDISH_CLOCK,
    ];
    for (const pattern of clocks) {
      const match = pattern === false ? null : matchAt(pattern, text, start);
      const found = match === null ? undefined : single(match, clockTime(match[1], match[2], match[3]));
      if (found !== undefined) return found;
    }

    const century = matchAt(CENTURY[language], text, start);
    return century === null || Number(century[1]) === 0 ? undefined : single(century, decimal(String(Number(century[1]) - 1), '', 2));
  }

  private number(start: number, negative: boolean): Found {
    const { text, language } = this;
    const several = language === 'sv' ? matchAt(GROUPED_OR_SEVERAL, text, start) : null;
    const match = matchAt(NUMBER[language], text, start);
    const grouped = several !== null && (match === null || several[0].length > match[0].length) ? several : undefined;
    const [written, whole, fraction = ''] = grouped ?? match ?? [text[start], text[start]];
    const { scale, end } = this.scale(start, start + written.length);
    const figure = decimal(whole.replace(/\D/g, ''), fraction, scale, negative);
    if (grouped !== undefined) {
      const parts = whole.split(/\s/);
      const figures = parts.map((part, index) => {
        const last = index === parts.length - 1;
        return decimal(part, last ? fraction : '', last ? scale : 0, negative && index === 0);
      });
      return { readings: [[figure], figures], end };
    }
    const clock = language === 'sv' && !negative && scale === 0 ? matchAt(CLOCK_OR_DECIMAL, text, start) : null;
    const time = clock === null ? undefined : clockTime(clock[1], clock[2]);
    return { readings: time === undefined ? [[figure]] : [[time], [figure]], end };
  }

  /** The exponent of at most two scale words after a number, as in "5 tusen miljarder". */
  private scale(start: number, numberEnd: number): { scale: number; end: number } {
    let scale = 0;
    let end = numberEnd;
    for (let words = 0; words < 2; words += 1) {
      const match = matchAt(SCALE[this.language], this.text, end);
      if (match === null) break;
      const [written, word] = match;
      // A bare "m" can also be metres.
      if (word.toLowerCase() === 'm' && !CURRENCY_OF_NUMBER.test(this.before(start, 24))) break;
      scale += SCALE_EXPONENTS.find(([pattern]) => pattern.test(word))?.[1] ?? 0;
      end += written.length;
    }
    return { scale, end };
  }
}

/** Reads every figure written with digits, in the order of the text. */
export function readFigures(text: string, language: FigureLanguage): FigureToken[] {
  return new FigureReader(text, language).read();
}

/** The search for a fit of the ambiguous figures stops after this many choices (security-design §3). */
export const MAX_TRIED_CHOICES = 10_000;

/** The figures that differ, as written and sorted; all empty and false when the texts agree. */
export interface FigureComparison {
  /** English figures the Swedish text does not have. */
  missing: string[];
  /** Swedish figures the English text does not have. */
  extra: string[];
  /** The search was stopped, so the texts count as different. */
  tooManyAmbiguous: boolean;
}

/** A number of times per figure. */
type Counts = Map<string, number>;

function countFigures(figures: readonly string[]): Counts {
  const counts: Counts = new Map();
  for (const figure of figures) counts.set(figure, (counts.get(figure) ?? 0) + 1);
  return counts;
}

/** Takes `wanted` out of `left`, or changes nothing and returns false when something is not there. */
function take(left: Counts, wanted: Counts): boolean {
  for (const [figure, times] of wanted) {
    if ((left.get(figure) ?? 0) < times) return false;
  }
  for (const [figure, times] of wanted) left.set(figure, (left.get(figure) ?? 0) - times);
  return true;
}

/** Every ambiguous token that is written the same way; only their number per reading matters. */
interface AmbiguousGroup {
  asWritten: string;
  size: number;
  first: Counts;
  second: Counts;
}

/** The ambiguous tokens by spelling, sorted, so the order in the article does not matter. */
function groupAmbiguous(tokens: readonly FigureToken[]): AmbiguousGroup[] {
  const groups = new Map<string, AmbiguousGroup>();
  for (const { asWritten, readings } of tokens) {
    const known = groups.get(asWritten);
    if (known === undefined) {
      groups.set(asWritten, { asWritten, size: 1, first: countFigures(readings[0]), second: countFigures(readings[1]) });
    } else known.size += 1;
  }
  return [...groups.values()].sort((a, b) => (a.asWritten < b.asWritten ? -1 : 1));
}

/** The figures a group needs when `firstReadings` of its tokens take the first reading. */
function needed(group: AmbiguousGroup, firstReadings: number): Counts {
  const counts: Counts = new Map();
  if (firstReadings > 0) for (const [figure, times] of group.first) counts.set(figure, times * firstReadings);
  const others = group.size - firstReadings;
  if (others > 0) for (const [figure, times] of group.second) counts.set(figure, (counts.get(figure) ?? 0) + times * others);
  return counts;
}

/**
 * Looks for a reading of every ambiguous token that uses up exactly the
 * English figures in `left`. Goes through the groups in order and back when
 * nothing fits; written without recursion, because there can be thousands of
 * groups.
 */
function searchFit(groups: readonly AmbiguousGroup[], left: Counts): 'found' | 'none' | 'stopped' {
  let remaining = left.values().reduce((sum, times) => sum + times, 0);
  if (groups.length === 0) return remaining === 0 ? 'found' : 'none';
  const chosen: { firstReadings: number; taken: Counts }[] = [];
  let next = groups[0].size;
  for (let tried = 0; ;) {
    if (next < 0) {
      const last = chosen.pop();
      if (last === undefined) return 'none';
      for (const [figure, times] of last.taken) {
        left.set(figure, (left.get(figure) ?? 0) + times);
        remaining += times;
      }
      next = last.firstReadings - 1;
      continue;
    }
    if (tried === MAX_TRIED_CHOICES) return 'stopped';
    tried += 1;
    const taken = needed(groups[chosen.length], next);
    if (!take(left, taken)) {
      next -= 1;
      continue;
    }
    for (const times of taken.values()) remaining -= times;
    chosen.push({ firstReadings: next, taken });
    if (chosen.length < groups.length) next = groups[chosen.length].size;
    else if (remaining === 0) return 'found';
    else next = -1;
  }
}

/** Gives each ambiguous token the first reading that fits, and returns those that fit neither way. */
function assignInOrder(groups: readonly AmbiguousGroup[], left: Counts): string[] {
  return groups.flatMap(({ asWritten, size, first, second }) => {
    let unmatched = size;
    while (unmatched > 0 && (take(left, first) || take(left, second))) unmatched -= 1;
    return Array<string>(unmatched).fill(asWritten);
  });
}

/** The English figures still in `left`, as written. */
function leftOver(english: readonly FigureToken[], left: Counts): string[] {
  const written = english.map((token) => ({ figure: token.readings[0][0], asWritten: token.asWritten }));
  written.sort((a, b) => (a.asWritten < b.asWritten ? -1 : 1));
  return written.filter(({ figure }) => take(left, new Map([[figure, 1]]))).map(({ asWritten }) => asWritten);
}

/**
 * Compares the figures of an English and a Swedish text. The texts agree when
 * the ambiguous Swedish figures can be read in a way that gives every figure
 * the same number of times in both. Neither the result nor the report depends
 * on the order of the figures.
 */
export function compareFigures(english: readonly FigureToken[], swedish: readonly FigureToken[]): FigureComparison {
  const left = countFigures(english.flatMap((token) => token.readings[0]));
  const extra = swedish
    .filter((token) => token.readings.length === 1 && !take(left, countFigures(token.readings[0])))
    .map((token) => token.asWritten);
  const groups = groupAmbiguous(swedish.filter((token) => token.readings.length > 1));
  const fit = extra.length > 0 ? 'none' : searchFit(groups, new Map(left));
  if (fit === 'found') return { missing: [], extra: [], tooManyAmbiguous: false };
  extra.push(...assignInOrder(groups, left));
  return { missing: leftOver(english, left), extra: extra.sort(), tooManyAmbiguous: fit === 'stopped' };
}
