/**
 * @module tests/newsroom/analyse/parts
 * @description The files of an article and reading them from a writer's reply
 * (US-0207, U4: BR2.2, NFR4.2).
 */

import { describe, expect, it } from 'vitest';

import { MAX_WRITER_REPLY_CHARS, articleParts, readReply, type ArticleParts } from '../../../scripts/newsroom/analyse/parts.js';
import { AGGREGATION_ORDER } from '../../../scripts/render-lib/aggregator/order.js';

const FIXED = ['executive-brief.md', 'synthesis-summary.md', 'intelligence-assessment.md', 'forward-indicators.md', 'risk-assessment.md'];
const ELECTION = ['pestle-analysis.md', 'wildcards-blackswans.md', 'quantitative-swot.md', 'political-stride-assessment.md', 'cycle-trajectory.md'];

const file = (name: string, text = 'Some text.'): string => `<<<FILE ${name}>>>\n${text}\n<<<END FILE>>>`;
const replyOf = (names: readonly string[]): string => names.map((name) => file(name)).join('\n');

const NO_NOTES: ArticleParts = articleParts({ electionMode: false, dokIds: [] });

describe('the files of an article', () => {
  it('asks for five files and up to five notes in an ordinary run', () => {
    const parts = articleParts({ electionMode: false, dokIds: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'] });
    expect(parts.required).toEqual(FIXED);
    expect(parts.notes).toEqual(['A1', 'A2', 'A3', 'A4', 'A5'].map((id) => `documents/${id}-analysis.md`));
    expect(parts.minNotes).toBe(3);
  });

  it('asks for five more in an election run', () => {
    expect(articleParts({ electionMode: true, dokIds: ['A1'] }).required).toEqual([...FIXED, ...ELECTION]);
  });

  it.each([[3, 3], [2, 2], [0, 0]])('requires notes for %i documents: %i', (documents, notes) => {
    expect(articleParts({ electionMode: false, dokIds: ['A1', 'A2', 'A3'].slice(0, documents) }).minNotes).toBe(notes);
  });

  it('names only files that the aggregator orders', () => {
    for (const name of [...FIXED, ...ELECTION]) expect(AGGREGATION_ORDER).toContain(name);
  });
});

describe('reading a reply', () => {
  it('reads every file and ignores the text outside', () => {
    const read = readReply(`Sure!\n${replyOf(FIXED)}\nBye.`.replaceAll('\n', '\r\n'), NO_NOTES);
    expect(read.failures).toEqual([]);
    expect(read.complete).toBe(true);
    expect([...read.files]).toEqual(FIXED.map((name) => [name, 'Some text.\n']));
  });

  it('names a missing file', () => {
    const read = readReply(replyOf(FIXED.slice(1)), NO_NOTES);
    expect(read).toMatchObject({ complete: false, failures: ['the file executive-brief.md is missing'] });
  });

  it('names an empty file once', () => {
    const read = readReply(`${replyOf(FIXED.slice(1))}\n${file(FIXED[0], ' \n')}`, NO_NOTES);
    expect(read).toMatchObject({ complete: false, failures: ['the file executive-brief.md is empty'] });
  });

  it('keeps the first of a repeated file', () => {
    const read = readReply(`${replyOf(FIXED)}\n${file(FIXED[0], 'Second.')}`, NO_NOTES);
    expect(read).toMatchObject({ complete: true, failures: ['the file executive-brief.md stands more than once'] });
    expect(read.files.get(FIXED[0])).toBe('Some text.\n');
  });

  it('counts the notes against the least number', () => {
    const parts = articleParts({ electionMode: false, dokIds: ['A1', 'A2', 'A3'] });
    const read = readReply(replyOf([...FIXED, 'documents/A1-analysis.md']), parts);
    expect(read).toMatchObject({
      complete: false,
      failures: ['1 document note, but at least 3 are needed, from: documents/A1-analysis.md, documents/A2-analysis.md, documents/A3-analysis.md'],
    });
    expect(readReply(replyOf([...FIXED, ...parts.notes]), parts).complete).toBe(true);
  });

  it.each(['../../etc/passwd', '/etc/passwd', 'documents\\A1-analysis.md', 'Executive-Brief.md', 'swot-analysis.md', 'documents/A9-analysis.md', 'article.md'])(
    'refuses the unlisted name %s',
    (name) => {
      const read = readReply(`${replyOf(FIXED)}\n${file(name)}`, NO_NOTES);
      expect(read.failures).toEqual([`${name} is not a file of this article`]);
      expect([...read.files.keys()]).toEqual(FIXED);
    },
  );

  it('does not count a file whose end marker is missing', () => {
    const cutOff = `${replyOf(FIXED.slice(0, 4))}\n<<<FILE ${FIXED[4]}>>>\nHalf a sent`;
    expect(readReply(cutOff, NO_NOTES)).toMatchObject({ complete: false, failures: [`the file ${FIXED[4]} has no <<<END FILE>>> line`] });
  });

  it('does not let one file run into the next when an end marker is missing', () => {
    const read = readReply(`<<<FILE ${FIXED[0]}>>>\nText\n${replyOf(FIXED.slice(1))}`, NO_NOTES);
    expect(read.failures).toEqual([`the file ${FIXED[0]} has no <<<END FILE>>> line`]);
    expect(read.files.get(FIXED[1])).toBe('Some text.\n');
  });

  it.each(['---js\nprocess.exit(9)\n---\n# Title', `${String.fromCodePoint(0xFEFF)}---\ntitle: x\n---\n# Title`, `${String.fromCodePoint(0xA0)}\n---\na: 1\n---`])(
    'refuses a file that starts with front matter, which the aggregator would read as data or code',
    (text) => {
      const read = readReply(`${replyOf(FIXED.slice(1))}\n${file(FIXED[0], text)}`, NO_NOTES);
      expect(read).toMatchObject({ complete: false, failures: ['the file executive-brief.md starts with ---, which is not allowed'] });
      expect(read.files.has(FIXED[0])).toBe(false);
    },
  );

  it('refuses a reply over the limit unread', () => {
    const read = readReply(`${replyOf(FIXED)}${' '.repeat(MAX_WRITER_REPLY_CHARS)}`, NO_NOTES);
    expect(read).toMatchObject({ complete: false, failures: ['the reply is over 120,000 characters and was not read'] });
    expect(read.files.size).toBe(0);
  });
});
