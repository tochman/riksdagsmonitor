/**
 * @module supabase/functions/_shared/members/handlers
 * @description The members' area API (unit U8, MembersAccessGate):
 *
 * - `GET /api/members-file?path=<path>` serves one file of the private
 *   `members` bucket (voting histories, the member index, the committee
 *   forecasts) to an active subscriber. The access check runs first, on
 *   every request (AC8.4.1–AC8.4.4); then the path must be on the
 *   allow-list in `paths.ts` (400 `invalid_path`); a missing file is 404
 *   and Storage being down 503.
 * - `GET /api/members-briefings` lists U7's weekly briefing issues, newest
 *   first, and `?id=<uuid>` opens one, behind the same check (AC8.5.1).
 *
 * Every answer is `Cache-Control: private, no-store` with `nosniff`
 * (`gate.ts`), and renewed session cookies are passed back. The session,
 * active rule and JSON helpers are U1's and U6's, reused through `gate.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { HttpResult, IncomingRequest, Logger } from '../http.ts';
import {
  MEMBERS_ERROR_CODES,
  checkMembersAccess,
  deniedResult,
  membersError,
  membersHeaders,
  membersResult,
  type GateDeps,
} from './gate.ts';
import { parseMembersPath } from './paths.ts';
import type { BriefingReader, MembersStorage } from './storage.ts';

export interface MembersDeps extends GateDeps {
  storage: Pick<MembersStorage, 'download'>;
  briefings: BriefingReader;
  logger: Logger;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function methodNotAllowed(): HttpResult {
  return membersError(405, MEMBERS_ERROR_CODES.methodNotAllowed, [['Allow', 'GET']]);
}

function unavailable(deps: Pick<MembersDeps, 'logger'>, message: string, detail: string): HttpResult {
  deps.logger.error(message, { detail });
  return membersError(503, MEMBERS_ERROR_CODES.membersUnavailable);
}

/** `GET /api/members-file?path=…`. */
export async function handleMembersFile(request: IncomingRequest, deps: Omit<MembersDeps, 'briefings'>): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed();
  const access = await checkMembersAccess(request, deps);
  if (access.kind !== 'allowed') {
    if (access.kind === 'unavailable') deps.logger.error('members_access_unavailable', { detail: access.detail });
    return deniedResult(access);
  }
  const path = parseMembersPath(new URL(request.url).searchParams.get('path'));
  if (!path) return membersError(400, MEMBERS_ERROR_CODES.invalidPath, [], access.cookies);
  const file = await deps.storage.download(path);
  if (!file.ok) {
    if (file.reason === 'not_found') return membersError(404, MEMBERS_ERROR_CODES.notFound, [], access.cookies);
    return unavailable(deps, 'members_file_unavailable', file.detail);
  }
  return { status: 200, headers: membersHeaders(file.value.contentType, access.cookies), body: file.value.body };
}

/** `GET /api/members-briefings` and `GET /api/members-briefings?id=…`. */
export async function handleMembersBriefings(request: IncomingRequest, deps: Omit<MembersDeps, 'storage'>): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed();
  const access = await checkMembersAccess(request, deps);
  if (access.kind !== 'allowed') {
    if (access.kind === 'unavailable') deps.logger.error('members_access_unavailable', { detail: access.detail });
    return deniedResult(access);
  }
  const id = new URL(request.url).searchParams.get('id');
  if (id === null) {
    const issues = await deps.briefings.list();
    if (!issues.ok) return unavailable(deps, 'members_briefings_unavailable', issues.detail);
    return membersResult(200, { issues: issues.value }, access.cookies);
  }
  if (!UUID.test(id)) return membersError(404, MEMBERS_ERROR_CODES.notFound, [], access.cookies);
  const issue = await deps.briefings.get(id);
  if (!issue.ok) return unavailable(deps, 'members_briefings_unavailable', issue.detail);
  if (!issue.value) return membersError(404, MEMBERS_ERROR_CODES.notFound, [], access.cookies);
  return membersResult(200, { issue: issue.value }, access.cookies);
}
