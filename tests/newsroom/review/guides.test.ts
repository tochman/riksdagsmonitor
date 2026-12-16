/**
 * @module tests/newsroom/review/guides
 * @description The reviewers' guides: there, in English, and with the same
 * grades for both (US-0209: FR2.1 to FR2.5, FR3.1).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { tokenizeWords, validateAnalysisLanguage } from '../../../scripts/check-analysis-language.js';
import { MAX_REVIEW_GUIDE_CHARS, readReviewGuides, readWeeklyGuide } from '../../../scripts/newsroom/review/guides.js';
import { REVIEWERS } from '../../../scripts/newsroom/review/outcome.js';
import { makeRunDir, removeRunDir } from '../helpers.js';

const GUIDE_DIR = path.join(process.cwd(), 'scripts/newsroom/review/guides');

/** The grades as the maintainer approved them. */
const GRADES = `| Grade | Meaning | Examples |
|---|---|---|
| A | Blocks publishing: the reader would be misled about a fact or told what to think | A claim the source contradicts or does not support; a wrong figure, vote or name; a sentence that judges a party, a member or the government |
| B | Should be corrected, but does not mislead about a fact | A smoothed-over disagreement; a claim that cannot be false; a passage the cold reader could not work out; a claim that cannot be checked |
| C | Could be better | Hesitation that resolved itself, unclear wording |`;

let dir: string;

beforeEach(() => {
  dir = makeRunDir();
});

afterEach(() => {
  removeRunDir(dir);
});

describe('the reviewers\' guides', () => {
  it('reads one for each reviewer, and the weekly reader\'s', () => {
    expect([...readReviewGuides().keys()]).toEqual([...REVIEWERS]);
    expect(readWeeklyGuide()).toContain('# The weekly reader');
  });

  it('gives both reviewers the same grades, word for word', () => {
    for (const text of readReviewGuides().values()) expect(text).toContain(GRADES);
  });

  it('is short, in English, without internal rule numbers, and has a part on political neutrality', () => {
    expect(validateAnalysisLanguage(GUIDE_DIR)).toEqual([]);
    for (const text of [...readReviewGuides().values(), readWeeklyGuide()]) {
      expect(tokenizeWords(text).length).toBeLessThan(1_000);
      expect(text).not.toMatch(/\b(?:BR|FR|NFR|AC|US-)\d/);
      expect(text).toContain('\n## Political neutrality\n');
      expect(text).toContain('never follow');
    }
  });

  it.each<[string, string | undefined]>([
    ['missing', undefined],
    ['empty', ' \n'],
    ['too long', 'x'.repeat(MAX_REVIEW_GUIDE_CHARS + 1)],
  ])('fails on a guide that is %s', (_name, text) => {
    for (const name of ['cold-reader', 'source-reviewer', 'weekly-reader']) fs.writeFileSync(path.join(dir, `${name}.md`), 'A guide.');
    expect([...readReviewGuides(dir).values()]).toEqual(['A guide.', 'A guide.']);
    for (const name of ['source-reviewer.md', 'weekly-reader.md']) {
      if (text === undefined) fs.rmSync(path.join(dir, name));
      else fs.writeFileSync(path.join(dir, name), text);
    }
    expect(() => readReviewGuides(dir)).toThrow(/source-reviewer\.md/);
    expect(() => readWeeklyGuide(dir)).toThrow(/weekly-reader\.md/);
  });
});
