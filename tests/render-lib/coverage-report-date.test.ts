/**
 * @module tests/render-lib/coverage-report-date
 * @description Articles from 2026-12-15 on have no coverage report, and older
 * ones keep it (US-0207, U4: BR3.7). Also pins how much the aggregator adds
 * to an article, which the newsroom's length limits build on.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ELECTION_FILES, ORDINARY_FILES } from '../../scripts/newsroom/analyse/parts.js';
import { splitFrontMatter } from '../../scripts/newsroom/translate/front-matter.js';
import { aggregateAnalysis } from '../../scripts/render-lib/aggregator/index.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

const HEADING = '## Analysis Artifact Coverage Report';
const NOTES = ['HD03101', 'HD03102', 'HD03103', 'HD03104', 'HD03105'].map((id) => `documents/${id}-analysis.md`);

let folder: string;

beforeEach(() => {
  folder = makeRunDir();
  fs.mkdirSync(path.join(folder, 'documents'));
  write('executive-brief.md', '# Riksdag backs more money for rail upkeep\n\n## BLUF\n\nOne line.\n');
});

afterEach(() => {
  removeRunDir(folder);
});

function write(name: string, text: string): void {
  fs.writeFileSync(path.join(folder, name), text);
}

function body(date: string, subfolder = 'motions'): string {
  const { markdown } = aggregateAnalysis({
    subfolderAbsPath: folder,
    subfolderRepoRelPath: `analysis/daily/${date}/${subfolder}`,
    date,
    subfolder,
  });
  return splitFrontMatter(markdown).body;
}

describe('the coverage report', () => {
  it('stays in an article from 2026-12-14, with or without a Swedish version', () => {
    expect(body('2026-12-14')).toContain(HEADING);
    write('article.sv.md', 'Svensk text.');
    expect(body('2026-12-14')).toContain(HEADING);
  });

  it.each(['2026-12-15', '2027-01-04'])('is left out of an article from %s', (date) => {
    expect(body(date)).not.toContain(HEADING);
    expect(body(date)).toContain('## Article Sources');
  });
});

describe('assembling', () => {
  it('gives the same body again when the two articles are in the folder', () => {
    write('risk-assessment.md', '# Risks\n\nOne risk.\n');
    const first = body('2026-12-15');
    write('article.md', first);
    write('article.sv.md', 'Svensk text.');
    expect(body('2026-12-15')).toBe(first);
  });

  it('adds less than 7,500 characters to an election article with all its files', () => {
    const line = 'One line.';
    for (const name of [...ORDINARY_FILES, ...ELECTION_FILES, ...NOTES]) if (name !== 'executive-brief.md') write(name, `# Title\n\n${line}\n`);
    const text = body('2026-12-15', 'election-cycle');
    expect(text.split(line)).toHaveLength(16);
    expect(text.length - 15 * line.length).toBeLessThan(7_500);
  });
});
