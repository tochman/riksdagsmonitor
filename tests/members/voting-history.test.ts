/**
 * @file tests/members/voting-history.test.ts
 * @description The voting history page (unit U8, AC8.6.1, AC8.6.2): an
 * accessible member search (a combobox with a list, worked by keyboard),
 * the chosen member's votes in a table, newest first, and "Took their seat
 * on …" for a member who joined during the term.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initVotingHistory, matchMembers } from '../../src/browser/members/voting-history.js';
import { renderMembersBody } from '../../scripts/generate-content-pages/members.js';

const INDEX = {
  version: 1,
  generatedAt: '2027-03-01T04:30:00.000Z',
  term: '2026–2030',
  members: [
    { id: '0999000000001', name: 'Anna Andersson', party: 'S' },
    { id: '0999000000002', name: 'Mitt Iperioden', party: 'M' },
    { id: '0999000000003', name: 'Åsa Öberg', party: 'C' },
  ],
};

const HISTORY = {
  version: 1,
  personId: '0999000000002',
  name: 'Mitt Iperioden',
  party: 'M',
  term: '2026–2030',
  termStart: '2026-09-29',
  tookSeatOn: '2027-01-15',
  firstVoteDate: '2027-01-20',
  generatedAt: '2027-03-01T04:30:00.000Z',
  votes: [
    { voteId: 'v1', date: '2027-01-20', session: '2026/27', matter: 'FiU1', point: '1', subject: 'Statens budget', vote: 'yes' },
    { voteId: 'v2', date: '2027-02-10', session: '2026/27', matter: 'UbU3', point: '2', subject: 'Skolfrågor', vote: 'no' },
    { voteId: 'v3', date: '2027-02-01', session: '2026/27', matter: 'SoU4', point: '1', subject: 'Vård', vote: 'absent' },
  ],
};

function stubFetch(replies: Record<string, { status: number; body: unknown }>) {
  return vi.fn<BillingFetch>(async (url) => {
    const reply = replies[url];
    if (!reply) throw new TypeError(`no stub for ${url}`);
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
}

const REPLIES = {
  '/api/members-file?path=voting-history%2Findex.json': { status: 200, body: INDEX },
  '/api/members-file?path=voting-history%2F0999000000002.json': { status: 200, body: HISTORY },
};

function input(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>('[data-rm-members-search]')!;
}

function options(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-rm-members-options] [role="option"]')];
}

function type(value: string): void {
  input().value = value;
  input().dispatchEvent(new Event('input', { bubbles: true }));
}

function key(name: string): void {
  input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderMembersBody('votingHistory');
});

describe('matchMembers', () => {
  it('matches any part of the name, ignoring case and Swedish letters\' case', () => {
    expect(matchMembers(INDEX.members, 'and').map((member) => member.id)).toEqual(['0999000000001']);
    expect(matchMembers(INDEX.members, 'åSA').map((member) => member.id)).toEqual(['0999000000003']);
    expect(matchMembers(INDEX.members, '  ')).toEqual([]);
  });
});

describe('voting history page', () => {
  it('is a labelled combobox that controls a list', async () => {
    await initVotingHistory({ fetchFn: stubFetch(REPLIES), language: 'en' });
    const box = input();
    expect(box.getAttribute('role')).toBe('combobox');
    expect(box.getAttribute('aria-autocomplete')).toBe('list');
    expect(box.getAttribute('aria-expanded')).toBe('false');
    const list = document.getElementById(box.getAttribute('aria-controls') ?? '');
    expect(list?.getAttribute('role')).toBe('listbox');
    expect(document.querySelector(`label[for="${box.id}"]`)).not.toBeNull();
  });

  it('works by keyboard: arrows move, Enter chooses, Escape closes', async () => {
    const fetchFn = stubFetch(REPLIES);
    await initVotingHistory({ fetchFn, language: 'en' });
    type('i');
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(options().map((option) => option.textContent)).toEqual(['Mitt Iperioden (M)']);
    key('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0].id);
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    key('Escape');
    expect(input().getAttribute('aria-expanded')).toBe('false');
    type('mitt');
    key('ArrowDown');
    key('Enter');
    await vi.waitFor(() => expect(document.querySelectorAll('[data-rm-members-votes] tbody tr')).toHaveLength(3));
    expect(input().value).toBe('Mitt Iperioden');
    expect(input().getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the votes newest first, and the seat date for a mid-term member (AC8.6.1, AC8.6.2)', async () => {
    await initVotingHistory({ fetchFn: stubFetch(REPLIES), language: 'en' });
    type('mitt');
    options()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelectorAll('[data-rm-members-votes] tbody tr')).toHaveLength(3));
    const dates = [...document.querySelectorAll('[data-rm-members-votes] tbody tr')].map((row) => row.querySelector('td')?.textContent);
    expect(dates).toEqual(['2027-02-10', '2027-02-01', '2027-01-20']);
    expect(document.querySelector('[data-rm-members-votes] tbody tr')?.textContent).toContain(en.members.history.votes.no);
    expect(document.querySelector('[data-rm-members-seat]')?.textContent).toBe('Took their seat on January 15, 2027.');
  });

  it('labels each vote cell with its column header, for the stacked phone rows (U7)', async () => {
    await initVotingHistory({ fetchFn: stubFetch(REPLIES), language: 'en' });
    type('mitt');
    options()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelectorAll('[data-rm-members-votes] tbody tr')).toHaveLength(3));
    const columns = en.members.history.columns;
    for (const row of document.querySelectorAll('[data-rm-members-votes] tbody tr')) {
      expect([...row.querySelectorAll('td')].map((td) => td.getAttribute('data-label'))).toEqual([columns.date, columns.matter, columns.subject, columns.vote]);
    }
  });

  it('says so when a member\'s history is missing', async () => {
    await initVotingHistory({
      fetchFn: stubFetch({ ...REPLIES, '/api/members-file?path=voting-history%2F0999000000002.json': { status: 404, body: { error: 'not_found' } } }),
      language: 'en',
    });
    type('mitt');
    key('ArrowDown');
    key('Enter');
    await vi.waitFor(() => expect(document.querySelector('[data-rm-members-history-status]')?.textContent).toBe(en.members.history.missing));
  });
});
