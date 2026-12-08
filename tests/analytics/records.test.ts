/**
 * @module Tests/Analytics/Records
 * @description Row parsers and the government-party lookup (U3, US5.1–US5.4, US8.11).
 */
import { describe, it, expect } from 'vitest';

import {
  governmentPartiesOn,
  normaliseCommittee,
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
  parseMemberBehaviour,
  parsePoliticians,
} from '../../src/browser/shared/analytics/records.js';
import type { BallotPartyRecord } from '../../src/browser/shared/analytics/records.js';
import { loadFixture } from './fixture-loader.js';

describe('parseBallotPartyRows', () => {
  it('maps a fixture row to a typed ballot party record', () => {
    const { records } = parseBallotPartyRows(loadFixture('ballot-rows-records.csv'));
    const expected: BallotPartyRecord = {
      voteId: 'B-0001:SAKFRÅGAN',
      ballotId: 'B-0001',
      concern: 'SAKFRÅGAN',
      party: 'S',
      rm: '2024/25',
      title: 'Riksbankens förvaltning',
      committeeReport: 'FiU23',
      voteDate: '2025-03-12',
      yesVotes: 170,
      noVotes: 160,
      partyYesVotes: 0,
      partyNoVotes: 100,
      partyAbstainVotes: 0,
      partyAbsentVotes: 7,
      partyTotalVotes: 107,
    };
    expect(records[0]).toEqual(expected);
    expect(records.map(r => r.party)).toEqual(['S', 'M']);
  });

  it('carries each party\'s abstentions from party_abstain_votes (U4, AC3.3.2)', () => {
    const base = {
      embedded_id_party: 'C', committee_report: 'TU6', rm: '2024/25', title: 'Färdtjänst', ballot_id: 'B-7',
      embedded_id_concern: 'SAKFRÅGAN', vote_date: '2025-02-26', yes_votes: 200, no_votes: 21,
      party_total_votes: 24, party_yes_votes: 0, party_no_votes: 0, party_absent_votes: 5,
    };
    expect(parseBallotPartyRows([{ ...base, party_abstain_votes: 19 }]).records[0].partyAbstainVotes).toBe(19);
    expect(parseBallotPartyRows([{ ...base, party_abstain_votes: 'many' }]).reasons).toEqual({ 'non-numeric': 1 });
    // Older exports without the column count no abstentions rather than dropping the row.
    expect(parseBallotPartyRows([base]).records[0].partyAbstainVotes).toBe(0);
  });

  it('skips and counts a missing ballot_id, non-numeric votes and an unparseable date', () => {
    const result = parseBallotPartyRows(loadFixture('ballot-rows-records.csv'));
    expect(result.records).toHaveLength(2);
    expect(result.skipped).toBe(3);
    expect(result.reasons).toEqual({ 'missing-id': 1, 'non-numeric': 1, 'invalid-date': 1 });
  });

  it('uses the ballot id alone as vote id when the row has no concern', () => {
    const { records } = parseBallotPartyRows([
      {
        embedded_id_party: 'V', committee_report: 'KU1', rm: '2023/24', title: 'T', ballot_id: 'B-9',
        embedded_id_concern: '', vote_date: '2024-01-10', yes_votes: 1, no_votes: 2,
        party_total_votes: 3, party_yes_votes: 1, party_no_votes: 2, party_absent_votes: 0,
      },
    ]);
    expect(records[0].voteId).toBe('B-9');
  });
});

describe('parseGovernmentRoles and governmentPartiesOn', () => {
  const { records: roles, skipped, reasons } = parseGovernmentRoles(loadFixture('government-roles.csv'));

  it('maps roles, keeps an open-ended role as toDate null and skips a bad date', () => {
    expect(roles).toHaveLength(6);
    expect(skipped).toBe(1);
    expect(reasons).toEqual({ 'invalid-date': 1 });
    expect(roles.find(r => r.party === 'M')).toEqual({
      personId: '0100000000013',
      party: 'M',
      roleCode: 'Statsminister',
      fromDate: '2022-10-18',
      toDate: null,
    });
  });

  it('includes parties with an active minister on the date and excludes ended roles', () => {
    expect([...governmentPartiesOn(roles, '2022-11-01')].sort()).toEqual(['KD', 'L', 'M']);
    expect([...governmentPartiesOn(roles, '2023-06-01')].sort()).toEqual(['KD', 'M']);
    expect([...governmentPartiesOn(roles, '2020-01-01')].sort()).toEqual(['MP', 'S']);
    expect([...governmentPartiesOn(roles, '2022-10-17')].sort()).toEqual(['S']);
  });

  it('ignores non-minister roles and returns an empty set when no one held office', () => {
    expect(governmentPartiesOn(roles, '2024-01-01').has('C')).toBe(false);
    expect(governmentPartiesOn(roles, '2010-01-01').size).toBe(0);
  });
});

describe('parseMemberBehaviour', () => {
  it('maps period rows, cuts the time off period_start and skips an unparseable date', () => {
    const result = parseMemberBehaviour(loadFixture('member-behaviour.csv'));
    expect(result.records).toHaveLength(3);
    expect(result.reasons).toEqual({ 'invalid-date': 1 });
    expect(result.records[1]).toEqual({
      personId: '0100000000001',
      periodStart: '2026-06-01',
      periodEnd: '2026-06-30',
      totalBallots: 93,
      avgAbsenceRate: 10.25,
    });
  });
});

describe('parseAnnualCommitteeDocuments', () => {
  it('normalises committee codes, drops ministries and a non-numeric year', () => {
    const result = parseAnnualCommitteeDocuments(loadFixture('annual-committee-documents.csv'));
    expect(result.records).toEqual([
      { year: 2024, committee: 'FIU', docCount: 120 },
      { year: 2024, committee: 'FIU', docCount: 5 },
      { year: 2024, committee: 'SOU', docCount: 80 },
      { year: 2025, committee: 'FIU', docCount: 100 },
      { year: 2025, committee: 'TU', docCount: 30 },
    ]);
    expect(result.reasons).toEqual({ 'not-a-committee': 1, 'non-numeric': 1 });
    expect(normaliseCommittee(' FöU ')).toBe('FÖU');
  });
});

describe('parseCommitteeDecisions', () => {
  it('maps decision rows and skips a row without a public date', () => {
    const result = parseCommitteeDecisions(loadFixture('committee-decisions.csv'));
    expect(result.records).toHaveLength(5);
    expect(result.reasons).toEqual({ 'invalid-date': 1 });
    expect(result.records[0]).toEqual({
      documentId: 'HC01FiU23',
      committeeReport: 'FiU23',
      rm: '2024/25',
      committee: 'FIU',
      title: 'Riksbankens verksamhet och förvaltning 2024',
      publicDate: '2025-03-10',
    });
  });
});

describe('parsePoliticians', () => {
  it('maps members with a boolean active flag and skips a row without a person_id', () => {
    const result = parsePoliticians(loadFixture('politicians.csv'));
    expect(result.records).toHaveLength(4);
    expect(result.reasons).toEqual({ 'missing-id': 1 });
    expect(result.records[1]).toEqual({
      personId: '0100000000002',
      firstName: 'Bo',
      lastName: 'Ågren',
      party: 'M',
      active: true,
      lastAssignmentDate: '2026-09-28',
    });
    expect(result.records[2].active).toBe(false);
  });

  it('restores the leading zero that dynamic CSV typing drops from a Riksdag person id', () => {
    const { records } = parsePoliticians([
      { person_id: 440673458216, first_name: 'A', last_name: 'B', party: 'C', active: 't' },
      { person_id: '0698463786600', first_name: 'D', last_name: 'E', party: 'S', active: 'f' },
    ]);
    expect(records.map(r => r.personId)).toEqual(['0440673458216', '0698463786600']);
  });
});
