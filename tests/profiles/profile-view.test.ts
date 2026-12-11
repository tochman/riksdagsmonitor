/**
 * @module Tests/Profiles/ProfileView
 * @description ProfileView, the subscriber part of a profile page (US-0106
 * U2, US1.5, AC1.5.3, FR6.4, FR6.7, NFR7; US-0106 U12, US11.2, AC11.2.2,
 * AC11.2.3): it renders "In short", the key figures with Copy, the data date
 * and the citation with Copy citation, the comparison bars and Latest
 * activity. A member's figures are built in the browser, through text keys,
 * from the Politician file and the Attendance party file (U12); a minister's
 * from the Ministers files (U11). A member who is not in the Politician file
 * gets none of those sections. A member's Votes tab reads the members' file
 * through the API with the session cookies, lists the votes newest first, and
 * has loading, failed (Try again), empty and refused states, inside the tab
 * only. Everything is built with DOM methods.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { mountProfileView } from '../../src/browser/profiles/profile-view.js';
import type { ProfileIndexRow } from '../../src/browser/dashboard-views/summaries/profiles.js';
import {
  ATTENDANCE_CSV,
  CULTURE_MINISTER_ID,
  INDEPENDENT_MEMBER_ID,
  MEMBER,
  MEMBER_DATES,
  MEMBER_ID,
  MINISTER,
  MINISTERS_BILLS_CSV,
  MINISTERS_DATES,
  MINISTERS_PEOPLE_CSV,
  MISSING_MEMBER_ID,
  NO_COUNT_MINISTER_ID,
  POLITICIAN_MEMBERS_CSV,
  REBEL_MEMBER_ID,
  VOTES,
  csv,
  fetchStub,
  json,
  loadProfile,
  memberAt,
  settle,
  type Answers,
} from './fixtures.js';

const VOTES_URL = `/api/members-file?path=voting-history%2F${MEMBER_ID}.json`;

function q<T extends HTMLElement = HTMLElement>(selector: string): T | null {
  return document.querySelector<T>(selector);
}

const text = (node: Element | null): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function mount(answers: Answers, profile = MEMBER) {
  loadProfile(profile);
  const fetchFn = fetchStub(answers);
  const container = q('#profile-view')!;
  container.closest<HTMLElement>('[data-rm-gate-dashboard]')!.hidden = false;
  const done = mountProfileView({ container, kind: profile.kind, personId: profile.personId, name: profile.name, path: profile.path, fetchFn, returnTo: `/${profile.path}` });
  await done;
  await settle();
  return { fetchFn, container };
}

/** The files a member profile reads its figures from (US-0106 U12), and the members' voting record. */
const withFile: Answers = {
  '/cia-data/summaries/politician-members.csv': () => csv(POLITICIAN_MEMBERS_CSV),
  '/cia-data/summaries/attendance.csv': () => csv(ATTENDANCE_CSV),
  '/cia-data/summaries/data-dates.json': () => json(MEMBER_DATES),
  '/api/members-file': () => json(VOTES),
};

/** The member figures' four values: label and shown value. */
const figureRows = (container: HTMLElement): string[][] => [...container.querySelectorAll('[data-rm-part="figures"] .rm-dashboard-figure')]
  .map((f) => [text(f.querySelector('dt')), text(f.querySelector('.rm-dashboard-figure-value'))]);

/** The Ministers files a minister profile reads (US-0106 U11). */
const ministerFiles: Answers = {
  '/cia-data/summaries/ministers-people.csv': () => csv(MINISTERS_PEOPLE_CSV),
  '/cia-data/summaries/ministers-bills.csv': () => csv(MINISTERS_BILLS_CSV),
  '/cia-data/summaries/data-dates.json': () => json(MINISTERS_DATES),
};

const ministerAt = (personId: string): ProfileIndexRow => ({ ...MINISTER, personId, path: `profiles/ministers/${personId}.html` });

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async () => undefined) } });
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('ProfileView (US1.5, AC1.5.3)', () => {
  it('renders In short, the key figures with Copy, the data date, the citation with Copy citation, the bars and Latest activity', async () => {
    const { container } = await mount(withFile);
    expect(text(container.querySelector('[data-rm-part="summary"] h2'))).toBe('In short');
    expect(container.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(4);
    expect(text(container.querySelector('[data-testid="profile-figure-present"] dd'))).toBe('94%');
    expect(text(container.querySelector('.rm-dashboard-figures-date'))).toBe('Data as of August 29, 2026. Source: CIA open data, built from the Riksdag’s records.');
    expect(text(container.querySelector('.rm-dashboard-citation-text'))).toBe(`How to cite this: Riksdagsmonitor, profile of Member Eight, data as of August 29, 2026, riksdagsmonitor.com/profiles/members/${MEMBER_ID}.html`);
    expect(container.querySelector('[data-testid="dashboard-citation-copy"]')).not.toBeNull();
    const bars = q('[data-rm-profile-bars]')!;
    expect(bars.hidden).toBe(false);
    expect(bars.querySelectorAll('.rm-value-bar-item')).toHaveLength(3);
    expect(text(bars.querySelector('.rm-profile-chart-date'))).toBe('Data as of December 31, 2025.');
    const activity = q('[data-rm-profile-activity]')!;
    expect(activity.hidden).toBe(false);
    expect(text(activity.querySelector('h2'))).toBe('Latest activity');
    expect(q('[data-rm-profile-free]')!.hidden, 'the key figures replace the free figure').toBe(true);
  });

  it('renders none of those sections for a member who is not in the Politician file, and shows nothing empty', async () => {
    const { container } = await mount(withFile, memberAt('0100000000999'));
    expect(container.querySelector('[data-rm-part="summary"], [data-rm-part="figures"], .rm-dashboard-citation')).toBeNull();
    expect(text(container)).toBe('');
    const bars = q('[data-rm-profile-bars]')!;
    expect(bars.hidden).toBe(true);
    expect(bars.childElementCount).toBe(0);
    expect(q('[data-rm-profile-free]')!.hidden, 'the free figure stays').toBe(false);
    expect(q('[data-rm-profile-activity]')!.hidden, 'a member still has the Votes tab').toBe(false);
  });

  it('requests the voting record from the members\' file through the API, with credentials and the id\'s leading zeros (FR6.4, FR6.7)', async () => {
    const { fetchFn } = await mount(withFile);
    const call = fetchFn.mock.calls.find(([url]) => url.startsWith('/api/members-file'));
    expect(call?.[0]).toBe(VOTES_URL);
    expect(call?.[1]?.credentials).toBe('include');
    expect(fetchFn.mock.calls.some(([url]) => /voting-history/.test(url) && !url.startsWith('/api/'))).toBe(false);
  });

  it('lists the votes newest first, each with its title, date and how the member voted', async () => {
    await mount(withFile);
    const items = [...document.querySelectorAll('[data-testid="profile-vote"]')];
    expect(items.map((item) => text(item.querySelector('.rm-profile-activity-title')))).toEqual([
      'Newest vote (SkU5:1)', 'Middle vote (JuU3:4)', 'Older vote <script>x</script> (FiU18:2)',
    ]);
    expect(text(items[0]!.querySelector('.rm-profile-activity-meta'))).toBe('June 10, 2026 · voted yes');
    expect(text(items[1]!.querySelector('.rm-profile-activity-meta'))).toBe('May 1, 2026 · absent');
    expect(items[0]!.querySelector('time')?.getAttribute('datetime')).toBe('2026-06-10');
  });

  it('shows the sign-in notice in the tab on a 401, and the renew notice on a 403; the rest of the profile is unchanged', async () => {
    await mount({ ...withFile, '/api/members-file': () => json({ error: 'not_signed_in' }, 401) });
    const panel = q('[data-rm-profile-votes]')!;
    expect(text(panel)).toContain('Sign in to open the members\' area.');
    expect(panel.querySelector<HTMLAnchorElement>('a')?.getAttribute('href')).toContain('/sign-in/?returnTo=');
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(4);
    expect(q('[data-rm-profile-bars]')!.hidden).toBe(false);

    await mount({ ...withFile, '/api/members-file': () => json({ error: 'subscription_ended' }, 403) });
    const renewed = q('[data-rm-profile-votes]')!;
    expect(text(renewed)).toContain('Your subscription has ended.');
    expect(renewed.querySelector('a')?.getAttribute('href')).toBe('/subscribe/');
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(4);
  });

  it('has a loading state, a failed state whose Try again retries, and an empty state with a reason', async () => {
    let release: (response: Response) => void = () => undefined;
    loadProfile(MEMBER);
    const pending = vi.fn((): Promise<Response> => new Promise((resolve) => { release = resolve; }));
    const container = q('#profile-view')!;
    void mountProfileView({ container, kind: 'member', personId: MEMBER_ID, name: MEMBER.name, path: MEMBER.path, fetchFn: fetchStub({ '/api/members-file': pending }) });
    await settle();
    expect(text(q('[data-rm-profile-votes] [role="status"]'))).toBe('Loading the voting record…');
    release(json({}, 500));
    await settle();
    const failed = q('[data-rm-profile-votes] [role="alert"]');
    expect(text(failed)).toContain('The voting record could not be loaded.');
    let calls = 0;
    pending.mockImplementation(async () => { calls += 1; return json({ tookSeatOn: '', votes: [] }); });
    q<HTMLButtonElement>('[data-testid="profile-votes-retry"]')!.click();
    await settle();
    expect(calls).toBe(1);
    expect(q('[data-rm-profile-votes] [role="alert"]')).toBeNull();
    expect(text(q('[data-rm-profile-votes] .rm-profile-activity-empty'))).toBe('No votes are recorded for this member this term.');

    await mount({ '/api/members-file': () => json({ error: 'not_found' }, 404) });
    expect(text(q('[data-rm-profile-votes] .rm-profile-activity-empty'))).toMatch(/no voting record for this member yet/);
  });

  it('gives the tab buttons aria-pressed and a data-testid, in a labelled group', async () => {
    await mount(withFile);
    const group = q('[data-rm-profile-activity] [role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Show');
    const tabs = [...group.querySelectorAll('button')];
    expect(tabs).toHaveLength(1);
    expect(tabs[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(tabs[0]!.getAttribute('data-testid')).toBe('profile-tab-votes');
    expect(text(tabs[0]!)).toBe('Votes');
  });

  it('gives a minister profile no Votes tab and never reads the members\' file', async () => {
    const { fetchFn } = await mount(ministerFiles, MINISTER);
    expect(fetchFn.mock.calls.map(([url]) => url).sort()).toEqual([
      '/cia-data/summaries/data-dates.json', '/cia-data/summaries/ministers-bills.csv', '/cia-data/summaries/ministers-people.csv',
    ]);
    expect(q('[data-testid="profile-tab-votes"]')).toBeNull();
    expect(q('[data-rm-profile-activity]')!.hidden).toBe(true);
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(4);
  });

  it('writes data as text, never as markup', async () => {
    const marked = POLITICIAN_MEMBERS_CSV.replace('Member Eight', 'Member <img src=x onerror=alert(1)>');
    await mount({ ...withFile, '/cia-data/summaries/politician-members.csv': () => csv(marked) });
    expect(document.querySelector('img, script, b')).toBeNull();
    expect(text(q('[data-rm-part="summary"] p'))).toContain('<img src=x onerror=alert(1)>');
    expect(text(q('[data-rm-profile-bars] .rm-value-bar-label'))).toBe('Member <img src=x onerror=alert(1)>');
  });

  it('copies a key figure with its date and the profile address', async () => {
    await mount(withFile);
    q<HTMLButtonElement>('[data-testid="dashboard-figure-copy"]')!.click();
    await settle();
    const writeText = (navigator as unknown as { clipboard: { writeText: ReturnType<typeof vi.fn> } }).clipboard.writeText;
    expect(writeText).toHaveBeenCalledWith(`94% Votes present for in the last year, data as of August 29, 2026. Source: CIA open data, riksdagsmonitor.com/profiles/members/${MEMBER_ID}.html`);
  });
});

describe('ProfileView for a minister (US-0106 U11, US10.2, AC10.2.2, AC10.2.3)', () => {
  it('builds In short, the four key figures and the comparison bars from the minister\'s row and the newest year\'s bills, through text keys', async () => {
    const { container } = await mount(ministerFiles, MINISTER);
    expect(text(container.querySelector('[data-rm-part="summary"] p'))).toBe(
      'Minister Three has been Minister for Social Services for the Moderates since September 9, 2025 and has put 17 bills to the Riksdag as a minister. '
      + 'The Ministry of Health and Social Affairs sent 27 bills in 2025, the third most.',
    );
    const figures = [...container.querySelectorAll('[data-rm-part="figures"] .rm-dashboard-figure')];
    expect(figures.map((f) => [text(f.querySelector('dt')), text(f.querySelector('.rm-dashboard-figure-value'))])).toEqual([
      ['Government bills put to the Riksdag as a minister', '17'],
      ['Documents in the last year', '8'],
      ['Days in the current post', '355'],
      ['Bills from the Ministry of Health and Social Affairs in 2025', '27'],
    ]);
    expect(text(container.querySelector('.rm-dashboard-figures-date'))).toBe('Data as of August 30, 2026. Source: CIA open data, built from the Riksdag’s records.');
    expect(text(container.querySelector('.rm-dashboard-citation-text'))).toContain('profile of Minister Three, data as of August 30, 2026');
    const bars = q('[data-rm-profile-bars]')!;
    expect(bars.hidden).toBe(false);
    expect(text(bars.querySelector('h2'))).toBe('The ministry sent the third most bills in 2025');
    expect(text(bars.querySelector('.rm-profile-chart-date'))).toBe('Data as of December 31, 2025.');
    expect(q('[data-rm-profile-free]')!.hidden, 'the key figures replace the free figure').toBe(true);
  });

  it('marks the minister\'s own ministry among the five busiest, and adds it when it is not among them', async () => {
    await mount(ministerFiles, MINISTER);
    const labels = (): string[] => [...document.querySelectorAll('[data-rm-profile-bars] .rm-value-bar-item')]
      .map((item) => text(item.querySelector('.rm-value-bar-label')));
    expect(labels()).toEqual([
      'Finance', 'Justice', 'Health and Social Affairs (this ministry)', 'Rural Affairs and Infrastructure', 'Climate and Enterprise',
    ]);
    await mount(ministerFiles, ministerAt(CULTURE_MINISTER_ID));
    expect(labels()).toEqual([
      'Finance', 'Justice', 'Health and Social Affairs', 'Rural Affairs and Infrastructure', 'Climate and Enterprise', 'Culture (this ministry)',
    ]);
    expect(text(q('[data-rm-profile-bars] h2'))).toBe('The ministry sent the ninth most bills in 2025');
  });

  it('shows "n/a" with its reason for a value the data does not have, never 0 (AC10.2.3)', async () => {
    const { container } = await mount(ministerFiles, ministerAt(NO_COUNT_MINISTER_ID));
    const documents = container.querySelector('[data-testid="profile-figure-documents"]')!;
    expect(text(documents.querySelector('.rm-dashboard-figure-value'))).toBe('n/a');
    expect(text(documents.querySelector('.rm-dashboard-figure-change'))).toBe('The data has no documents count for this minister.');
    expect(text(q('[data-rm-profile-bars] h2'))).toBe('The ministry sent the most bills in 2025');
  });

  it('gives the failed state when a file does not load, and keeps the free figure', async () => {
    const { container } = await mount({ ...ministerFiles, '/cia-data/summaries/ministers-bills.csv': () => csv('', 500) }, MINISTER);
    expect(text(container.querySelector('[role="alert"]'))).toBe('The minister’s figures could not be loaded. The free figure above still holds.');
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
    expect(q('[data-rm-profile-bars]')!.hidden).toBe(true);
    expect(q('[data-rm-profile-free]')!.hidden).toBe(false);
  });

  it('writes every sentence and label from text keys, so one file serves all 14 languages', async () => {
    loadProfile(MINISTER);
    const container = q('#profile-view')!;
    const echo = (key: string, values?: Readonly<Record<string, string | number>>): string =>
      (values ? `${key} ${Object.entries(values).map(([k, v]) => `${k}=${v}`).join(' ')}` : key);
    await mountProfileView({
      container, kind: 'minister', personId: MINISTER.personId, name: MINISTER.name, path: MINISTER.path,
      fetchFn: fetchStub(ministerFiles), context: { text: echo, lang: 'sv' },
    });
    await settle();
    const summary = text(container.querySelector('[data-rm-part="summary"] p'));
    expect(summary).toContain('profiles.minister.summary name=Minister Three title=Socialtjänstminister party=M');
    expect(summary).toContain('count=17');
    expect(summary).toContain('profiles.minister.ministry ministry=profiles.ministries.socialdepartementet bills=27 year=2025 rank=profiles.minister.ordinals.3');
    expect(text(container.querySelector('[data-testid="profile-figure-bills"] dt'))).toBe('profiles.minister.figure.bills');
  });

  it('gives a member profile its own files, never the Ministers files', async () => {
    const { fetchFn } = await mount(withFile);
    const urls = fetchFn.mock.calls.map(([url]) => url);
    expect(urls).toContain('/cia-data/summaries/politician-members.csv');
    expect(urls.some((url) => url.includes('ministers-'))).toBe(false);
  });
});

describe('ProfileView for a member (US-0106 U12, US11.2, AC11.2.2, AC11.2.3)', () => {
  it('builds In short, the four key figures and the attendance bars from the member\'s row and the 2025 party votes, through text keys', async () => {
    const { container } = await mount(withFile);
    expect(text(container.querySelector('[data-rm-part="summary"] p'))).toBe(
      'Member Eight sits for the Social Democrats and has spent 3 years in the Riksdag. '
      + 'They were present for 94% of votes in the last year, more than the party and the chamber. '
      + 'They did not vote against the party line in the last year. '
      + 'They wrote 56 documents last year; the typical member wrote 22.',
    );
    expect(figureRows(container)).toEqual([
      ['Votes present for in the last year', '94%'],
      ['Votes against the party line in the last year', '0%'],
      ['Votes in the chamber in the last year', '971'],
      ['Documents written last year; the typical member wrote 22', '56'],
    ]);
    const bars = q('[data-rm-profile-bars]')!;
    expect(text(bars.querySelector('h2'))).toBe('Attendance: Member Eight, the party and the chamber');
    expect(text(bars.querySelector('.rm-profile-bars-note'))).toBe(
      'Share of votes present for: Member Eight in the last year, the Social Democrats and the whole chamber in 2025.',
    );
    expect([...bars.querySelectorAll('.rm-value-bar-item')].map((item) => [
      text(item.querySelector('.rm-value-bar-label')), text(item.querySelector('.rm-value-bar-value')),
    ])).toEqual([['Member Eight', '94%'], ['Social Democrats', '87%'], ['The chamber', '85%']]);
  });

  it('gives the votes against the party line as a rate in the last year, and says when the member turns up less often', async () => {
    const { container } = await mount(withFile, memberAt(REBEL_MEMBER_ID));
    const summary = text(container.querySelector('[data-rm-part="summary"] p'));
    expect(summary).toContain('They were present for 80% of votes in the last year, less than the party and the chamber.');
    expect(summary).toContain('They voted against the party line in 3.5% of their votes in the last year.');
    expect(figureRows(container)[1]).toEqual(['Votes against the party line in the last year', '3.5%']);
    expect(figureRows(container)[2]).toEqual(['Votes in the chamber in the last year', '900']);
  });

  it('shows "n/a" with its reason for a member who is not in the member risk summary, and compares a member with no party with the chamber only', async () => {
    const { container } = await mount(withFile, memberAt(MISSING_MEMBER_ID));
    const present = container.querySelector('[data-testid="profile-figure-present"]')!;
    expect(text(present.querySelector('.rm-dashboard-figure-value'))).toBe('n/a');
    expect(text(present.querySelector('.rm-dashboard-figure-change'))).toBe('Not available: this member is not in the summary that holds attendance for the last year.');
    expect(text(container.querySelector('[data-testid="profile-figure-votes"] .rm-dashboard-figure-value'))).toBe('n/a');
    expect(text(container.querySelector('[data-rm-part="summary"] p'))).toContain('The member risk summary has no votes for them in the last year.');

    const free = await mount(withFile, memberAt(INDEPENDENT_MEMBER_ID));
    const summary = text(free.container.querySelector('[data-rm-part="summary"] p'));
    expect(summary).toMatch(/^Member Free sits for no party and has spent 8 years in the Riksdag\. They were present for 76% of votes in the last year, less than the chamber\./);
    expect(summary).not.toContain('party line');
    expect(text(free.container.querySelector('[data-testid="profile-figure-rebel"] .rm-dashboard-figure-change'))).toBe('Not applicable: this member sits for no party.');
    expect(text(q('[data-rm-profile-bars] h2'))).toBe('Attendance: Member Free and the chamber');
    expect(document.querySelectorAll('[data-rm-profile-bars] .rm-value-bar-item')).toHaveLength(2);
  });

  it('never asks for the old per-member figure file, and reads the voting record only through the members\' file API', async () => {
    const { fetchFn } = await mount(withFile);
    const urls = fetchFn.mock.calls.map(([url]) => url);
    expect(urls.some((url) => url.includes('/cia-data/summaries/people/'))).toBe(false);
    expect(urls.sort()).toEqual([
      VOTES_URL, '/cia-data/summaries/attendance.csv', '/cia-data/summaries/data-dates.json', '/cia-data/summaries/politician-members.csv',
    ].sort());
  });

  it('gives the failed state when a file does not load, and keeps the free figure and the Votes tab', async () => {
    const { container } = await mount({ ...withFile, '/cia-data/summaries/attendance.csv': () => csv('', 500) });
    expect(text(container.querySelector('[role="alert"]'))).toBe('The member’s figures could not be loaded. The free figure above still holds.');
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
    expect(q('[data-rm-profile-bars]')!.hidden).toBe(true);
    expect(q('[data-rm-profile-free]')!.hidden).toBe(false);
    expect(q('[data-rm-profile-activity]')!.hidden).toBe(false);
  });

  it('writes every sentence and label from text keys, so one file serves all 14 languages', async () => {
    loadProfile(MEMBER);
    const container = q('#profile-view')!;
    const echo = (key: string, values?: Readonly<Record<string, string | number>>): string =>
      (values ? `${key} ${Object.entries(values).map(([k, v]) => `${k}=${v}`).join(' ')}` : key);
    await mountProfileView({
      container, kind: 'member', personId: MEMBER_ID, name: MEMBER.name, path: MEMBER.path,
      fetchFn: fetchStub(withFile), context: { text: echo, lang: 'sv' },
    });
    await settle();
    const summary = text(container.querySelector('[data-rm-part="summary"] p'));
    expect(summary).toContain('profiles.member.summary.lead name=Member Eight party=profiles.member.forParty party=S');
    expect(summary).toContain('profiles.member.summary.present present=94');
    expect(text(container.querySelector('[data-testid="profile-figure-documents"] dt'))).toBe('profiles.member.figure.documents median=22');
  });
});
