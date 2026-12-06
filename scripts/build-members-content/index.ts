/**
 * @module Scripts/BuildMembersContent
 * @description The nightly members' content job (unit U8,
 * MembersContentBuilder, US8.6, US8.11), run by
 * `.github/workflows/nightly-members-content.yml` at 04:30 UTC.
 *
 * 1. Reads the CIA politician export and the committee decisions from
 *    `cia-data/`.
 * 2. For each member seated now, fetches every vote of the current term
 *    from the Riksdag open-data API, builds the history and uploads it at
 *    once (AC8.6.1, AC8.6.2). A member whose votes cannot be read is
 *    recorded as failed and nothing is uploaded for them, so their file
 *    from the last good run stays in place.
 * 3. Uploads the member index for the page's search.
 * 4. Builds and uploads the committee forecasts with U3's
 *    `forecastReportWeek` (AC8.11.1, AC8.11.2, AC8.11.4).
 *
 * Every file is complete before it is uploaded. The outcome lists failed
 * members (by name and id) and failed uploads; the command line turns any
 * failure into a non-zero exit.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import { termFor, type Term } from '../../src/browser/shared/analytics/periods.js';
import type { MembersStorage } from '../../supabase/functions/_shared/members/storage.js';
import { MEMBERS_PATHS, historyPath } from '../../supabase/functions/_shared/members/paths.js';
import { buildForecasts, toCommitteeMatters } from './forecasts.js';
import { buildHistory, buildHistoryIndex, seatedMembers, termSessions, type SeatedMember } from './histories.js';
import type { RiksdagVoteClient } from './riksdag-votes.js';
import { toFile, uploadFile, type BuiltFile } from './upload.js';

/** The CIA exports the job reads, relative to the data directory. */
export const MEMBERS_SOURCES = {
  politicians: 'view_riksdagen_politician_sample.csv',
  decisions: 'view_riksdagen_committee_decisions.csv',
} as const;

export interface BuildDeps {
  votes: RiksdagVoteClient;
  storage: Pick<MembersStorage, 'upload'>;
  /** Reads a CIA export by file name; throws when it is missing. */
  readSource(file: string): Promise<string>;
  now(): Date;
  log: { info(line: string): void; error(line: string): void };
}

export interface BuildOutcome {
  uploaded: string[];
  failedMembers: Array<{ personId: string; name: string; detail: string }>;
  failedUploads: Array<{ path: string; detail: string }>;
}

function logLine(level: string, message: string, fields: Record<string, unknown> = {}): string {
  return JSON.stringify({ level, job: 'build-members-content', message, ...fields });
}

async function upload(deps: BuildDeps, outcome: BuildOutcome, file: BuiltFile): Promise<void> {
  const result = await uploadFile(deps.storage, file);
  if (result.ok) {
    outcome.uploaded.push(file.path);
    return;
  }
  outcome.failedUploads.push({ path: file.path, detail: result.detail });
  deps.log.error(logLine('error', 'upload_failed', { path: file.path, detail: result.detail }));
}

async function buildHistories(deps: BuildDeps, outcome: BuildOutcome, context: { members: SeatedMember[]; term: Term; today: string; generatedAt: string }): Promise<void> {
  const sessions = termSessions(context.term, context.today);
  for (const member of context.members) {
    const votes = await deps.votes.fetchMemberVotes(member.personId, sessions);
    if (!votes.ok) {
      outcome.failedMembers.push({ personId: member.personId, name: member.name, detail: votes.detail });
      deps.log.error(logLine('error', 'member_failed', { personId: member.personId, reason: votes.reason, detail: votes.detail }));
      continue;
    }
    const history = buildHistory(member, votes.votes, { term: context.term, generatedAt: context.generatedAt });
    await upload(deps, outcome, toFile(historyPath(member.personId), history));
  }
}

/** Runs the whole job. Throws only when a source file is missing or unreadable, before any upload. */
export async function buildMembersContent(deps: BuildDeps): Promise<BuildOutcome> {
  const [politicians, decisions] = await Promise.all([
    deps.readSource(MEMBERS_SOURCES.politicians),
    deps.readSource(MEMBERS_SOURCES.decisions),
  ]);
  const memberRows = parseCSV(politicians);
  const matters = toCommitteeMatters(parseCSV(decisions));
  const now = deps.now();
  const today = now.toISOString().slice(0, 10);
  const generatedAt = now.toISOString();
  const term = termFor(today);
  if (!term) throw new Error(`no parliamentary term known for ${today}`);
  const members = seatedMembers(memberRows, term);
  if (members.length === 0) throw new Error(`${MEMBERS_SOURCES.politicians}: no seated members`);

  const outcome: BuildOutcome = { uploaded: [], failedMembers: [], failedUploads: [] };
  deps.log.info(logLine('info', 'start', { members: members.length, term: term.id }));
  await buildHistories(deps, outcome, { members, term, today, generatedAt });
  await upload(deps, outcome, toFile(MEMBERS_PATHS.historyIndex, buildHistoryIndex(members, { term, generatedAt })));
  await upload(deps, outcome, toFile(MEMBERS_PATHS.forecasts, buildForecasts(matters, { today, generatedAt })));
  deps.log.info(logLine('info', 'done', {
    uploaded: outcome.uploaded.length,
    failedMembers: outcome.failedMembers.length,
    failedUploads: outcome.failedUploads.length,
  }));
  return outcome;
}
