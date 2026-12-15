/**
 * @module tests/article-feed/first-articles
 * @description The evidence of the two articles of 2026-12-15, which were
 * published before the newsroom saved it itself (US-0210: FR3.4).
 */

import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import { parseEvidence } from '../../scripts/article-feed/evidence.js';

const ROLES = ['documents', 'votes-coalitions', 'economy', 'outlook-risks', 'stakeholders'];

const read = (type: string): ReturnType<typeof parseEvidence> => (
  parseEvidence(fs.readFileSync(`analysis/daily/2026-12-15/${type}/evidence.json`, 'utf8'), `2026-12-15-${type}`)
);

describe('the evidence of the first two articles', () => {
  it.each([['interpellations', 18], ['committeeReports', 11]])('of %s is complete', (type, documents) => {
    const evidence = read(type);
    expect(evidence.covers).toEqual({ start: '2026-12-08', end: '2026-12-14' });
    expect(evidence.documents).toHaveLength(documents);
    expect(evidence.specialists.map(({ role }) => role)).toEqual(ROLES);
  });

  it('holds the two statements that were corrected, and why', () => {
    const { corrections = [], specialists } = read('interpellations');
    expect(corrections.map(({ role }) => role)).toEqual(['stakeholders', 'stakeholders']);
    expect(corrections[0].statement).toContain('have written to Trafikverket about the proposal');
    expect(corrections[1].statement).toContain('the previous government\'s November 2024 closure');
    expect(JSON.stringify(specialists)).not.toMatch(/have objected|after the Girjas ruling and the government's/);
    expect(read('committeeReports').corrections).toBeUndefined();
  });
});
