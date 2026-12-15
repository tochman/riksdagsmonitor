/**
 * @module tests/newsroom/translate/front-matter.test
 * @description Splitting off the front matter and writing it back for the
 * Swedish article (US-0508, U3: BR1.3, NFR5.1, NFR7.3). Values are read back
 * with gray-matter too, because that is what the renderer uses.
 */

import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';

import { readTitleFields, splitFrontMatter, swedishDocument } from '../../../scripts/newsroom/translate/front-matter.js';

const FRONT_MATTER = [
  'date: 2026-12-15',
  'subfolder: motions',
  'slug: 2026-12-15-motions',
  'generated_at: 2026-12-15T06:00:00Z',
  'language: en',
  'layout: article',
].join('\n');

const BODY = '## What Happened\n\nThe Riksdag voted.\n';
const ENGLISH = `---\n${FRONT_MATTER}\n---\n\n${BODY}`;

describe('splitFrontMatter', () => {
  it('splits the front matter from the body', () => {
    expect(splitFrontMatter(ENGLISH)).toEqual({ frontMatter: FRONT_MATTER, body: `\n${BODY}` });
  });

  it('returns the whole text as body when there is no front matter', () => {
    expect(splitFrontMatter(BODY)).toEqual({ frontMatter: undefined, body: BODY });
    const unclosed = '---\nlanguage: en\n\ntext';
    expect(splitFrontMatter(unclosed)).toEqual({ frontMatter: undefined, body: unclosed });
  });

  it('keeps text between two thematic breaks in the body, so it is translated and checked', () => {
    const text = '---\n\nThe vote was 176 to 173.\n\n---\n\nMore.';
    expect(splitFrontMatter(text)).toEqual({ frontMatter: undefined, body: text });
  });

  it('reads Windows line endings', () => {
    expect(splitFrontMatter('---\r\nlanguage: en\r\n---\r\ntext')).toEqual({ frontMatter: 'language: en', body: 'text' });
  });
});

describe('swedishDocument', () => {
  const texts = { title: 'Riksdagen röstade', description: 'En kort text.', body: '## Vad som hände\n\nRiksdagen röstade.' };

  it('sets language to sv, adds title and description, and keeps every other line as it was', () => {
    const { frontMatter, body } = splitFrontMatter(swedishDocument(FRONT_MATTER, texts));
    const lines = frontMatter?.split('\n') ?? [];
    expect(lines).toEqual([
      ...FRONT_MATTER.split('\n').map((line) => (line === 'language: en' ? 'language: sv' : line)),
      'title: "Riksdagen röstade"',
      'description: "En kort text."',
    ]);
    expect(body).toBe(`\n${texts.body}\n`);
  });

  it('replaces an English title and description, also when they span several lines', () => {
    const english = 'title: >-\n  A long\n\n  English title\nlanguage: en\ndescription: English\nlayout: article';
    const { frontMatter } = splitFrontMatter(swedishDocument(english, texts));
    expect(frontMatter).toBe('language: sv\nlayout: article\ntitle: "Riksdagen röstade"\ndescription: "En kort text."');
  });

  it('writes a front matter block when the English article has none', () => {
    expect(matter(swedishDocument(undefined, texts)).data).toEqual({ language: 'sv', title: texts.title, description: texts.description });
  });

  it.each([
    ['quotes', 'Ministern: "Vi backar inte" \\ säger \'nej\''],
    ['a colon and a hash', 'Budget: 5 % #1'],
    ['a line break', 'Första raden\nandra raden'],
    ['a YAML marker', '--- - [x] {y}'],
    ['rare separators', `a${String.fromCodePoint(0x2028, 0x85, 0xfeff)}b`],
  ])('writes a title with %s as valid YAML that reads back equal', (_name, title) => {
    const written = swedishDocument(FRONT_MATTER, { ...texts, title });
    const { frontMatter } = splitFrontMatter(written);
    expect(readTitleFields(frontMatter)).toEqual({ title, description: texts.description });
    expect(matter(written).data.title).toBe(title);
  });
});

describe('readTitleFields', () => {
  it('leaves out fields that are missing, empty or no text', () => {
    expect(readTitleFields(undefined)).toEqual({});
    expect(readTitleFields(FRONT_MATTER)).toEqual({});
    expect(readTitleFields('title: ""\ndescription: 5')).toEqual({});
  });

  it('throws on front matter that is not valid YAML', () => {
    expect(() => readTitleFields('title: "open')).toThrow();
  });
});
