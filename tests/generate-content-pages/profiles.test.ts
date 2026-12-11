/**
 * @module Tests/GenerateContentPages/Profiles
 * @description The profile page generator (US-0106 U2, US1.5, AC1.5.1,
 * AC1.5.2): one static English page per row of `profile-index.csv`, with
 * the free basics in the HTML (breadcrumb, initials on the party colour,
 * name, role line, facts, the free figure with its date, and the roles or
 * offices), the subscriber gate's parts and the locked panel, and no
 * subscriber content. Labels carry `data-i18n` keys; names, parties' codes
 * and dates are data. The pages go through `prepareUiPage` and are
 * indexable. A record that cannot be rendered fails, naming the person id.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { generateProfilePages } from '../../scripts/generate-content-pages/profiles.js';
import { fixturePath, tempDir } from '../public-pages/fixtures.js';

const MEMBER = '0100000000801';
const INDEPENDENT = '0100000000802';
const MINISTER = '0100000000301';

interface Run {
  readonly outDir: string;
  readonly written: string[];
  readonly lines: string[];
}

function run(profilesDir = fixturePath('profiles')): Run {
  const outDir = tempDir('profiles');
  const lines: string[] = [];
  const written = generateProfilePages({ outDir, profilesDir, log: (line) => lines.push(line) });
  return { outDir, written, lines };
}

function page(outDir: string, kind: 'members' | 'ministers', id: string): Document {
  const html = readFileSync(join(outDir, 'profiles', kind, `${id}.html`), 'utf8');
  return new DOMParser().parseFromString(html, 'text/html');
}

function html(outDir: string, kind: 'members' | 'ministers', id: string): string {
  return readFileSync(join(outDir, 'profiles', kind, `${id}.html`), 'utf8');
}

/** A copy of the fixtures with one index line replaced. */
function brokenFixtures(from: string, to: string): string {
  const dir = tempDir('profiles-broken');
  const index = readFileSync(fixturePath('profiles', 'profile-index.csv'), 'utf8');
  writeFileSync(join(dir, 'profile-index.csv'), index.replace(from, to));
  copyFileSync(fixturePath('profiles', 'profile-roles.csv'), join(dir, 'profile-roles.csv'));
  return dir;
}

const text = (node: Element | null | undefined): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** A fact row as read aloud: its term, then its value. */
const factText = (row: Element | null | undefined): string => [...(row?.children ?? [])].map((part) => text(part)).join(' ');

describe('the profile page generator (US1.5)', () => {
  it('writes one page per index row at profiles/members/<id>.html or profiles/ministers/<id>.html, and no other page', () => {
    const { outDir, written } = run();
    expect(written.map((file) => file.slice(outDir.length + 1)).sort()).toEqual([
      `profiles/members/${MEMBER}.html`,
      `profiles/members/${INDEPENDENT}.html`,
      `profiles/ministers/${MINISTER}.html`,
    ]);
    expect(readdirSync(join(outDir, 'profiles')).sort()).toEqual(['members', 'ministers']);
    expect(readdirSync(join(outDir, 'profiles', 'members')).length).toBe(2);
    expect(existsSync(join(outDir, 'profiles', 'ministers', `${MINISTER}.html`))).toBe(true);
  });

  it('puts the free basics in the HTML: breadcrumb, name as the h1, initials on the party token, role line, facts and roles (AC1.5.1)', () => {
    const { outDir } = run();
    const member = page(outDir, 'members', MEMBER);
    const crumbs = member.querySelector('nav.rm-profile-crumbs');
    expect(crumbs?.querySelector('a[href="/dashboard/index.html"]')).not.toBeNull();
    expect(crumbs?.querySelector('[data-testid="profile-parent-link"]')?.getAttribute('href')).toBe('/politician-dashboard.html');
    expect(text(crumbs?.querySelector('[aria-current="page"]'))).toBe('Member Eight');
    expect(member.querySelectorAll('h1')).toHaveLength(1);
    expect(text(member.querySelector('h1'))).toBe('Member Eight');
    const initials = member.querySelector('.rm-profile-initials');
    expect(initials?.getAttribute('aria-hidden')).toBe('true');
    expect(initials?.classList.contains('rm-profile-initials--s')).toBe(true);
    expect(text(initials)).toBe('ME');
    expect(text(member.querySelector('.rm-profile-role'))).toBe('Member of the Riksdag');
    const facts = [...member.querySelectorAll('.rm-profile-facts > div')].map((row) => factText(row));
    expect(facts).toEqual(['Party Social Democrats (S)', 'Days in the Riksdag 1,434']);
    const roles = [...member.querySelectorAll('[data-testid="profile-roles"] li')].map((row) => factText(row));
    expect(roles).toEqual([
      'Finance (FiU) Member, 1,455 days in total',
      'Taxation (SkU) Substitute, 1,447 days in total',
      'NR Substitute, 1,481 days in total',
      'Social Democrats (S) Group leader, 300 days in total',
    ]);
    expect(text(member.querySelector('.rm-profile-roles-note'))).toMatch(/dates are not in the data/i);

    const minister = page(outDir, 'ministers', MINISTER);
    expect(minister.querySelector('[data-testid="profile-parent-link"]')?.getAttribute('href')).toBe('/dashboards/ministers.html');
    expect(text(minister.querySelector('.rm-profile-role'))).toBe('Minister for Social Services, Ministry of Health and Social Affairs');
    expect([...minister.querySelectorAll('.rm-profile-facts > div')].map((row) => factText(row)))
      .toEqual(['Party Moderates (M)', 'Minister since 9 September 2025', 'Days in office 355']);
    expect([...minister.querySelectorAll('[data-testid="profile-roles"] li')].map((row) => factText(row))).toEqual([
      'Minister for Social Services Since 9 September 2025',
      'Minister 18 October 2022 – 10 September 2024',
    ]);
    const independent = page(outDir, 'members', INDEPENDENT);
    expect(independent.querySelector('.rm-profile-initials')?.classList.contains('rm-profile-initials--independent')).toBe(true);
    expect(factText(independent.querySelector('.rm-profile-facts > div'))).toBe('Party Independent');
  });

  it('gives the free figure its sentence and data date, and "n/a" with its reason when it has no value', () => {
    const { outDir } = run();
    const member = page(outDir, 'members', MEMBER);
    const free = member.querySelector('[data-rm-profile-free]');
    expect(text(free?.querySelector('h2'))).toBe('Free: attendance in the last year');
    expect(text(free?.querySelector('[data-testid="profile-free-value"]'))).toBe('94 %');
    expect(text(free?.querySelector('.rm-profile-free-label'))).toMatch(/present for in the 12 months to the data date/);
    expect(free?.querySelector('time')?.getAttribute('datetime')).toBe('2026-08-29');
    expect(text(free?.querySelector('.rm-profile-date'))).toBe('Data as of 29 August 2026. Source: CIA open data, built from the Riksdag’s records.');

    const independent = page(outDir, 'members', INDEPENDENT).querySelector('[data-rm-profile-free]');
    expect(text(independent?.querySelector('[data-testid="profile-free-value"]'))).toBe('n/a');
    expect(independent?.querySelector('.rm-profile-free-reason')?.getAttribute('data-i18n')).toBe('profiles.reasons.notInRiskSummary');
    expect(text(independent)).not.toMatch(/\b0 %/);

    const minister = page(outDir, 'ministers', MINISTER).querySelector('[data-rm-profile-free]');
    // US-0106 U11: the bills the minister has put to the Riksdag as a minister, dated to the days in office.
    expect(text(minister?.querySelector('h2'))).toBe('Free: bills as a minister');
    expect(text(minister?.querySelector('[data-testid="profile-free-value"]'))).toBe('17');
    expect(text(minister?.querySelector('.rm-profile-free-label'))).toMatch(/as a minister, in every post/);
    expect(minister?.querySelector('.rm-profile-free-reason')).toBeNull();
    expect(minister?.querySelector('time')?.getAttribute('datetime')).toBe('2026-08-30');
  });

  it('has no subscriber figure, summary, comparison bar or activity item in the HTML (AC1.5.2)', () => {
    const { outDir } = run();
    for (const doc of [page(outDir, 'members', MEMBER), page(outDir, 'ministers', MINISTER)]) {
      const view = doc.getElementById('profile-view');
      expect(view, 'the subscriber container').not.toBeNull();
      expect(view?.children).toHaveLength(0);
      expect(text(view)).toBe('');
      for (const slot of ['[data-rm-profile-bars]', '[data-rm-profile-activity]']) {
        expect(doc.querySelector(slot)?.children, slot).toHaveLength(0);
        expect(doc.querySelector(slot)?.hasAttribute('hidden'), slot).toBe(true);
      }
      expect(doc.querySelector('.rm-dashboard-in-short, .rm-dashboard-figures, .rm-value-bars, .rm-profile-activity-list')).toBeNull();
    }
  });

  it('has the gate markup: the kind, the gate parts, the subscriber container and the locked list with Subscribe and Sign in', () => {
    const { outDir } = run();
    const member = page(outDir, 'members', MEMBER);
    const gate = member.querySelector('[data-rm-gate]');
    expect(gate?.getAttribute('data-rm-gate')).toBe('profile-member');
    for (const part of ['heading', 'status', 'notice', 'sign-in', 'dashboard', 'free']) {
      expect(gate?.querySelector(`[data-rm-gate-${part}]`), part).not.toBeNull();
    }
    expect(gate?.querySelector('[data-rm-gate-dashboard]')?.hasAttribute('hidden')).toBe(true);
    expect(gate?.querySelector('[data-rm-gate-dashboard] #profile-view')).not.toBeNull();
    const locked = gate?.querySelector('[data-rm-gate-locked]');
    expect(locked?.hasAttribute('hidden')).toBe(true);
    expect(text(locked?.querySelector('h2'))).toBe('Stats and voting record are for subscribers');
    expect([...(locked?.querySelectorAll('li') ?? [])].map((item) => text(item))).toEqual([
      'Key figures, ready to copy and cite',
      'How their attendance compares with the party and the chamber',
      'Their voting record, vote by vote',
      // US-0106 U12: the profile gives a rate in the last year, not every vote (open point 5).
      'How often they vote against the party line',
    ]);
    expect(locked?.querySelector('[data-testid="profile-subscribe-link"]')?.getAttribute('href')).toBe('/subscribe/');
    expect(locked?.querySelector('[data-testid="profile-sign-in-link"]')?.hasAttribute('data-rm-gate-locked-sign-in')).toBe(true);
    const minister = page(outDir, 'ministers', MINISTER);
    expect(minister.querySelector('[data-rm-gate]')?.getAttribute('data-rm-gate')).toBe('profile-minister');
    // US-0106 U11: no export holds bill titles per minister, so "Every bill" became "Every post" (open point 11).
    expect([...minister.querySelectorAll('[data-rm-gate-locked] li')].map((item) => text(item))).toEqual([
      'Key figures, ready to copy and cite',
      'How the ministry compares with the others',
      'Every post they have held',
    ]);
    expect(member.querySelector('#profile-basics')?.getAttribute('data-rm-person-id')).toBe(MEMBER);
    expect(member.querySelector('#profile-basics')?.getAttribute('data-rm-profile-kind')).toBe('member');
    const related = [...member.querySelectorAll('[data-testid="profile-related-link"]')].map((a) => a.getAttribute('href'));
    expect(related).toEqual(['/politician-dashboard.html', '/dashboards/parties.html', '/dashboards/attendance.html']);
  });

  it('gives labels data-i18n keys, and keeps names, party codes and dates as data', () => {
    const { outDir } = run();
    const member = page(outDir, 'members', MEMBER);
    for (const selector of ['.rm-profile-role', '.rm-profile-facts dt', '[data-rm-profile-free] h2', '.rm-profile-roles h2', '[data-rm-gate-locked] h2', '.rm-profile-related h2']) {
      for (const node of member.querySelectorAll(selector)) expect(node.getAttribute('data-i18n'), selector).toMatch(/^[a-zA-Z]+(\.[\w]+)+$/);
    }
    expect(member.querySelector('h1')?.hasAttribute('data-i18n')).toBe(false);
    expect(member.querySelector('.rm-profile-crumbs [aria-current="page"]')?.hasAttribute('data-i18n')).toBe(false);
    expect(member.querySelector('time')?.hasAttribute('data-i18n')).toBe(false);
    expect(member.querySelector('[data-i18n="dashboardViews.committees.names.fiu"]')).not.toBeNull();
    expect(member.querySelector('[data-i18n="profiles.roleNames.ledamot"]')).not.toBeNull();
    const minister = page(outDir, 'ministers', MINISTER);
    expect(minister.querySelector('[data-i18n="profiles.titles.socialtjanstminister"]')).not.toBeNull();
    expect(minister.querySelector('[data-i18n="profiles.ministries.socialdepartementet"]')).not.toBeNull();
  });

  it('has a canonical link, hreflang alternates and the language head script, and is not noindex', () => {
    const { outDir } = run();
    const source = html(outDir, 'members', MEMBER);
    expect(source).toContain(`<link rel="canonical" href="https://riksdagsmonitor.com/profiles/members/${MEMBER}.html">`);
    expect(source).toContain(`hreflang="sv" href="https://riksdagsmonitor.com/profiles/members/${MEMBER}.html?lang=sv"`);
    expect(source).toContain('data-rm-i18n-head');
    expect(source).not.toMatch(/name="robots" content="noindex/);
    expect(source).toContain('<script type="module" src="/src/browser/main.ts"></script>');
    expect(source).not.toMatch(/style="/);
  });

  it('reports how many pages it wrote, by kind', () => {
    const { lines } = run();
    expect(lines).toEqual(['Wrote 3 profile pages (2 members, 1 ministers)']);
  });

  it('fails on a record it cannot render, naming the person id', () => {
    expect(() => run(brokenFixtures('Member Eight', ''))).toThrow(/0100000000801.*name/);
    expect(() => run(brokenFixtures(',Member Nine,-,', ',Member Nine,XX,'))).toThrow(/0100000000802.*party "XX"/);
    expect(() => run(brokenFixtures('member,0100000000801', 'member,12345'))).toThrow(/12345/);
    expect(() => run(fixturePath('no-such-profiles'))).toThrow(/profile-index\.csv/);
  });
});
