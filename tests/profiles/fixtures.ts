/**
 * @module Tests/Profiles/Fixtures
 * @description The profile page as the generator writes it (US-0106 U2),
 * for the ProfileView and gate tests: the fixture index and roles rows are
 * rendered with the real `renderProfileBody`, so the browser code is tested
 * against the markup the pages ship. Plus a person figure file and voting
 * records, and a `fetch` stub that answers each address.
 */
import { vi } from 'vitest';

import { renderProfileBody } from '../../scripts/generate-content-pages/profiles.js';
import type { ProfileIndexRow, ProfileRoleRow } from '../../src/browser/dashboard-views/summaries/profiles.js';

export const MEMBER_ID = '0100000000801';
export const MINISTER_ID = '0100000000301';

export const MEMBER: ProfileIndexRow = {
  kind: 'member', personId: MEMBER_ID, path: `profiles/members/${MEMBER_ID}.html`, name: 'Member Eight', party: 'S',
  roleCode: '', ministryCode: '', since: '', days: 1434, freeValue: 94.2, freeReason: '', freeAsOf: '2026-08-29',
};

export const MINISTER: ProfileIndexRow = {
  kind: 'minister', personId: MINISTER_ID, path: `profiles/ministers/${MINISTER_ID}.html`, name: 'Minister Three', party: 'M',
  roleCode: 'Socialtjänstminister', ministryCode: 'Socialdepartementet', since: '2025-09-09', days: 355,
  freeValue: null, freeReason: 'bills-unverified', freeAsOf: '2026-10-02',
};

const MEMBER_ROLES: ProfileRoleRow[] = [
  { kind: 'member', personId: MEMBER_ID, roleType: 'uppdrag', role: 'Ledamot', orgCode: 'FiU', from: '', to: '', days: 1455 },
];

const MINISTER_ROLES: ProfileRoleRow[] = [
  { kind: 'minister', personId: MINISTER_ID, roleType: 'government', role: 'Socialtjänstminister', orgCode: 'Socialdepartementet', from: '2025-09-09', to: '', days: 355 },
];

/** Put a profile page's content in the document body. */
export function loadProfile(profile: ProfileIndexRow = MEMBER): void {
  const html = renderProfileBody(profile, profile.kind === 'member' ? MEMBER_ROLES : MINISTER_ROLES);
  document.body.replaceChildren(...new DOMParser().parseFromString(`<main>${html}</main>`, 'text/html').body.childNodes);
}

/** A person figure file, with text that would be markup if it were ever written as HTML. */
export const PERSON_FILE = {
  asOf: '2026-08-29',
  summary: 'Member Eight was present for 94 % of votes in the last year. <img src=x onerror=alert(1)>',
  figures: [
    { key: 'present', label: 'Votes present for in the last year', value: 94, unit: 'percent' },
    { key: 'documents', label: 'Documents written last year <b>bold</b>', value: 56, unit: 'count' },
  ],
  comparison: {
    title: 'Member Eight turns up more often than the party and the chamber',
    note: 'Share of votes present for: the member in the last year, the party and the chamber in 2025.',
    asOf: '2025-12-31',
    unit: 'percent',
    bars: [
      { label: 'Member Eight', value: 94 },
      { label: 'Social Democrats', value: 87 },
      { label: 'The chamber', value: 85 },
    ],
  },
};

export const VOTES = {
  tookSeatOn: '',
  votes: [
    { date: '2026-03-04', matter: 'FiU18', point: '2', subject: 'Older vote <script>x</script>', vote: 'no' },
    { date: '2026-06-10', matter: 'SkU5', point: '1', subject: 'Newest vote', vote: 'yes' },
    { date: '2026-05-01', matter: 'JuU3', point: '4', subject: 'Middle vote', vote: 'absent' },
  ],
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** What each address answers with; an address not listed gets a 404. */
export type Answers = Readonly<Record<string, () => Response | Promise<Response>>>;

/** A `fetch` stub that answers by the start of the address. */
export function fetchStub(answers: Answers) {
  return vi.fn(async (url: string, _init?: RequestInit): Promise<Response> => {
    const match = Object.keys(answers).find((prefix) => url.startsWith(prefix));
    return match ? answers[match]!() : json({ error: 'not_found' }, 404);
  });
}

/** Let pending promises settle. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}
