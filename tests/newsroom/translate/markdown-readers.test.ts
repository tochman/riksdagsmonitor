/**
 * @module tests/newsroom/translate/markdown-readers.test
 * @description What the check reads from an article's Markdown: headings,
 * link targets, HTML tags, table rows, fences and blocks of text (US-0508,
 * U3: BR2.1, BR2.2, BR2.5, NFR4.4, security-design §4).
 */

import { describe, expect, it } from 'vitest';

import { readHeadingLines, readMarkdown } from '../../../scripts/render-lib/markdown/markdown-readers.js';

const links = (text: string): Record<string, number> => Object.fromEntries(readMarkdown(text).links);
const tags = (text: string): Record<string, number> => Object.fromEntries(readMarkdown(text).tags);

describe('headings', () => {
  it('reads level and text in order, underlined headings included', () => {
    const text = '# One\n\ntext\n## Two ##\n#no heading\n\nThree\n===\n\nFour\n---\n\n> ### Five\n';
    expect(readMarkdown(text).headings).toEqual([
      { level: 1, text: 'One' },
      { level: 2, text: 'Two ##' },
      { level: 1, text: 'Three' },
      { level: 2, text: 'Four' },
      { level: 3, text: 'Five' },
    ]);
  });

  it('reads none from fences, comments, thematic breaks or tables', () => {
    const text = '```text\n# in a fence\n```\n<!-- # one\n## two -->\n\n---\n\n| a |\n---\n~~~\n## tilde\n~~~\n## Real';
    expect(readMarkdown(text).headings).toEqual([{ level: 2, text: 'Real' }]);
  });

  it('says on which line each one starts', () => {
    const text = '# One\n\n```\n# in a fence\n```\nTwo\nlines\n---\n<!-- a\nb -->\r\n> ### Three';
    expect(readHeadingLines(text)).toEqual([
      { level: 1, text: 'One', line: 0 },
      { level: 2, text: 'Two lines', line: 5 },
      { level: 3, text: 'Three', line: 10 },
    ]);
  });

  it('takes a comment mark in inline code as text', () => {
    expect(readMarkdown('Use `<!--` here.\n\n## Seen').headings).toEqual([{ level: 2, text: 'Seen' }]);
    expect(readMarkdown('An open <!-- mark.\n\n## Seen').headings).toEqual([{ level: 2, text: 'Seen' }]);
  });
});

describe('link targets', () => {
  it('counts links, images, relative paths and anchors, with and without a title', () => {
    const text = '[a](https://x.se/a) [b](https://x.se/a "T") ![i](img/p(1).png) [c](../y.md) [d](#what-happened) [e](<a b.md>)';
    expect(links(text)).toEqual({
      'https://x.se/a': 2, 'img/p(1).png': 1, '../y.md': 1, '#what-happened': 1, 'a b.md': 1,
    });
  });

  it('counts an image inside a link, and a link broken over two lines', () => {
    expect(links('[![alt](a.png)](b.md)\n\n[two\nlines](c.md)')).toEqual({ 'a.png': 1, 'b.md': 1, 'c.md': 1 });
  });

  it('counts reference definitions but no footnotes, and no brackets that are no link', () => {
    expect(links('[ref]: https://x.se/r "Title"\n[^1]: A note.\n\n[x](see below) f[0](n, 1)')).toEqual({ 'https://x.se/r': 1 });
  });

  it('counts bare addresses without the punctuation after them', () => {
    expect(links('See https://x.se/a. (https://x.se/b) <https://x.se/c> www.x.se, and https://x.se/d_(e)!')).toEqual({
      'https://x.se/a': 1, 'https://x.se/b': 1, 'https://x.se/c': 1, 'www.x.se': 1, 'https://x.se/d_(e)': 1,
    });
  });

  it('counts href and src in raw HTML, however they are quoted', () => {
    const text = '<a title="a > b" href="p.html">x</a> <img src=\'q.png\'> <iframe SRC=r.html></iframe>';
    expect(links(text)).toEqual({ 'p.html': 1, 'q.png': 1, 'r.html': 1 });
  });

  it('counts links in comments, and addresses in diagrams', () => {
    const text = '<!-- [s](source.md) https://x.se/k -->\n\n```mermaid\nflowchart LR\nclick A "https://x.se/m"\n```';
    expect(links(text)).toEqual({ 'source.md': 1, 'https://x.se/k': 1, 'https://x.se/m': 1 });
  });
});

describe('HTML tags', () => {
  it('counts by lower-case name, opening and closing apart', () => {
    expect(tags('<DIV class="x"><b>a</b><br/></div>\n\n<script\n>x</script>')).toEqual({
      div: 1, '/div': 1, b: 1, '/b': 1, br: 1, script: 1, '/script': 1,
    });
  });

  it('counts no address, comparison, or tag in a fence, inline code or comment', () => {
    const text = '<https://x.se> a < b `<i>` ``<u> ` <s>`` <!-- <p> -->\n```html\n<em>\n```';
    expect(tags(text)).toEqual({});
  });

  it('counts a tag that only looks like inline code', () => {
    expect(tags('- one ` tick\n- <script> ` two')).toEqual({ script: 1 });
    expect(tags('An escaped \\` tick <script> ` here')).toEqual({ script: 1 });
    expect(tags('<div>\n` <script> `\n</div>')).toEqual({ div: 1, script: 1, '/div': 1 });
  });
});

describe('tables, fences and diagrams', () => {
  it('counts table rows outside fences', () => {
    expect(readMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n| x |\n```').tableRows).toBe(3);
  });

  it('reads each fence with its language and, for a diagram, its first line without the title', () => {
    const text = '```mermaid\n%% note\npie showData title Votes\n  "Yes" : 176.5\n  "No, 3 of 8" : -2\n```\n\n~~~ JSON extra\n{}\n~~~\n\n```\nplain\n```';
    expect(readMarkdown(text).fences).toMatchObject([
      { language: 'mermaid', firstLine: 'pie showData', numbers: ['176.5', '3', '8', '-2'], labels: ['Votes', 'Yes', 'No, 3 of 8'] },
      { language: 'json', firstLine: '', numbers: [] },
      { language: '', firstLine: '', numbers: [] },
    ]);
  });

  it('reads numbers as written, so a decimal comma is another number', () => {
    const numbers = (data: string): string[] => readMarkdown(`\`\`\`mermaid\nxychart-beta\nline [${data}]\n\`\`\``).fences[0].numbers;
    expect(numbers('1.5, 20')).toEqual(['1.5', '20']);
    expect(numbers('1,5, 20')).toEqual(['1,5', '20']);
  });

  it('runs an unclosed fence to the end of the text', () => {
    const read = readMarkdown('```text\n## hidden\n| a |');
    expect(read.fences).toHaveLength(1);
    expect(read.headings).toEqual([]);
    expect(read.tableRows).toBe(0);
  });
});

describe('text', () => {
  it('gives paragraphs and list items as blocks, joined over line breaks', () => {
    const text = '## Head\n\nOne\ntwo  three\n\n- item a\n  goes on\n- item b\n\n> quoted\n> text\n\n| a |';
    expect(readMarkdown(text).blocks).toEqual(['One two three', 'item a goes on', 'item b', 'quoted text']);
  });

  it('gives prose without link targets, fences and comments', () => {
    const { prose } = readMarkdown('## Vote 1\n\nSee [12 votes](https://x.se/345) <!-- 678 -->\n\n1. First\n\n```\n90\n```');
    expect(prose.match(/\d+/g)).toEqual(['1', '12', '1']);
  });
});
