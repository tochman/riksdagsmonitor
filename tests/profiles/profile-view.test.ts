/**
 * @module Tests/Profiles/ProfileView
 * @description ProfileView, the subscriber part of a profile page (US-0106
 * U2, US1.5, AC1.5.3, FR6.4, FR6.7, NFR7): from a person figure file it
 * renders "In short", the key figures with Copy, the data date and the
 * citation with Copy citation, the comparison bars and Latest activity;
 * without one it renders none of them. A member's Votes tab reads the
 * members' file through the API with the session cookies, lists the votes
 * newest first, and has loading, failed (Try again), empty and refused
 * states, inside the tab only. Everything is built with DOM methods.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { mountProfileView, personFilePath } from '../../src/browser/profiles/profile-view.js';
import { MEMBER, MEMBER_ID, MINISTER, MINISTER_ID, PERSON_FILE, VOTES, fetchStub, json, loadProfile, settle, type Answers } from './fixtures.js';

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

const withFile: Answers = {
  [personFilePath('member', MEMBER_ID)]: () => json(PERSON_FILE),
  '/api/members-file': () => json(VOTES),
};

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
  it('renders In short, the key figures with Copy, the data date, the citation with Copy citation, the bars and Latest activity from the person figure file', async () => {
    const { container, fetchFn } = await mount(withFile);
    expect(fetchFn.mock.calls.map(([url]) => url)).toContain(`/cia-data/summaries/people/members/${MEMBER_ID}.json`);
    expect(text(container.querySelector('[data-rm-part="summary"] h2'))).toBe('In short');
    expect(text(container.querySelector('[data-rm-part="summary"] p'))).toContain('present for 94 % of votes');
    expect(container.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(2);
    expect(text(container.querySelector('[data-testid="profile-figure-present"] dd'))).toBe('94%');
    expect(text(container.querySelector('.rm-dashboard-figures-date'))).toBe('Data as of August 29, 2026. Source: CIA open data, built from the Riksdag’s records.');
    expect(text(container.querySelector('.rm-dashboard-citation-text'))).toBe(`How to cite this: Riksdagsmonitor, profile of Member Eight, data as of August 29, 2026, riksdagsmonitor.com/profiles/members/${MEMBER_ID}.html`);
    expect(container.querySelector('[data-testid="dashboard-citation-copy"]')).not.toBeNull();
    const bars = q('[data-rm-profile-bars]')!;
    expect(bars.hidden).toBe(false);
    expect(text(bars.querySelector('h2'))).toBe(PERSON_FILE.comparison.title);
    expect(bars.querySelectorAll('.rm-value-bar-item')).toHaveLength(3);
    expect(text(bars.querySelector('.rm-value-bar-value'))).toBe('94%');
    expect(text(bars.querySelector('.rm-profile-chart-date'))).toBe('Data as of December 31, 2025.');
    const activity = q('[data-rm-profile-activity]')!;
    expect(activity.hidden).toBe(false);
    expect(text(activity.querySelector('h2'))).toBe('Latest activity');
    expect(q('[data-rm-profile-free]')!.hidden, 'the key figures replace the free figure').toBe(true);
  });

  it('renders none of those sections without a figure file (404), and shows nothing empty', async () => {
    const { container } = await mount({ '/api/members-file': () => json(VOTES) });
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
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(2);
    expect(q('[data-rm-profile-bars]')!.hidden).toBe(false);

    await mount({ ...withFile, '/api/members-file': () => json({ error: 'subscription_ended' }, 403) });
    const renewed = q('[data-rm-profile-votes]')!;
    expect(text(renewed)).toContain('Your subscription has ended.');
    expect(renewed.querySelector('a')?.getAttribute('href')).toBe('/subscribe/');
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(2);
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
    const { fetchFn } = await mount({ [personFilePath('minister', MINISTER_ID)]: () => json(PERSON_FILE) }, MINISTER);
    expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([`/cia-data/summaries/people/ministers/${MINISTER_ID}.json`]);
    expect(q('[data-testid="profile-tab-votes"]')).toBeNull();
    expect(q('[data-rm-profile-activity]')!.hidden).toBe(true);
    expect(document.querySelectorAll('[data-testid="dashboard-figure-copy"]')).toHaveLength(2);
  });

  it('writes data as text, never as markup', async () => {
    await mount(withFile);
    expect(document.querySelector('img, script, b')).toBeNull();
    expect(text(q('[data-rm-part="summary"] p'))).toContain('<img src=x onerror=alert(1)>');
    expect(text(q('[data-testid="profile-figure-documents"] dt'))).toBe('Documents written last year <b>bold</b>');
  });

  it('copies a key figure with its date and the profile address', async () => {
    await mount(withFile);
    q<HTMLButtonElement>('[data-testid="dashboard-figure-copy"]')!.click();
    await settle();
    const writeText = (navigator as unknown as { clipboard: { writeText: ReturnType<typeof vi.fn> } }).clipboard.writeText;
    expect(writeText).toHaveBeenCalledWith(`94% Votes present for in the last year, data as of August 29, 2026. Source: CIA open data, riksdagsmonitor.com/profiles/members/${MEMBER_ID}.html`);
  });
});
