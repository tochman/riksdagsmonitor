/**
 * @module Infrastructure/RenderLib/Markdown/MarkdownReaders
 * @description Reads from an article's Markdown what the newsroom's
 * translation check compares, and where its headings stand, so that the
 * renderer and the check agree on them. It stands here because the renderer
 * must not import the newsroom. The text is read once, line by line: first
 * fences and comments are taken out, then the rest is cut into segments
 * (headings, table rows, paragraphs, list items), and links and tags are read
 * from those. Where Markdown is ambiguous, the reader counts rather than
 * hides, so a doubt shows up as a mismatch. All work is linear or bounded,
 * because the text may be hostile.
 */

/** One heading, with its level from 1 to 6. */
export interface Heading {
  level: number;
  text: string;
}

/** A heading with the line it starts on, counted from 0. */
export interface HeadingLine extends Heading {
  line: number;
}

/** One fenced block. `firstLine` and `labels` are read for diagrams only. */
export interface Fence {
  /** The first word after the fence, in lower case. */
  language: string;
  /** A diagram's first line, without comments and without its title. */
  firstLine: string;
  /** Every number as written. */
  numbers: string[];
  /** The texts a reader sees in a diagram. */
  labels: string[];
}

/** What the check reads from one text. */
export interface MarkdownText {
  headings: Heading[];
  /** Link target to number of times, comments and diagrams included. */
  links: Map<string, number>;
  /** Lower-case tag name to number of times; a closing tag is counted as `/name`. */
  tags: Map<string, number>;
  tableRows: number;
  fences: Fence[];
  /** Paragraphs and list items, each as one line. */
  blocks: string[];
  /** The text without fences and comments. */
  visible: string;
  /** The same, without link targets. */
  prose: string;
}

/** Longest link target or tag that is read as one. */
const MAX_TARGET = 2_048;

interface Regions {
  /** The lines outside fences and comments; a fence leaves empty lines. */
  lines: string[];
  comments: string[];
  /** Language and lines of each fence. */
  fences: { language: string; lines: string[] }[];
}

interface Segment {
  text: string;
  /** Starts with a tag, so backticks in it are no inline code. */
  html: boolean;
  /** A paragraph or list item. */
  block: boolean;
}

function count(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

/** Replaces inline code by spaces, keeping every position (CommonMark code spans). */
function maskInlineCode(text: string): string {
  const runs = [...text.matchAll(/`+/g)].map((match) => ({ start: match.index, length: match[0].length }));
  const lastOfLength = new Map(runs.map((run, index) => [run.length, index]));
  let masked = '';
  let position = 0;
  for (let index = 0; index < runs.length; index += 1) {
    let { start, length } = runs[index];
    let slashes = start;
    while (slashes > 0 && text[slashes - 1] === '\\') slashes -= 1;
    if ((start - slashes) % 2 === 1) {
      start += 1;
      length -= 1;
    }
    if (length === 0 || (lastOfLength.get(length) ?? -1) <= index) continue;
    let close = index + 1;
    while (runs[close].length !== length) close += 1;
    const end = runs[close].start + length;
    masked += text.slice(position, start) + ' '.repeat(end - start);
    position = end;
    index = close;
  }
  return masked + text.slice(position);
}

const FENCE_OPEN = /^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^[ \t>]*(`{3,}|~{3,})[ \t]*$/;

/** Takes fences and comments out of the text, line by line. */
function splitRegions(text: string): Regions {
  const source = text.split(/\r?\n/);
  const lastClose = source.findLastIndex((line) => line.includes('-->'));
  const regions: Regions = { lines: [], comments: [], fences: [] };
  let fenceMark: string | undefined;
  let inComment = false;

  /** The line without its comments. */
  const visiblePart = (line: string, index: number): string => {
    let visible = '';
    let position = 0;
    let masked: string | undefined;
    for (;;) {
      if (inComment) {
        const end = line.indexOf('-->', position);
        regions.comments.push(line.slice(position, end === -1 ? undefined : end));
        if (end === -1) return visible;
        position = end + 3;
        inComment = false;
      }
      masked ??= ' '.repeat(position) + maskInlineCode(line.slice(position));
      const start = masked.indexOf('<!--', position);
      // A mark that nothing closes is text, unless it starts the line.
      const opens = start !== -1
        && (line.includes('-->', start + 2) || index < lastClose || line.slice(0, start).trim() === '');
      if (!opens) return visible + line.slice(position);
      visible += line.slice(position, start);
      // `<!-->` is a whole comment, so the end may overlap the start.
      position = start + 2;
      inComment = true;
    }
  };

  for (const [index, line] of source.entries()) {
    if (fenceMark !== undefined) {
      const close = FENCE_CLOSE.exec(line)?.[1];
      if (close !== undefined && close[0] === fenceMark[0] && close.length >= fenceMark.length) fenceMark = undefined;
      else regions.fences.at(-1)?.lines.push(line);
      regions.lines.push('');
      continue;
    }
    const open = inComment ? null : FENCE_OPEN.exec(line);
    if (open !== null && !(open[1][0] === '`' && open[2].includes('`'))) {
      [, fenceMark] = open;
      regions.fences.push({ language: open[2].trim().split(/\s/)[0].toLowerCase(), lines: [] });
      regions.lines.push('');
      continue;
    }
    regions.lines.push(visiblePart(line, index));
  }
  return regions;
}

interface StrippedLine {
  /** The line without quote and list marks. */
  content: string;
  /** The same, but with the number of a numbered item, which a reader sees. */
  text: string;
  listItem: boolean;
  quoted: boolean;
}

const CONTAINER = /[ \t]*(?:>|([-*+])(?=[ \t])|(\d{1,9}[.)])(?=[ \t]))[ \t]?/y;

function stripContainers(line: string): StrippedLine {
  let position = 0;
  let numbers = '';
  let listItem = false;
  let quoted = false;
  for (;;) {
    CONTAINER.lastIndex = position;
    const match = CONTAINER.exec(line);
    if (match === null) break;
    position = CONTAINER.lastIndex;
    if (match[1] === undefined && match[2] === undefined) quoted = true;
    else listItem = true;
    if (match[2] !== undefined) numbers += `${match[2]} `;
  }
  const content = line.slice(position);
  return { content, text: numbers + content, listItem, quoted };
}

function isThematicBreak(line: string): boolean {
  return /^(?:-{3,}|\*{3,}|_{3,})$/.test(line.replace(/[ \t]/g, ''));
}

interface Structure {
  headings: HeadingLine[];
  tableRows: number;
  segments: Segment[];
}

const STARTS_WITH_TAG = /^\s*<\/?[A-Za-z][A-Za-z0-9-]*(?:[\s/>]|$)/;

/** Cuts the lines into headings, table rows, paragraphs and list items. */
function readStructure(lines: readonly string[]): Structure {
  const structure: Structure = { headings: [], tableRows: 0, segments: [] };
  let open: { lines: string[]; first: number; listItem: boolean; quoted: boolean } | undefined;

  const addSegment = (text: string, block: boolean): void => {
    structure.segments.push({ text, block, html: STARTS_WITH_TAG.test(text) });
  };
  const flush = (): void => {
    if (open !== undefined) addSegment(open.lines.join('\n'), true);
    open = undefined;
  };
  const addHeading = (level: number, text: string, line: number): void => {
    structure.headings.push({ level, text, line });
    addSegment(text, false);
  };

  for (const [index, line] of lines.entries()) {
    // A tag broken over two lines: this `>` ends it and starts no quote.
    if (line.trimStart().startsWith('>') && /<[A-Za-z/][^<>]*$/.test(open?.lines.at(-1) ?? '')) {
      open?.lines.push(line);
      continue;
    }
    const { content, text, listItem, quoted } = stripContainers(line);
    if (content.trim() === '') {
      flush();
      continue;
    }
    const underline = /^ {0,3}(=+|-+)[ \t]*$/.exec(content);
    if (underline !== null && open !== undefined && !open.listItem && !listItem && quoted === open.quoted) {
      const { lines: title, first } = open;
      open = undefined;
      addHeading(underline[1][0] === '=' ? 1 : 2, title.join(' ').trim(), first);
      continue;
    }
    if (isThematicBreak(line) || isThematicBreak(content)) {
      flush();
      continue;
    }
    const heading = /^ {0,3}(#{1,6})(?:[ \t]|$)/.exec(content);
    if (heading !== null) {
      flush();
      addHeading(heading[1].length, content.slice(heading[0].length).trim(), index);
      continue;
    }
    if (content.trimStart().startsWith('|')) {
      flush();
      structure.tableRows += 1;
      addSegment(content, false);
      continue;
    }
    if (listItem || (quoted && open?.quoted !== true) || STARTS_WITH_TAG.test(content)) flush();
    open ??= { lines: [], first: index, listItem, quoted };
    open.lines.push(text);
  }
  flush();
  return structure;
}

/** Cuts the punctuation that follows an address in a sentence. */
function trimAddress(address: string): string {
  let unmatched = (address.match(/\)/g)?.length ?? 0) - (address.match(/\(/g)?.length ?? 0);
  let end = address.length;
  for (; end > 0; end -= 1) {
    const last = address[end - 1];
    if (last === ')' && unmatched > 0) unmatched -= 1;
    else if (!'.,;:!?*_~]}”»…'.includes(last)) break;
  }
  return address.slice(0, end);
}

/** Counts bare web addresses and returns the text without them. */
function takeAddresses(text: string, links: Map<string, number>): string {
  return text.replace(/(?:https?:\/\/|www\.)[^\s<>"'`|\\]+/gi, (match) => {
    const address = trimAddress(match);
    count(links, address);
    return ` ${match.slice(address.length)}`;
  });
}

const LINK_TAIL = /[ \t\n]*(?:(?:"[^"]{0,999}"|'[^']{0,999}'|\([^)]{0,999}\))[ \t\n]*)?\)/y;

/** The target that starts at `start`, after a link's `](`, or undefined when it is no link. */
function readTarget(text: string, start: number): { target: string; from: number; to: number } | undefined {
  let from = start;
  while (/[ \t\n]/.test(text[from] ?? '')) from += 1;
  if (text[from] === '<') {
    const close = text.slice(from, from + MAX_TARGET).search(/[>\n]/);
    if (close === -1 || text[from + close] === '\n') return undefined;
    return { target: text.slice(from + 1, from + close), from, to: from + close + 1 };
  }
  let depth = 0;
  let to = from;
  for (; to < text.length && to - from < MAX_TARGET && !/\s/.test(text[to]); to += 1) {
    if (text[to] === '\\') to += 1;
    else if (text[to] === '(') depth += 1;
    else if (text[to] === ')') {
      if (depth === 0) break;
      depth -= 1;
    }
  }
  LINK_TAIL.lastIndex = to;
  // A target that is cut at the limit is counted as it stands.
  return to - from >= MAX_TARGET || LINK_TAIL.test(text) ? { target: text.slice(from, to), from, to } : undefined;
}

/** Counts the targets of inline links and images and returns the text without them. */
function takeInlineLinks(text: string, links: Map<string, number>): string {
  let rest = '';
  let position = 0;
  for (let open = text.indexOf(']('); open !== -1; open = text.indexOf('](', Math.max(open + 2, position))) {
    const found = readTarget(text, open + 2);
    if (found === undefined) continue;
    if (found.target !== '') count(links, found.target);
    rest += `${text.slice(position, found.from)} `;
    position = found.to;
  }
  return rest + text.slice(position);
}

/** The end of the tag that starts at `start`: the first `>` outside quotes. */
function tagEnd(text: string, start: number): number {
  const limit = Math.min(text.length, start + 2 * MAX_TARGET);
  let quote = '';
  for (let index = start; index < limit; index += 1) {
    const char = text[index];
    if (quote !== '') quote = char === quote ? '' : quote;
    else if (char === '"' || char === '\'') quote = char;
    else if (char === '>') return index;
  }
  return limit;
}

const ADDRESS_ATTRIBUTE = /([\s"'/:](?:href|src)\s{0,9}=\s{0,9})(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;

/** Counts `href` and `src` values in raw HTML and returns the text without them. */
function takeAttributes(text: string, links: Map<string, number>): string {
  let rest = '';
  let position = 0;
  for (const tag of text.matchAll(/<[A-Za-z][A-Za-z0-9-]*(?=[\s/])/g)) {
    if (tag.index < position) continue;
    const end = tagEnd(text, tag.index);
    rest += text.slice(position, tag.index);
    rest += text.slice(tag.index, end).replace(ADDRESS_ATTRIBUTE, (_match, name: string, ...values: (string | undefined)[]) => {
      const target = values.slice(0, 3).find((value) => value !== undefined) ?? '';
      if (target !== '') count(links, target);
      return `${name}""`;
    });
    position = end;
  }
  return rest + text.slice(position);
}

/** Counts every link target in the text and returns the text without them (BR2.2). */
function takeLinks(text: string, links: Map<string, number>): string {
  const definition = /^([ \t]*\[(?!\^)[^\]\n]{1,999}\]:[ \t]*\n?[ \t]*)(?:<([^<>\n]*)>|([^\s<]\S*))/gm;
  const withoutDefinitions = text.replace(definition, (_match, label: string, angled?: string, plain?: string) => {
    count(links, angled ?? plain ?? '');
    return `${label} `;
  });
  const withoutLinks = takeAttributes(takeInlineLinks(withoutDefinitions, links), links);
  const withoutAutolinks = withoutLinks.replace(/<([a-z][a-z0-9+.-]{1,31}:[^\s<>]*)>/gi, (_match, target: string) => {
    count(links, target);
    return ' ';
  });
  return takeAddresses(withoutAutolinks, links);
}

function countTags({ text, html }: Segment, tags: Map<string, number>): void {
  for (const [, slash, name] of (html ? text : maskInlineCode(text)).matchAll(/<(\/?)([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])/g)) {
    count(tags, slash + name.toLowerCase());
  }
}

const DIAGRAM_LABEL = /"([^"\n]+)"|\[([^[\]"\n]+)\]|\|([^|"\n]+)\||[({]([^(){}"\n]+)[)}]/g;

/** The texts a reader sees in a diagram: titles, then labels in quotes and brackets. */
function diagramLabels(lines: readonly string[]): string[] {
  const titles = lines.flatMap((line) => /(?:^|\s)title\s+(\S.*)$/.exec(line)?.[1] ?? []);
  const labels = [...lines.join('\n').matchAll(DIAGRAM_LABEL)].map(([, ...texts]) => texts.find((text) => text !== undefined) ?? '');
  return [...titles, ...labels];
}

function readFence({ language, lines }: Regions['fences'][number]): Fence {
  const numbers = lines.join('\n').match(/(?:(?<![\w-])-)?\d(?:[\d.,]*\d)?/g) ?? [];
  if (language !== 'mermaid') return { language, firstLine: '', numbers, labels: [] };
  const firstLine = lines.map((line) => line.trim()).find((line) => line !== '' && !line.startsWith('%%')) ?? '';
  return { language, firstLine: firstLine.split(/\stitle\s/)[0].trim(), numbers, labels: diagramLabels(lines) };
}

/** The headings of a text in order, each with its line. */
export function readHeadingLines(text: string): HeadingLine[] {
  return readStructure(splitRegions(text).lines).headings;
}

/** Reads everything the check compares from one Markdown text. */
export function readMarkdown(text: string): MarkdownText {
  const regions = splitRegions(text);
  const { headings, tableRows, segments } = readStructure(regions.lines);
  const links = new Map<string, number>();
  const tags = new Map<string, number>();
  const prose = segments.map((segment) => {
    countTags(segment, tags);
    return takeLinks(segment.text, links);
  }).join('\n\n');
  takeLinks(regions.comments.join('\n'), links);
  for (const fence of regions.fences) takeAddresses(fence.lines.join('\n'), links);
  return {
    headings: headings.map(({ level, text: title }) => ({ level, text: title })),
    links,
    tags,
    tableRows,
    fences: regions.fences.map(readFence),
    blocks: segments.filter((segment) => segment.block).map((segment) => segment.text.trim().split(/\s+/).join(' ')),
    visible: segments.map((segment) => segment.text).join('\n\n'),
    prose,
  };
}
