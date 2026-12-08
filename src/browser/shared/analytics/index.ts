/**
 * @module Shared/Analytics
 * @description Public surface of the parliament analytics library (unit U3: ParliamentAnalytics and
 * SiteSearch). Pure and DOM-free, so browser bundles and Node build scripts both import it. Inputs are
 * rows from the existing `parseCSV` (`src/browser/cia/csv-utils.ts`), turned into typed records by the
 * parsers below.
 */
export {
  COMMITTEE_CODES,
  governmentPartiesOn,
  groupPartyRowsByVote,
  isMinisterRole,
  normaliseCommittee,
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
  parseMemberBehaviour,
  parsePoliticians,
} from './records.js';
export type {
  AnnualCommitteeDocuments,
  BallotPartyRecord,
  CommitteeDecision,
  CsvRow,
  GovernmentRole,
  MemberBehaviour,
  ParseResult,
  Politician,
  SkipReason,
} from './records.js';

export { TERM_STARTS, addDays, daysBetween, isoWeek, periodOfVote, sessionFor, termFor, toIsoDate } from './periods.js';
export type { IsoWeek, PeriodKind, Term } from './periods.js';

export { governmentAlignment } from './alignment.js';
export type { AlignmentResult, AlignmentShare } from './alignment.js';

export { closestVotes } from './close-votes.js';
export type { CloseVote, CloseVoteOptions } from './close-votes.js';

export { memberAttendance, partyAttendance } from './attendance.js';
export type { PartyAttendance } from './attendance.js';

export { committeeWorkload } from './workload.js';
export type { CommitteeWorkload } from './workload.js';

export { MIN_REPORTED_MATTERS, forecastReportWeek } from './forecast.js';
export type { CommitteeMatter, ForecastBasis, ReportForecast } from './forecast.js';

export {
  DEFAULT_RESULTS_PER_KIND,
  RIKSDAGEN_URLS,
  SEARCH_FALLBACK_LINKS,
  SEARCH_INDEX_START,
  buildSearchIndex,
  matchQuery,
  normaliseText,
  tokenise,
} from './search.js';
export type {
  SearchFallbackLink,
  SearchIndexEntry,
  SearchIndexFile,
  SearchIndexSources,
  SearchKind,
  SearchResult,
} from './search.js';
