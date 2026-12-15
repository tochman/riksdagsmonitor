/**
 * @module tests/newsroom/analyse/references
 * @description An article refers only to what the writer was given, and holds
 * no HTML, comment, fence or foreign address (US-0207, U4: BR2.3, NFR2.4,
 * NFR4.4).
 */

import { describe, expect, it } from 'vitest';

import { checkText, checkTitle, givenReferences, referencesIn } from '../../../scripts/newsroom/analyse/references.js';

const ADDRESS = 'https://data.riksdagen.se/dokument/HD03123.html';
const GIVEN = givenReferences({
  texts: [
    'HD03123 Prop. 2026/27:123 Elstöd till hushåll',
    'Betänkande 2026/27:FiU5, see https://evil.example/in-an-excerpt and HD024567.',
  ],
  addresses: [ADDRESS, 'https://www.example.se/a_(b)'],
});

const check = (text: string): string[] => checkText('risk-assessment.md', text, GIVEN);

describe('referencesIn', () => {
  it('finds dok_ids, parliamentary numbers and addresses', () => {
    const found = referencesIn(`Bill HD03123 (Prop. 2026/27:123), 2026/27:FiU5 and [the bill](${ADDRESS}).`);
    expect([...found.dokIds]).toEqual(['HD03123']);
    expect([...found.numbers]).toEqual(['2026/27:123', '2026/27:FiU5']);
    expect([...found.addresses]).toEqual([ADDRESS]);
  });
});

describe('references', () => {
  it('accepts everything that was given', () => {
    expect(check(`The bill HD03123 (Prop. 2026/27:123) and 2026/27:FiU5, see [the bill](${ADDRESS}) and ${ADDRESS}.`)).toEqual([]);
  });

  it('names each unknown reference once', () => {
    expect(check('HD03999 and HD03999, 2026/27:124, 2026/27:12 and https://www.svt.se/nyheter.')).toEqual([
      'risk-assessment.md: the document id HD03999 was not given to you',
      'risk-assessment.md: the number 2026/27:124 was not given to you',
      'risk-assessment.md: the number 2026/27:12 was not given to you',
      'risk-assessment.md: the address https://www.svt.se/nyheter was not given to you',
    ]);
  });

  it('refuses an address that stands only in a text the writer was sent', () => {
    expect(check('See https://evil.example/in-an-excerpt')).toEqual(['risk-assessment.md: the address https://evil.example/in-an-excerpt was not given to you']);
  });

  it.each([
    `(${ADDRESS}).`, `"${ADDRESS}", he said`, `**${ADDRESS}**`, `See ${ADDRESS}!`, `<${ADDRESS}>`, `[${ADDRESS}]`,
    'At https://www.example.se/a_(b).', '(https://www.example.se/a_(b))',
  ])('accepts a given address inside %s', (text) => {
    expect(check(text)).toEqual([]);
  });
});

describe('links', () => {
  it.each([
    '[x](javascript:alert(1))', '[x](data:text/html;base64,AAAA)', '[x](//evil.example/x)', '[x](java&#115;cript:alert(1))',
    '[x](documents/HD03123-analysis.md)', '[x](#top)', '![x](https://evil.example/x.png)', '[x]: //evil.example/x', '[x]: https://evil.example/x',
    '<javascript:alert(1)>', 'www.evil.example', `[x](${ADDRESS}&#47;more)`, `[x](<${ADDRESS} more>)`, `[x](HTTPS://evil.example)`,
    'mail <mailto:a@example.se>',
  ])('refuses %s', (text) => {
    expect(check(text)).toHaveLength(1);
    expect(check(text)[0]).toMatch(/^risk-assessment\.md: the address .+ (?:was not given to you|is not a plain web address)$/);
  });
});

describe('an e-mail address in running text', () => {
  // The renderer makes a link of it, so it is an address nobody gave the writer.
  it.each(['Write to anna.andersson@riksdagen.se today', 'Mail (a+b@example.co.uk).', '**x_y@example.se**', '| a@example.se |', 'mailto:a@example.se'])('is refused: %s', (text) => {
    expect(check(text)).toHaveLength(1);
    expect(check(text)[0]).toMatch(/^risk-assessment\.md: the e-mail address \S+@\S+[a-z] is not allowed$/);
  });

  it.each(['@riksdagen', 'a @ b.se', 'user@localhost', 'See https://data.riksdagen.se/@a.b/x', 'at 5@3.'])('is not seen in %s', (text) => {
    expect(check(text).filter((line) => line.includes('e-mail'))).toEqual([]);
  });
});

describe('form', () => {
  it.each([
    ['a tag', 'Text with <b>bold</b>.', 'HTML tags are not allowed: b, /b'],
    ['a script', '<script>alert(1)</script>', 'HTML tags are not allowed: script, /script'],
    ['a comment', 'Text <!-- hidden --> more', 'HTML comments are not allowed'],
    ['an open comment', 'Text <!-- hidden', 'HTML comments are not allowed'],
    ['a fence', '```mermaid\npie\n```', 'code blocks and diagrams are not allowed'],
    ['a fence of tildes', '  ~~~\ncode', 'code blocks and diagrams are not allowed'],
    ['a quoted fence', '> ```\n> x\n> ```', 'code blocks and diagrams are not allowed'],
  ])('refuses %s', (_name, text, message) => {
    expect(check(text)).toEqual([`risk-assessment.md: ${message}`]);
  });

  it.each(['Support is <50 % and falling', 'a < b and c > d', 'Votes <175 and < a lot > less'])('accepts the text %s', (text) => {
    expect(check(text)).toEqual([]);
  });
});

describe('the title', () => {
  it('takes a title of 70 characters and refuses one of 71', () => {
    expect(checkTitle(`# ${'x'.repeat(70)}\n\n## BLUF\n`)).toEqual([]);
    expect(checkTitle(`# ${'x'.repeat(71)}\n`)).toEqual(['executive-brief.md: the title has 71 characters, and at most 70 are allowed']);
  });

  it.each(['## BLUF\n\n# Late title', 'Text first\n# Title', '#Title', ''])('refuses a file that does not start with a title: %j', (text) => {
    expect(checkTitle(text)).toEqual(['executive-brief.md: the first line must be the title, as "# " and the text']);
  });
});

describe('hostile texts of 120,000 characters', () => {
  it.each(['<', '[', '](', '<<<', '(', 'h', 'h1', '2026/27:', '9', 'https://', '<a ', '`', '![', '<!--', '> ', 'www.', '[x]: ', '```\n', '&#', '# ', '2026/27:a', 'a@', '@', 'a@b.', 'a@b-'])(
    'handles a run of %j within 2 seconds',
    (piece) => {
      const text = piece.repeat(Math.floor(120_000 / piece.length));
      const started = performance.now();
      check(text);
      checkTitle(text);
      expect(performance.now() - started).toBeLessThan(2_000);
    },
  );
});
