/**
 * @module scripts/newsroom/analyse/roles
 * @description The six specialist roles as data, and their guides in
 * `roles/*.md` (US-0207, U4: BR1.1, BR1.2, ADR-005). All guides are read and
 * checked before the first Claude call, so a broken one costs nothing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ContextFileName } from '../bundle/types.js';
import type { RoleId } from './outcome.js';

/** The longest guide, the share U2 set aside for it in a specialist's input. */
export const MAX_GUIDE_CHARS = 12_000;

/** One specialist role. */
export interface RoleDefinition {
  roleId: RoleId;
  /** The guide's file name in `roles/`. */
  guide: string;
  /** The digests the role reads besides the documents. */
  contextParts: readonly ContextFileName[];
  electionOnly: boolean;
}

/** The roles, in the order they are started and reported. */
export const ROLES: readonly RoleDefinition[] = [
  { roleId: 'documents', guide: 'documents.md', contextParts: [], electionOnly: false },
  { roleId: 'votes-coalitions', guide: 'votes-coalitions.md', contextParts: ['votes', 'europe'], electionOnly: false },
  { roleId: 'economy', guide: 'economy.md', contextParts: ['imf', 'scb', 'riksbank'], electionOnly: false },
  { roleId: 'outlook-risks', guide: 'outlook-risks.md', contextParts: ['calendar'], electionOnly: false },
  { roleId: 'stakeholders', guide: 'stakeholders.md', contextParts: [], electionOnly: false },
  { roleId: 'election', guide: 'election.md', contextParts: [], electionOnly: true },
];

/** The roles that analyse an article: five, and six in an election run. */
export function rolesFor(electionMode: boolean): readonly RoleDefinition[] {
  return ROLES.filter((role) => electionMode || !role.electionOnly);
}

/** A role guide is missing, empty or too long. */
export class RoleGuideError extends Error {
  override name = 'RoleGuideError';
}

const GUIDE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'roles');

/** Reads one guide; fails when it is missing, empty or longer than `max`. */
export function readGuide(dir: string, file: string, max: number = MAX_GUIDE_CHARS): string {
  let text: string;
  try {
    text = fs.readFileSync(path.join(dir, file), 'utf8').trim();
  } catch (error) {
    throw new RoleGuideError(`role guide ${file} cannot be read`, { cause: error });
  }
  if (text === '') throw new RoleGuideError(`role guide ${file} is empty`);
  if (text.length > max) throw new RoleGuideError(`role guide ${file} is over ${max} characters`);
  return text;
}

/** Reads and checks the guides of all roles. */
export function readGuides(dir: string = GUIDE_DIR): ReadonlyMap<RoleId, string> {
  return new Map(ROLES.map((role) => [role.roleId, readGuide(dir, role.guide)]));
}
