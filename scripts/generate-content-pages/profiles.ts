/**
 * @module Infrastructure/GenerateContentPages/Profiles
 * @description The profile pages (US-0106 U2, ProfilePageGenerator, US1.5,
 * AC1.5.1, AC1.5.2): one static English page per row of
 * `cia-data/summaries/profile-index.csv`, at `profiles/members/<id>.html`
 * for a current member of the Riksdag and `profiles/ministers/<id>.html`
 * for a current minister, as drawn on the shared Profile board.
 *
 * Each page has the free basics in its HTML, for every visitor and for
 * search engines: the breadcrumb, the initials on the party colour (no
 * photo, `aria-hidden`), the name as the `h1`, the role line, the facts, the
 * one free figure with its data date (or "n/a" and why), and the committees
 * and roles, or the offices held. The subscriber gate's parts are in the
 * page, all hidden: the subscriber container `#profile-view`, which
 * ProfileView fills only after the gate says "subscribed", the empty slots
 * for its bars and Latest activity, and the locked panel the gate shows to
 * visitors who do not subscribe. No subscriber figure is in the HTML.
 *
 * Labels carry `data-i18n` keys, so the page is translated in the browser
 * into the chosen language, right to left for Arabic and Hebrew; their
 * English text comes from the English locale file. Names, party codes,
 * numbers and dates are data. A title, ministry or role word without a key
 * shows its Swedish text, and a Riksdag body without a name key its code.
 * The pages are indexable and go through `prepareUiPage` (canonical,
 * hreflang, the language head script).
 *
 * A record the generator cannot render fails it, naming the person id (NFR6).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import Papa from 'papaparse';

import {
  INDEPENDENT_PARTY,
  MINISTER_ROLE_TYPE,
  PARTY_CODES,
  PROFILE_REASONS,
  committeeKeyOf,
  readProfileIndexRow,
  readProfileRoleRow,
  textKeyOf,
  type PreparedRecord,
  type ProfileIndexRow,
  type ProfileKind,
  type ProfileRoleRow,
  type TextRow,
} from '../../src/browser/dashboard-views/summaries/profiles.js';
import { escapeHtml } from '../html-utils.js';
import { SUBSCRIBE_PAGE_PATH, renderBillingPage } from './subscribe.js';

/** The Subscribe page's address, as the gate and the billing links use it (`/subscribe/`). */
const SUBSCRIBE_HREF = `/${SUBSCRIBE_PAGE_PATH.replace(/index\.html$/, '')}`;

const LOCALES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'browser', 'i18n', 'locales');

/** The two prepared files the pages are written from. */
export const PROFILE_SOURCE_FILES = { index: 'profile-index.csv', roles: 'profile-roles.csv' } as const;

export interface ProfilePagesOptions {
  /** The site root the pages are written under. */
  readonly outDir: string;
  /** The folder holding `profile-index.csv` and `profile-roles.csv`. */
  readonly profilesDir: string;
  /** Where the count line goes; the console by default. */
  readonly log?: (line: string) => void;
}

// ─── English texts ────────────────────────────────────────────────────────────

type Messages = Readonly<Record<string, unknown>>;

let english: Messages | null = null;

function messages(): Messages {
  english ??= JSON.parse(readFileSync(join(LOCALES_DIR, 'en.json'), 'utf8')) as Messages;
  return english;
}

/** The English text of `key`, or `undefined` when the locale has none. */
function englishText(key: string): string | undefined {
  let node: unknown = messages();
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Messages)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** The English text of a key the page needs; a missing one fails the build. */
function required(key: string): string {
  const value = englishText(key);
  if (value === undefined) throw new Error(`profiles: the English locale has no "${key}"`);
  return value;
}

const esc = (value: string): string => escapeHtml(value);

/** An element holding a label: its English text and its key. */
function label(tag: string, key: string, attrs = ''): string {
  return `<${tag}${attrs ? ` ${attrs}` : ''} data-i18n="${key}">${esc(required(key))}</${tag}>`;
}

/** A keyed word when the locale has the key, otherwise `fallback` as plain text. */
function keyedOr(key: string, fallback: string): string {
  const value = englishText(key);
  return value === undefined ? esc(fallback) : `<span data-i18n="${key}">${esc(value)}</span>`;
}

// ─── Data formats ─────────────────────────────────────────────────────────────

const DAY = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const WHOLE = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

/** A date as English text in a `<time>`; the browser restates it in the interface language. */
function time(iso: string): string {
  return `<time datetime="${esc(iso)}" data-rm-date>${esc(DAY.format(new Date(`${iso}T00:00:00Z`)))}</time>`;
}

const whole = (value: number): string => WHOLE.format(value);

function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? words[words.length - 1]![0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

const partyClass = (party: string): string => (party === INDEPENDENT_PARTY ? 'independent' : party.toLowerCase());

/** "Social Democrats (S)", or "Independent" for a member who sits for no party. */
function partyName(party: string): string {
  if (party === INDEPENDENT_PARTY) return keyedOr('profiles.parties.independent', 'Independent');
  return `${keyedOr(`home.parties.${party}`, party)} (${esc(party)})`;
}

const titleOf = (title: string): string => keyedOr(`profiles.titles.${textKeyOf(title)}`, title);
const ministryOf = (ministry: string): string => keyedOr(`profiles.ministries.${textKeyOf(ministry)}`, ministry);

// ─── The page parts ───────────────────────────────────────────────────────────

interface KindParts {
  readonly folder: string;
  readonly parent: { readonly href: string; readonly key: string };
  readonly related: ReadonlyArray<readonly [string, string]>;
  readonly locked: readonly string[];
}

const KIND_PARTS: Readonly<Record<ProfileKind, KindParts>> = {
  member: {
    folder: 'members',
    parent: { href: '/politician-dashboard.html', key: 'dashboardHub.names.politician' },
    related: [
      ['/politician-dashboard.html', 'dashboardHub.names.politician'],
      ['/dashboards/parties.html', 'dashboardHub.names.parties'],
      ['/dashboards/attendance.html', 'dashboardHub.names.attendance'],
    ],
    locked: ['figures', 'comparison', 'votes', 'against'],
  },
  minister: {
    folder: 'ministers',
    parent: { href: '/dashboards/ministers.html', key: 'dashboardHub.names.ministers' },
    related: [
      ['/dashboards/ministers.html', 'dashboardHub.names.ministers'],
      ['/dashboards/government-alignment.html', 'dashboardHub.names.governmentAlignment'],
      ['/dashboards/committees.html', 'dashboardHub.names.committees'],
    ],
    // US-0106 U11: no export holds bill titles per minister, so the third item is the posts (open point 11).
    locked: ['figures', 'comparison', 'posts'],
  },
};

function crumbs(profile: ProfileIndexRow): string {
  const { parent } = KIND_PARTS[profile.kind];
  return `      <nav class="rm-profile-crumbs" aria-label="${esc(required('profiles.crumbLabel'))}" data-i18n-attr="aria-label:profiles.crumbLabel">
        ${label('a', 'frame.menu.dashboards', 'href="/dashboard/index.html"')} <span aria-hidden="true">/</span>
        ${label('a', parent.key, `href="${parent.href}" data-testid="profile-parent-link"`)} <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(profile.name)}</span>
      </nav>`;
}

function fact(key: string, value: string): string {
  return `            <div>${label('dt', key)}<dd>${value}</dd></div>`;
}

function head(profile: ProfileIndexRow): string {
  const member = profile.kind === 'member';
  const role = member
    ? label('p', 'profiles.member.role', 'class="rm-profile-role"')
    : `<p class="rm-profile-role">${titleOf(profile.roleCode)}, ${ministryOf(profile.ministryCode)}</p>`;
  const days = profile.days === null ? required('dashboardFramework.na.value') : whole(profile.days);
  const facts = member
    ? [fact('profiles.facts.party', partyName(profile.party)), fact('profiles.facts.daysInRiksdag', esc(days))]
    : [
      fact('profiles.facts.party', partyName(profile.party)),
      fact('profiles.facts.ministerSince', profile.since ? time(profile.since) : esc(required('dashboardFramework.na.value'))),
      fact('profiles.facts.daysInOffice', esc(days)),
    ];
  return `        <div class="rm-profile-head">
          <div class="rm-profile-initials rm-profile-initials--${partyClass(profile.party)}" aria-hidden="true">${esc(initialsOf(profile.name))}</div>
          <div class="rm-profile-id">
            <h1 id="profile-name" data-rm-gate-heading tabindex="-1">${esc(profile.name)}</h1>
            ${role}
            <dl class="rm-profile-facts">
${facts.join('\n')}
            </dl>
          </div>
        </div>`;
}

const REASON_KEYS: Readonly<Record<string, string>> = {
  [PROFILE_REASONS.notInRiskSummary]: 'profiles.reasons.notInRiskSummary',
  [PROFILE_REASONS.noAbsenceRate]: 'profiles.reasons.noAbsenceRate',
  [PROFILE_REASONS.noBillCount]: 'profiles.reasons.noBillCount',
};

function freeFigure(profile: ProfileIndexRow): string {
  const base = `profiles.free.${profile.kind}`;
  let value: string;
  let reason = '';
  if (profile.freeValue === null) {
    const key = REASON_KEYS[profile.freeReason];
    if (!key) throw new Error(`unknown free figure reason "${profile.freeReason}"`);
    value = label('span', 'dashboardFramework.na.value', 'class="rm-profile-free-value" data-testid="profile-free-value"');
    reason = `\n          ${label('p', key, 'class="rm-profile-free-reason"')}`;
  } else {
    const shown = profile.kind === 'member' ? `${whole(profile.freeValue)} %` : whole(profile.freeValue);
    value = `<span class="rm-profile-free-value" data-testid="profile-free-value">${esc(shown)}</span>`;
  }
  const date = profile.freeAsOf
    ? `\n          <p class="rm-profile-date">${label('span', 'profiles.asOf')} ${time(profile.freeAsOf)}. ${label('span', 'profiles.source')}</p>`
    : '';
  return `        <section class="rm-profile-free" data-rm-profile-free aria-labelledby="profile-free-heading">
          ${label('h2', `${base}.title`, 'id="profile-free-heading"')}
          <div class="rm-profile-free-row">${value}${label('span', `${base}.label`, 'class="rm-profile-free-label"')}</div>${reason}${date}
        </section>`;
}

/** What a member's role is in: a committee or other Riksdag body by name key or code, a party by name. */
function memberOrg(role: ProfileRoleRow): string {
  if (role.roleType === 'partiuppdrag') return PARTY_CODES.includes(role.orgCode) ? partyName(role.orgCode) : esc(role.orgCode);
  const key = `dashboardViews.committees.names.${committeeKeyOf(role.orgCode)}`;
  return englishText(key) === undefined ? esc(role.orgCode) : `${keyedOr(key, role.orgCode)} (${esc(role.orgCode)})`;
}

function roleItem(role: ProfileRoleRow): string {
  let what: string;
  let when: string;
  if (role.roleType === MINISTER_ROLE_TYPE) {
    what = titleOf(role.role);
    when = role.to === ''
      ? `${label('span', 'profiles.roles.since')} ${time(role.from)}`
      : `${role.from ? time(role.from) : ''} – ${time(role.to)}`;
  } else {
    what = memberOrg(role);
    const days = role.days === null ? '' : `, ${whole(role.days)} ${label('span', 'profiles.roles.daysInTotal')}`;
    when = `${keyedOr(`profiles.roleNames.${textKeyOf(role.role)}`, role.role)}${days}`;
  }
  return `            <li><span class="rm-profile-role-what">${what}</span><span class="rm-profile-role-when">${when}</span></li>`;
}

function roles(profile: ProfileIndexRow, list: readonly ProfileRoleRow[]): string {
  const member = profile.kind === 'member';
  const note = member ? `\n          ${label('p', 'profiles.roles.noDates', 'class="rm-profile-roles-note"')}` : '';
  return `        <div class="rm-profile-columns">
          <div class="rm-profile-bars" data-rm-profile-bars hidden></div>
          <section class="rm-profile-roles" aria-labelledby="profile-roles-heading">
          ${label('h2', member ? 'profiles.roles.memberTitle' : 'profiles.roles.ministerTitle', 'id="profile-roles-heading"')}${note}
          <ul class="rm-profile-role-list" data-testid="profile-roles">
${list.map(roleItem).join('\n')}
          </ul>
          </section>
        </div>`;
}

function locked(profile: ProfileIndexRow): string {
  const { locked: items } = KIND_PARTS[profile.kind];
  const lead = profile.kind === 'member' ? 'profiles.locked.leadMember' : 'profiles.locked.leadMinister';
  return `        <section class="rm-profile-locked" data-rm-gate-locked aria-labelledby="profile-locked-heading" hidden>
          ${label('h2', 'profiles.locked.title', 'id="profile-locked-heading"')}
          ${label('p', lead)}
          <ul class="rm-profile-locked-list" data-testid="profile-locked-list">
${items.map((item) => `            ${label('li', `profiles.locked.${profile.kind}.${item}`)}`).join('\n')}
          </ul>
          <div class="rm-profile-locked-actions">
            ${label('a', 'profiles.locked.subscribe', `class="rm-button" href="${SUBSCRIBE_HREF}" data-testid="profile-subscribe-link"`)}
            ${label('a', 'profiles.locked.signIn', 'href="/sign-in/" data-rm-gate-locked-sign-in data-testid="profile-sign-in-link"')}
          </div>
        </section>`;
}

function related(profile: ProfileIndexRow): string {
  const links = KIND_PARTS[profile.kind].related
    .map(([href, key]) => `          <li>${label('a', key, `href="${href}" data-testid="profile-related-link"`)}</li>`);
  return `      <section class="rm-profile-related" aria-labelledby="profile-related-heading">
        ${label('h2', 'profiles.related', 'id="profile-related-heading"')}
        <ul class="rm-profile-related-list" role="list">
${links.join('\n')}
        </ul>
      </section>`;
}

/** The page content between the frame's header and footer. */
export function renderProfileBody(profile: ProfileIndexRow, list: readonly ProfileRoleRow[]): string {
  return `    <div class="rm-page rm-profile" id="profile-basics" data-rm-profile-kind="${profile.kind}" data-rm-person-id="${esc(profile.personId)}">
${crumbs(profile)}
      <section class="rm-gate rm-profile-gate" data-rm-gate="profile-${profile.kind}" data-rm-gate-text-ended="profiles.gate.ended" data-rm-gate-text-unavailable="profiles.gate.unavailable" aria-labelledby="profile-name">
${head(profile)}
        <p class="rm-gate-status" role="status" data-rm-gate-status hidden></p>
        <div class="rm-gate-notice" data-rm-gate-notice hidden></div>
        <p class="rm-gate-sign-in" data-rm-gate-sign-in hidden></p>
${freeFigure(profile)}
        <div class="rm-gate-dashboard" data-rm-gate-dashboard hidden>
          <div id="profile-view" class="rm-profile-view" data-rm-profile-view></div>
        </div>
${roles(profile, list)}
${locked(profile)}
        <div class="rm-profile-activity" data-rm-profile-activity hidden></div>
        <p class="rm-gate-free" data-rm-gate-free hidden></p>
      </section>
${related(profile)}
    </div>`;
}

/** The plain-text role of a profile, for the page title and description. */
function plainRole(profile: ProfileIndexRow): string {
  if (profile.kind === 'member') return required('profiles.member.role');
  return englishText(`profiles.titles.${textKeyOf(profile.roleCode)}`) ?? profile.roleCode;
}

function plainParty(party: string): string {
  return party === INDEPENDENT_PARTY ? required('profiles.parties.independent') : englishText(`home.parties.${party}`) ?? party;
}

/** One whole profile page. */
export function renderProfilePage(profile: ProfileIndexRow, list: readonly ProfileRoleRow[]): string {
  const role = plainRole(profile);
  const description = profile.kind === 'member'
    ? `${profile.name}, ${role} (${plainParty(profile.party)}): days in the Riksdag, committees and roles, and attendance in the last year.`
    : `${profile.name}, ${role} (${plainParty(profile.party)}): offices held and days in office.`;
  return renderBillingPage({ title: `${profile.name}: ${role}`, description, canonicalPath: profile.path, currentSection: 'dashboards' }, renderProfileBody(profile, list));
}

// ─── Reading and writing ──────────────────────────────────────────────────────

function readPrepared(dir: string, file: string): TextRow[] {
  const path = join(dir, file);
  if (!existsSync(path)) throw new Error(`profiles: ${path} not found; run the dashboard data builder first`);
  const parsed = Papa.parse<Record<string, string>>(readFileSync(path, 'utf8'), { header: true, dynamicTyping: false, skipEmptyLines: true });
  if (parsed.errors.length > 0) throw new Error(`profiles: ${file} cannot be read: ${parsed.errors[0]!.message}`);
  return parsed.data;
}

function checked<T>(file: string, record: PreparedRecord<T>): T {
  if (!record.ok) throw new Error(`profiles: ${file}: person ${record.personId || '(no person id)'}: ${record.problem}`);
  return record.row;
}

/** Write one page per row of `profile-index.csv` under `outDir`; returns the files written. */
export function generateProfilePages(options: ProfilePagesOptions): string[] {
  const log = options.log ?? ((line: string) => console.log(line));
  const index = readPrepared(options.profilesDir, PROFILE_SOURCE_FILES.index)
    .map((row) => checked(PROFILE_SOURCE_FILES.index, readProfileIndexRow(row)));
  const roles = readPrepared(options.profilesDir, PROFILE_SOURCE_FILES.roles)
    .map((row) => checked(PROFILE_SOURCE_FILES.roles, readProfileRoleRow(row)));
  const byPerson = new Map<string, ProfileRoleRow[]>();
  for (const role of roles) {
    const key = `${role.kind}:${role.personId}`;
    byPerson.set(key, [...(byPerson.get(key) ?? []), role]);
  }
  const written = index.map((profile) => {
    if (!PARTY_CODES.includes(profile.party)) throw new Error(`profiles: ${profile.kind} ${profile.personId}: unknown party "${profile.party}"`);
    let html: string;
    try {
      html = renderProfilePage(profile, byPerson.get(`${profile.kind}:${profile.personId}`) ?? []);
    } catch (error: unknown) {
      throw new Error(`profiles: ${profile.kind} ${profile.personId}: ${(error as Error).message}`, { cause: error });
    }
    const file = join(options.outDir, 'profiles', KIND_PARTS[profile.kind].folder, `${profile.personId}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    return file;
  });
  const members = index.filter((profile) => profile.kind === 'member').length;
  log(`Wrote ${written.length} profile pages (${members} members, ${written.length - members} ministers)`);
  return written;
}
