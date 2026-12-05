/**
 * @module Tests/PublicPages/LearnContent
 * @description The Learn lesson files and their checks
 * (U4, US9.1: AC9.1.1, AC9.1.2; US9.2: AC9.2.1, AC9.2.2).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import {
  LessonContentError,
  REQUIRED_LESSON_SLUGS,
  assertRequiredLessons,
  parseLessonFile,
  type Lesson,
} from '../../scripts/generate-learn/lessons.js';
import { referenceDateFor, validateLessonVotes } from '../../scripts/generate-learn/validate.js';
import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import { groupPartyRowsByVote, parseBallotPartyRows } from '../../src/browser/shared/analytics/records.js';
import { loadCsvFixture, REPO_ROOT } from './fixtures.js';

const TITLES = {
  en: ['Who the 349 members are', 'How a bill becomes law', 'What a committee does', 'How a government is formed', 'Reading the data yourself'],
  sv: ['Vilka de 349 ledamöterna är', 'Hur ett lagförslag blir lag', 'Vad ett utskott gör', 'Hur en regering bildas', 'Läs datan själv'],
} as const;

function readLessons(lang: 'en' | 'sv'): Lesson[] {
  const raw: unknown = JSON.parse(readFileSync(join(REPO_ROOT, 'content', 'learn', `${lang}.json`), 'utf8'));
  return parseLessonFile(raw, lang);
}

function lesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    number: 1,
    slug: 'who-the-349-members-are',
    title: 'Who the 349 members are',
    summary: 'A short summary.',
    readingMinutes: 6,
    body: [{ type: 'paragraph', text: 'Body text.' }],
    votes: ['A-2024:SAKFRÅGAN'],
    links: [{ href: '../dashboards/parties.html', label: 'Party dashboard' }],
    discussionQuestions: ['What do you think?'],
    ...overrides,
  };
}

const VOTES = groupPartyRowsByVote(parseBallotPartyRows(loadCsvFixture('ballot-party-rows.csv')).records);

describe.each(['en', 'sv'] as const)('content/learn/%s.json', (lang) => {
  it('has the five numbered lessons with the required titles', () => {
    const lessons = readLessons(lang);
    expect(lessons.map((l) => l.number)).toEqual([1, 2, 3, 4, 5]);
    expect(lessons.map((l) => l.slug)).toEqual([...REQUIRED_LESSON_SLUGS]);
    expect(lessons.map((l) => l.title)).toEqual([...TITLES[lang]]);
  });

  it('names only real votes from the newest term in the CIA ballot export', () => {
    const csv = readFileSync(join(REPO_ROOT, 'cia-data', 'view_riksdagen_committee_ballot_decision_party_summary.csv'), 'utf8');
    const votes = groupPartyRowsByVote(parseBallotPartyRows(parseCSV(csv)).records);
    const { date } = referenceDateFor(votes, new Date().toISOString().slice(0, 10));
    expect(() => validateLessonVotes(readLessons(lang), votes, date)).not.toThrow();
  });

  it('gives every lesson a summary, a reading time, a vote and discussion questions', () => {
    for (const l of readLessons(lang)) {
      expect(l.summary.length, `lesson ${l.number}`).toBeGreaterThan(0);
      expect(l.readingMinutes, `lesson ${l.number}`).toBeGreaterThan(0);
      expect(l.votes.length, `lesson ${l.number}`).toBeGreaterThan(0);
      expect(l.discussionQuestions.length, `lesson ${l.number}`).toBeGreaterThan(0);
    }
  });
});

describe('parseLessonFile', () => {
  it('rejects a file for the wrong language', () => {
    expect(() => parseLessonFile({ language: 'sv', lessons: [] }, 'en')).toThrow(LessonContentError);
  });

  it('rejects a lesson with no discussion questions, naming the lesson', () => {
    const file = { language: 'en', lessons: [lesson({ discussionQuestions: [] })] };
    expect(() => parseLessonFile(file, 'en')).toThrow(/lesson 1.*discussion/i);
  });

  it('rejects lessons out of order, naming the misplaced lesson', () => {
    const file = { language: 'en', lessons: [lesson({ number: 2, slug: 'how-a-bill-becomes-law' })] };
    expect(() => parseLessonFile(file, 'en')).toThrow(/en lesson 2 is out of order: expected lesson 1/);
  });

  it('rejects an empty list block, naming the lesson', () => {
    const raw = { ...lesson(), body: [{ type: 'list', items: [] }] };
    expect(() => parseLessonFile({ language: 'en', lessons: [raw] }, 'en')).toThrow(/en lesson 1/);
  });
});

describe('assertRequiredLessons', () => {
  it('names the first missing lesson', () => {
    expect(() => assertRequiredLessons([lesson()], 'sv')).toThrow('sv lesson 2 must be "how-a-bill-becomes-law", found "nothing"');
  });

  it('accepts the five lessons in both real files', () => {
    expect(() => assertRequiredLessons(readLessons('en'), 'en')).not.toThrow();
    expect(() => assertRequiredLessons(readLessons('sv'), 'sv')).not.toThrow();
  });
});

describe('validateLessonVotes', () => {
  it('accepts lessons whose votes are in the reference term', () => {
    expect(() => validateLessonVotes([lesson()], VOTES, '2025-06-01')).not.toThrow();
  });

  it('rejects a lesson with no vote, naming the lesson', () => {
    expect(() => validateLessonVotes([lesson({ number: 3, votes: [] })], VOTES, '2025-06-01'))
      .toThrow(/lesson 3/i);
  });

  it('rejects a vote from an earlier term, naming the lesson and the vote', () => {
    expect(() => validateLessonVotes([lesson({ number: 2, votes: ['B-2019:SAKFRÅGAN'] })], VOTES, '2025-06-01'))
      .toThrow(/lesson 2.*B-2019:SAKFRÅGAN.*2022–2026/i);
  });

  it('rejects a vote id that is not in the ballot data', () => {
    expect(() => validateLessonVotes([lesson({ votes: ['NOPE:SAKFRÅGAN'] })], VOTES, '2025-06-01'))
      .toThrow(/NOPE:SAKFRÅGAN/);
  });
});

describe('referenceDateFor', () => {
  it('uses today when the data has votes from the current term', () => {
    expect(referenceDateFor(VOTES, '2025-06-01')).toEqual({ date: '2025-06-01', isCalendarTerm: true });
  });

  it('falls back to the newest vote when the data has none from the current term', () => {
    expect(referenceDateFor(VOTES, '2026-12-05')).toEqual({ date: '2025-02-26', isCalendarTerm: false });
  });
});
