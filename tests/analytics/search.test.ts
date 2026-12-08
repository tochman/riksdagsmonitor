/**
 * @module Tests/Analytics/Search
 * @description Query matching over the site search index (U3, US2.4, AC2.4.2, AC2.4.3).
 *
 * The index is built in memory from the fixtures: members Anna Andersson (S), Bo Ågren (M) and
 * Eva Öberg (KD); votes B-0001..B-0006; documents FiU23, SoU5 and FiU2 of 2024/25.
 */
import { describe, expect, it } from 'vitest';

import { parseBallotPartyRows, parseCommitteeDecisions, parsePoliticians } from '../../src/browser/shared/analytics/records.js';
import {
  SEARCH_FALLBACK_LINKS,
  buildSearchIndex,
  matchQuery,
} from '../../src/browser/shared/analytics/search.js';
import { loadFixture } from './fixture-loader.js';

const index = buildSearchIndex(
  {
    politicians: parsePoliticians(loadFixture('politicians.csv')).records,
    ballotRows: parseBallotPartyRows(loadFixture('ballots.csv')).records,
    decisions: parseCommitteeDecisions(loadFixture('committee-decisions.csv')).records,
  },
  { generatedAt: '2026-12-05T00:00:00.000Z' },
);

function ids(query: string, options?: { perKind?: number }): string[] {
  return matchQuery(index, query, options).matches.map(e => e.id);
}

describe('matchQuery', () => {
  it('finds a member by name, a vote by title and a document by its number (AC2.4.2)', () => {
    expect(ids('Bo Ågren')).toEqual(['member:0100000000002']);
    expect(ids('Trafiksäkerhet')).toEqual(['vote:B-0006']);
    const byNumber = matchQuery(index, 'FiU23');
    expect(byNumber.byKind.document.map(e => e.id)).toEqual(['document:HC01FiU23']);
    expect(byNumber.byKind.vote.map(e => e.id)).toEqual(['vote:B-0005']);
    expect(ids('2024/25:FiU23')).toEqual(['vote:B-0005', 'document:HC01FiU23']);
  });

  it('matches a document number exactly, not as a prefix', () => {
    expect(ids('fiu2')).toEqual(['vote:B-0004', 'document:HC01FiU2']);
    expect(ids('2019/20:FiU2')).toEqual([]);
  });

  it('is case-insensitive and keeps å, ä and ö as their own letters', () => {
    expect(ids('ÅGREN')).toEqual(['member:0100000000002']);
    expect(ids('öberg')).toEqual(['member:0100000000004']);
    expect(ids('agren')).toEqual([]);
    expect(ids('  bo \t  ågren ')).toEqual(['member:0100000000002']);
  });

  it('needs every word of a multi-word query, each matching the start of a term', () => {
    expect(ids('statens budget')).toEqual(['vote:B-0004', 'vote:B-0001', 'document:HC01FiU2']);
    expect(ids('stat bud 2025')).toEqual(['vote:B-0004', 'document:HC01FiU2']);
    expect(ids('statens skatter')).toEqual([]);
  });

  it('groups results by kind, newest first, capped per kind with the full totals kept', () => {
    const result = matchQuery(index, 'statens', { perKind: 1 });
    expect(result.byKind.vote.map(e => e.id)).toEqual(['vote:B-0004']);
    expect(result.totals).toEqual({ member: 0, vote: 2, document: 1 });
    expect(result.matches.map(e => e.kind)).toEqual(['vote', 'document']);
  });

  it('says nothing matched and carries the dashboards and open-data links (AC2.4.3)', () => {
    const result = matchQuery(index, 'xyzzy');
    expect(result.matches).toEqual([]);
    expect(result.noMatches).toBe(true);
    expect(result.fallbackLinks).toEqual(SEARCH_FALLBACK_LINKS);
    expect(SEARCH_FALLBACK_LINKS.map(l => l.key)).toEqual(['dashboards', 'open-data']);
    expect(matchQuery(index, 'Bo').fallbackLinks).toEqual([]);
  });

  it('builds entries from sparse records and puts undated entries last', () => {
    const sparse = buildSearchIndex(
      {
        politicians: [
          { personId: '01', firstName: 'Ada', lastName: 'Nord', party: '', active: true, lastAssignmentDate: null },
          { personId: '02', firstName: 'Ada', lastName: 'Syd', party: 'V', active: true, lastAssignmentDate: '2025-01-01' },
        ],
        ballotRows: [],
        decisions: [
          { documentId: '', committeeReport: 'KU1', rm: '2025/26', committee: 'KU', title: 'Grundlag: ändringar', publicDate: '2025-10-01' },
        ],
      },
      { generatedAt: 'now', startDate: '2018-09-24' },
    );
    const nord = sparse.entries.find(e => e.id === 'member:01');
    expect(nord).toMatchObject({ title: 'Ada Nord', terms: ['ada', 'nord'], publishedOn: null });
    expect(sparse.entries.find(e => e.kind === 'document')).toMatchObject({
      id: 'document:2025/26:KU1',
      title: 'Grundlag: ändringar (2025/26:KU1)',
      terms: ['grundlag', 'ändringar', 'ku1', '2025/26:ku1'],
    });
    expect(matchQuery(sparse, 'ada').matches.map(e => e.id)).toEqual(['member:02', 'member:01']);
  });

  it('returns no results, without throwing, for an empty or whitespace query', () => {
    for (const query of ['', '   ', '\n\t', '—']) {
      const result = matchQuery(index, query);
      expect(result.matches).toEqual([]);
      expect(result.noMatches).toBe(false);
    }
  });
});
