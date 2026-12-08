/**
 * @module Tests/Analytics/Index
 * @description The public surface of the analytics library (U3): every figure and the matcher are
 * exported from `src/browser/shared/analytics/index.ts`, and they are the same functions as in their
 * modules.
 */
import { describe, expect, it } from 'vitest';

import * as analytics from '../../src/browser/shared/analytics/index.js';
import { governmentAlignment } from '../../src/browser/shared/analytics/alignment.js';
import { matchQuery } from '../../src/browser/shared/analytics/search.js';

describe('analytics public surface', () => {
  it('exports every figure, the search functions and the record parsers', () => {
    const expected = [
      'governmentAlignment',
      'closestVotes',
      'partyAttendance',
      'memberAttendance',
      'committeeWorkload',
      'forecastReportWeek',
      'buildSearchIndex',
      'matchQuery',
      'parseBallotPartyRows',
      'parseGovernmentRoles',
      'parseMemberBehaviour',
      'parseAnnualCommitteeDocuments',
      'parseCommitteeDecisions',
      'parsePoliticians',
      'termFor',
      'sessionFor',
      'isoWeek',
    ];
    const surface = analytics as unknown as Record<string, unknown>;
    for (const name of expected) {
      expect(typeof surface[name], name).toBe('function');
    }
    expect(analytics.MIN_REPORTED_MATTERS).toBe(5);
    expect(analytics.SEARCH_INDEX_START).toBe('2018-09-24');
  });

  it('re-exports the module functions themselves', () => {
    expect(analytics.governmentAlignment).toBe(governmentAlignment);
    expect(analytics.matchQuery).toBe(matchQuery);
  });
});
