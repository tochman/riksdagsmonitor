/**
 * @module Tests/Profiles/Fixtures
 * @description The profile page as the generator writes it (US-0106 U2),
 * for the ProfileView and gate tests: the fixture index and roles rows are
 * rendered with the real `renderProfileBody`, so the browser code is tested
 * against the markup the pages ship. Plus the prepared files the member and
 * minister figures are built from (US-0106 U11, U12), voting records, and a
 * `fetch` stub that answers each address.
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
  freeValue: 17, freeReason: '', freeAsOf: '2026-08-30',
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

/**
 * The files a member profile reads its figures from (US-0106 U12): the
 * Politician file, with the member above (present for 94 % of votes, never
 * against the party line), a member who votes against the party line and turns
 * up less often, one who is not in the member risk summary, one who sits for no
 * party and one more, so the typical member wrote 22 documents; and the real
 * 2025 party votes, with a 2024 row to show the newest year is used.
 */
export const REBEL_MEMBER_ID = '0100000000802';
export const MISSING_MEMBER_ID = '0100000000803';
export const INDEPENDENT_MEMBER_ID = '0100000000804';

export const POLITICIAN_MEMBERS_CSV = [
  'person_id,name,party,days,documents_last_year,documents_total,last_document,votes_last_year,absence_rate,rebel_rate,in_risk_summary,profile',
  `${MEMBER_ID},Member Eight,S,1434,56,300,2026-06-01,971,5.8,0,yes,yes`,
  `${REBEL_MEMBER_ID},Member Rebel,M,2000,10,50,,900,20,3.5,yes,yes`,
  `${MISSING_MEMBER_ID},Member Missing,KD,300,4,4,,,,,no,yes`,
  `${INDEPENDENT_MEMBER_ID},Member Free,-,3000,184,564,2026-07-03,971,24.1,0,yes,yes`,
  '0100000000805,Member Five,S,100,22,22,,971,10,0,yes,yes',
].join('\n');

export const ATTENDANCE_CSV = [
  'year,party,votes,absent,present_share',
  '2024,S,40000,8000,80',
  '2025,C,10848,1729,84.0616',
  '2025,KD,8588,1472,82.8598',
  '2025,L,7232,1373,81.0149',
  '2025,M,30736,4097,86.6704',
  '2025,MP,8136,1461,82.0428',
  '2025,S,47912,6384,86.6756',
  '2025,SD,32544,4452,86.3201',
  '2025,V,10751,1890,82.4202',
].join('\n');

export const MEMBER_DATES = {
  files: {
    'politician-members.csv': { asOf: '2026-08-29', source: 'risk/view_politician_risk_summary_sample.csv', rule: 'newest-record' },
    'attendance.csv': { asOf: '2025-12-31', source: 'party/distribution_annual_party_votes.csv', rule: 'newest-full-year' },
  },
};

/** A member profile page for another person id (same name and party as the fixture member). */
export const memberAt = (personId: string): ProfileIndexRow => ({ ...MEMBER, personId, path: `profiles/members/${personId}.html` });

/**
 * The Ministers files a minister profile reads its figures from (US-0106
 * U11): the posts, with the minister above in Health and Social Affairs, a
 * Culture minister outside the five busiest ministries and a minister with
 * no documents count; and the real 2025 bills per ministry.
 */
export const CULTURE_MINISTER_ID = '0100000000302';
export const NO_COUNT_MINISTER_ID = '0100000000303';

export const MINISTERS_PEOPLE_CSV = [
  'person_id,name,title,party,ministry,from,to,active,days,documents_last_year,bills,profile',
  `${MINISTER_ID},Minister Three,Socialtjänstminister,M,Socialdepartementet,2025-09-09,2026-10-02,yes,355,8,17,yes`,
  `${MINISTER_ID},Minister Three,Statsråd,M,Socialdepartementet,2024-09-10,2025-06-27,no,290,8,17,yes`,
  `${CULTURE_MINISTER_ID},Minister Four,Kulturminister,M,Kulturdepartementet,2025-09-09,2026-10-02,yes,355,2,11,yes`,
  `${NO_COUNT_MINISTER_ID},Minister Five,Finansminister,M,Finansdepartementet,2024-09-10,2026-10-02,yes,719,,169,yes`,
].join('\n');

export const MINISTERS_BILLS_CSV = [
  'year,ministry,bills,share',
  '2024,Finansdepartementet,54,29.5082',
  '2024,Socialdepartementet,19,10.3825',
  '2025,Finansdepartementet,65,30.0926',
  '2025,Justitiedepartementet,45,20.8333',
  '2025,Socialdepartementet,27,12.5',
  '2025,Landsbygds- och infrastrukturdepartementet,22,10.1852',
  '2025,Klimat- och näringslivsdepartementet,17,7.8704',
  '2025,Försvarsdepartementet,10,4.6296',
  '2025,Utbildningsdepartementet,10,4.6296',
  '2025,Utrikesdepartementet,8,3.7037',
  '2025,Kulturdepartementet,5,2.3148',
  '2025,Arbetsmarknadsdepartementet,4,1.8519',
  '2025,Statsrådsberedningen,3,1.3889',
].join('\n');

export const MINISTERS_DATES = {
  files: {
    'ministers-people.csv': { asOf: '2026-08-30', source: 'view_riksdagen_goverment_role_member_sample.csv', rule: 'days-served' },
    'ministers-bills.csv': { asOf: '2025-12-31', source: 'ministry/distribution_ministry_productivity_matrix.csv', rule: 'newest-full-year' },
  },
};

export function csv(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'text/csv' } });
}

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
