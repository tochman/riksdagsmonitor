/**
 * @module tests/render-lib/newsroom-date-rules
 * @description What is different for articles from 2026-12-15 on: only the
 * files of the order list are published, and the renderer adds no fixed
 * political facts (US-0207, U5: BR2.1, BR2.5). Older articles stay as they
 * are.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { aggregateAnalysis } from '../../scripts/render-lib/aggregator/index.js';
import { renderArticleHtml } from '../../scripts/render-lib/article.js';
import { isNewsroomDate } from '../../scripts/render-lib/newsroom-dates.js';
import { buildGithubBlobUrl, buildGithubTreeUrl } from '../../scripts/render-lib/url-helpers.js';
import type { Language } from '../../scripts/types/language.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

const LAST_OLD = '2026-12-14';
const FIRST_NEW = '2026-12-15';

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

const assemble = (date: string): { markdown: string; artifactsUsed: readonly string[] } => aggregateAnalysis({
  subfolderAbsPath: folder, subfolderRepoRelPath: `analysis/daily/${date}/motions`, date, subfolder: 'motions',
});

describe('the date', () => {
  it('is 2026-12-15', () => {
    expect([LAST_OLD, FIRST_NEW, '2027-01-01', '2025-12-31'].map(isNewsroomDate)).toEqual([false, true, true, false]);
  });
});

describe('files outside the order list (BR2.1)', () => {
  beforeEach(() => {
    write('media-impact-analysis.md', '# Media\n\nExtra root text.\n');
    write('my-notes.md', '# Notes\n\nPrivate notes.\n');
  });

  it('are published in an older article', () => {
    const { markdown, artifactsUsed } = assemble(LAST_OLD);
    expect(markdown).toContain('Private notes.');
    expect(artifactsUsed).toContain('my-notes.md');
  });

  it('are in no part of a newer one', () => {
    const { markdown, artifactsUsed } = assemble(FIRST_NEW);
    expect(markdown).not.toMatch(/Private notes|my-notes|my notes/i);
    expect(artifactsUsed).not.toContain('my-notes.md');
  });

  it('do not hold back the notes on documents and the five election files', () => {
    const election = ['pestle-analysis.md', 'wildcards-blackswans.md', 'quantitative-swot.md', 'political-stride-assessment.md', 'cycle-trajectory.md'];
    election.forEach((name) => write(name, `# ${name}\n\nText of ${name}.\n`));
    write('documents/HD03101-analysis.md', '# HD03101\n\nText of the note.\n');
    const { markdown } = assemble(FIRST_NEW);
    expect(markdown).toContain('Text of the note.');
    for (const name of election) expect(markdown).toContain(`Text of ${name}.`);
  });
});

describe('links to the files behind an article', () => {
  beforeEach(() => {
    write('synthesis-summary.md', '# Why\n\nThe state pays more, and [the note on the bill](documents/HE03101-analysis.md#top) tells how much.\n');
    write('documents/HE03101-analysis.md', '# HE03101\n\nText of the note.\n');
  });

  it('go to the repository that holds them', () => {
    const older = assemble(LAST_OLD).markdown;
    const newer = assemble(FIRST_NEW).markdown;
    expect(older).toContain(`https://github.com/Hack23/riksdagsmonitor/blob/main/analysis/daily/${LAST_OLD}/motions/executive-brief.md`);
    expect(older).not.toContain('github.com/tochman/');
    for (const name of ['executive-brief.md', 'documents/HE03101-analysis.md', 'documents/HE03101-analysis.md#top']) {
      expect(newer).toContain(`(https://github.com/tochman/riksdagsmonitor/blob/main/analysis/daily/${FIRST_NEW}/motions/${name})`);
    }
    expect(newer).not.toContain('github.com/Hack23/');
  });

  it('keep the old repository for files that are no article of a day', () => {
    expect(buildGithubBlobUrl('/analysis/methodologies/x.md')).toBe('https://github.com/Hack23/riksdagsmonitor/blob/main/analysis/methodologies/x.md');
    expect(buildGithubTreeUrl(`analysis/daily/${FIRST_NEW}/motions`)).toBe(`https://github.com/tochman/riksdagsmonitor/tree/main/analysis/daily/${FIRST_NEW}/motions`);
  });
});

describe('the heading over what readers can decide', () => {
  it('says so in plain words in a newer article', () => {
    write('executive-brief.md', '# Riksdag backs more money\n\n## BLUF\n\nOne line.\n\n## Decisions This Brief Supports\n\n- Whether to wait.\n');
    expect(assemble(LAST_OLD).markdown).toContain('### Decisions and confidence context\n');
    expect(assemble(FIRST_NEW).markdown).toContain('### What this helps you decide\n');
    expect(assemble(FIRST_NEW).markdown).not.toContain('confidence context');
  });
});

describe('fixed political facts (BR2.5)', () => {
  const render = (date: string, lang: Language): Promise<string> => renderArticleHtml({
    markdown: `---\ndate: ${date}\nsubfolder: motions\nlanguage: ${lang}\n---\n## What Happened\n\nThe Social Democrats and the Moderates agree on SfU and KU, says Socialdemokraterna.\n\n## Why It Matters\n\nThe Sweden Democrats do not.\n`,
    lang,
    canonicalPath: `news/${date}-motions-${lang}.html`,
    subfolderRepoRelPath: `analysis/daily/${date}/motions`,
    artifactsUsed: ['executive-brief.md'],
  });
  const bodyOf = (html: string): string => /<article[\s\S]*<\/article>/.exec(html)?.[0] ?? '';

  it.each(['en', 'sv'] as const)('are in an older page and not in a newer one (%s)', async (lang) => {
    const [older, newer] = [bodyOf(await render(LAST_OLD, lang)), bodyOf(await render(FIRST_NEW, lang))];
    expect(older).toMatch(/rm-political-context/);
    expect(newer).not.toMatch(/rm-political-context/);
    expect(older).toMatch(/\d+ (?:seats|mandat)/i);
    expect(newer).not.toMatch(/\d+ (?:seats|mandat)/i);
  });
});
