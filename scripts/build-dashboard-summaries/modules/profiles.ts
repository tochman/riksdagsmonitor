/**
 * @module Scripts/BuildDashboardSummaries/Modules/Profiles
 * @description Writes the profile pages' two prepared files (US-0106 U2,
 * US1.5, AC1.5.1). `profile-index.csv`: one row per current member of the
 * Riksdag (`active_parliament = t`) and per current minister (`active = t`);
 * a person who is both has a row of each kind. `profile-roles.csv`: each
 * member's committees, other Riksdag bodies and party roles from
 * `roles_json`, and each minister's offices, newest first. The page
 * generator writes one page per index row, and later units link only to
 * people in the index, so a link never points at a missing page. A
 * minister's free figure is their bills as a minister (`total_propositions`,
 * every post they have held), the same count the Ministers dashboard shows
 * (US-0106 U11, US10.2, open point 4).
 *
 * A record the build cannot use fails it, naming the person id (NFR6): a
 * person id that is not one, a missing name, a party code that is not a
 * known party, a person listed twice in one kind, or a `roles_json` that
 * cannot be read. The exports' columns are checked first. The index is dated
 * by its newest free figure date, the roles by the government role file.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  MEMBER_ROLE_TYPES,
  MINISTER_ROLE_TYPE,
  PARTY_CODES,
  PROFILE_EXPORTS as EXPORTS,
  PROFILE_EXPORT_COLUMNS as COLUMNS,
  PROFILE_FILES,
  PROFILE_REASONS,
  isPersonId,
  parseProfileExperienceRows,
  parseProfileGovernmentRoleRows,
  parseProfileMemberRows,
  parseProfileRiskRows,
  profileIndexSummary,
  profilePath,
  profileRolesSummary,
  type PersonRole,
  type ProfileExperienceRecord,
  type ProfileGovernmentRoleRecord,
  type ProfileIndexRow,
  type ProfileKind,
  type ProfileMemberRecord,
  type ProfileRiskRecord,
  type ProfileRoleRow,
} from '../../../src/browser/dashboard-views/summaries/profiles.js';
import { daysServedDate, newestDate } from '../dates.js';
import { DashboardSummaryBuildError, preparedCsv, type SourceParser, type SummaryModule } from '../module-api.js';
import { requireColumns } from '../sources.js';

/** The file each profile summary is written to, relative to the output directory. */
export const PROFILES_OUTPUTS = {
  index: PROFILE_FILES.index.replace(/^summaries\//, ''),
  roles: PROFILE_FILES.roles.replace(/^summaries\//, ''),
} as const;

/** A parser that first checks the export has every column it reads. */
function checked<T>(file: string, columns: readonly string[], parse: SourceParser<T>): SourceParser<T> {
  return (rows: readonly CsvRow[]) => {
    const first = rows[0];
    const header = first ? [Object.fromEntries(Object.keys(first).map((column) => [column, '']))] : [];
    requireColumns(file, header, columns);
    return parse(rows);
  };
}

const readMembers = checked(EXPORTS.members, COLUMNS.members, parseProfileMemberRows);
const readMinisters = checked(EXPORTS.ministers, COLUMNS.ministers, parseProfileGovernmentRoleRows);
const readExperience = checked(EXPORTS.experience, COLUMNS.experience, parseProfileExperienceRows);
const readRisk = checked(EXPORTS.risk, COLUMNS.risk, parseProfileRiskRows);

/** Fail the build naming the person, for a record it cannot use (NFR6). */
function fail(kind: ProfileKind, personId: string, problem: string): never {
  throw new DashboardSummaryBuildError(`${PROFILES_OUTPUTS.index}: ${kind} ${personId || '(no person id)'}: ${problem}`);
}

interface Person {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
}

/** Check each person's id, name and party, and that no one is listed twice; returns them in person id order. */
function checkPeople<T extends Person>(kind: ProfileKind, people: readonly T[]): T[] {
  const seen = new Set<string>();
  for (const person of people) {
    if (!isPersonId(person.personId)) fail(kind, person.personId, 'not a person id (digits starting with 0)');
    if (person.firstName === '' || person.lastName === '') fail(kind, person.personId, 'missing name');
    if (!PARTY_CODES.includes(person.party)) fail(kind, person.personId, `unknown party "${person.party}"`);
    if (seen.has(person.personId)) fail(kind, person.personId, 'listed more than once');
    seen.add(person.personId);
  }
  return [...people].sort((a, b) => a.personId.localeCompare(b.personId));
}

const nameOf = (person: Person): string => `${person.firstName} ${person.lastName}`;
const byId = <T extends { readonly personId: string }>(records: readonly T[]): Map<string, T> =>
  new Map(records.map((record) => [record.personId, record]));

/** A member's index row; attendance in the last year is 100 − the absence rate, or empty with a reason. */
function memberRow(member: ProfileMemberRecord, risk: ProfileRiskRecord | undefined, riskDate: string): ProfileIndexRow {
  const absence = risk?.absenceRate ?? null;
  const reason = !risk ? PROFILE_REASONS.notInRiskSummary : absence === null ? PROFILE_REASONS.noAbsenceRate : '';
  return {
    kind: 'member', personId: member.personId, path: profilePath('member', member.personId), name: nameOf(member),
    party: member.party, roleCode: '', ministryCode: '', since: '', days: member.daysInRiksdag,
    freeValue: absence === null ? null : Math.round((100 - absence) * 100) / 100, freeReason: reason, freeAsOf: riskDate,
  };
}

/**
 * A minister's index row, from the office held now. The free figure is the
 * government bills put to the Riksdag as a minister, in every office
 * (`total_propositions`; US-0106 U11, open point 4), dated by the day the
 * export's days in office run to (rule `days-served`, open point 7); without
 * a count it is empty with a reason, never 0.
 */
function ministerRow(office: ProfileGovernmentRoleRecord, figuresDate: string): ProfileIndexRow {
  return {
    kind: 'minister', personId: office.personId, path: profilePath('minister', office.personId), name: nameOf(office),
    party: office.party, roleCode: office.title, ministryCode: office.ministry, since: office.from, days: office.days,
    freeValue: office.bills, freeReason: office.bills === null ? PROFILE_REASONS.noBillCount : '', freeAsOf: figuresDate,
  };
}

const typeOrder = (type: string): number => MEMBER_ROLE_TYPES.indexOf(type);

/** A member's listed roles: committees, other Riksdag bodies, then party roles, each by total days, most first. */
function memberRoles(personId: string, experience: ProfileExperienceRecord | undefined): ProfileRoleRow[] {
  if (experience && experience.roles === null) fail('member', personId, `${EXPORTS.experience}: roles_json cannot be read`);
  const roles: readonly PersonRole[] = experience?.roles ?? [];
  return roles
    .filter((role) => typeOrder(role.type) >= 0)
    .sort((a, b) => typeOrder(a.type) - typeOrder(b.type) || (b.days ?? 0) - (a.days ?? 0) || a.org.localeCompare(b.org))
    .map((role) => ({ kind: 'member', personId, roleType: role.type, role: role.role, orgCode: role.org, from: '', to: '', days: role.days }));
}

/** A minister's offices, newest first; the office held now has no end date. */
function ministerOffices(personId: string, offices: readonly ProfileGovernmentRoleRecord[]): ProfileRoleRow[] {
  return offices
    .filter((office) => office.personId === personId)
    .sort((a, b) => b.from.localeCompare(a.from) || b.to.localeCompare(a.to))
    .map((office) => ({
      kind: 'minister', personId, roleType: MINISTER_ROLE_TYPE, role: office.title, orgCode: office.ministry,
      from: office.from, to: office.current ? '' : office.to, days: office.days,
    }));
}

export const summaryModule: SummaryModule = {
  id: 'profiles',
  build(context) {
    const allMembers = context.read(EXPORTS.members, readMembers);
    const offices = context.read(EXPORTS.ministers, readMinisters);
    const experience = byId(context.read(EXPORTS.experience, readExperience));
    const risk = context.read(EXPORTS.risk, readRisk);
    const riskByPerson = byId(risk);
    const riskDate = newestDate(risk.map((record) => record.latestDate)) ?? '';
    const snapshot = newestDate(offices.map((office) => office.to)) ?? '';

    const members = checkPeople('member', allMembers.filter((member) => member.current));
    const ministers = checkPeople('minister', offices.filter((office) => office.current));
    const figuresDate = daysServedDate(ministers.map((office) => ({ from: office.from, days: office.days, active: true }))) ?? snapshot;
    const index = [
      ...members.map((member) => memberRow(member, riskByPerson.get(member.personId), riskDate)),
      ...ministers.map((office) => ministerRow(office, figuresDate)),
    ];
    const roles = [
      ...members.flatMap((member) => memberRoles(member.personId, experience.get(member.personId))),
      ...ministers.flatMap((office) => ministerOffices(office.personId, offices)),
    ];
    const indexDate = newestDate(index.map((row) => row.freeAsOf));
    const indexSource = indexDate !== null && indexDate === figuresDate ? EXPORTS.ministers : EXPORTS.risk;
    return [
      preparedCsv(PROFILES_OUTPUTS.index, profileIndexSummary(index), { asOf: indexDate, source: indexSource, rule: 'newest-record' }),
      preparedCsv(PROFILES_OUTPUTS.roles, profileRolesSummary(roles), { asOf: snapshot || null, source: EXPORTS.ministers, rule: 'newest-record' }),
    ];
  },
};
