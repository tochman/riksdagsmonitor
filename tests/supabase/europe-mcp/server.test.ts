/**
 * @module tests/supabase/europe-mcp/server.test
 * @description The five tools of the Europe server, called as a client calls
 * them. The records have the shape of the European Parliament's own, cut down.
 */

import fs from 'node:fs';

import { describe, expect, it, vi } from 'vitest';

import type { Entry, EuropeClient } from '../../../supabase/functions/_shared/europe-mcp/client.ts';
import { handleEuropeMcp } from '../../../supabase/functions/_shared/europe-mcp/server.ts';

const TOKEN = 'a-long-test-token';
const DAY = '2026-11-24';
const event = (id: string): string => `eli/dl/event/MTG-PL-${DAY}-${id}`;
const member = (id: number, givenName: string, familyName: string, country: string, group: string): Entry => ({ id: `person/${id}`, givenName, familyName, label: `${givenName} ${familyName.toUpperCase()}`, 'api:country-of-representation': country, 'api:political-group': group });
const LOVIN = member(1, 'Isabella', 'Lövin', 'SE', 'Verts/ALE');
const TOBE = member(2, 'Tomas', 'Tobé', 'SE', 'PPE');
const WEIMERS = member(3, 'Charlie', 'Weimers', 'SE', 'ECR');
const LANGE = member(4, 'Bernd', 'Lange', 'DE', 'S&D');

const ORGANIC = { id: event('VOT-ITM-1'), activity_label: { sv: 'Ekologisk produktion', en: 'Organic production' } };
const HAND_VOTE = { activity_id: 'DEC-1', activity_order: '2.0', decision_method: 'def/x/VOTE_HAND', decision_outcome: 'def/x/REJECTED', referenceText: { sv: 'Skäl 18', en: 'Recital 18' }, inverse_consists_of: [ORGANIC.id] };
const ROLL_CALL = {
  activity_id: 'DEC-2', activity_order: '10.0', decision_method: 'def/x/VOTE_ELECTRONIC_ROLLCALL', decision_outcome: 'def/x/ADOPTED', activity_label: { en: 'A10 – Provisional agreement' }, referenceText: { sv: 'Preliminär överenskommelse' },
  number_of_votes_favor: 552, number_of_votes_against: 9, number_of_votes_abstention: 0, had_voter_favor: ['person/1', 'person/4'], had_voter_against: 'person/2', had_voter_intended_abstention: ['person/2'], inverse_consists_of: [ORGANIC.id],
};

/** Answers from a table of paths, and remembers what was asked. */
function setup(answers: Record<string, readonly Entry[]>) {
  const read = vi.fn<EuropeClient['read']>((path, query) => {
    const members = path === 'meps/show-current' ? [LOVIN, TOBE, WEIMERS, LANGE].filter((entry) => !query?.['country-of-representation'] || entry['api:country-of-representation'] === query['country-of-representation']) : undefined;
    return Promise.resolve({ entries: answers[`${path}?${query?.language}`] ?? answers[path] ?? members ?? [], total: null });
  });
  const send = (method: string, params: unknown, key = TOKEN): Promise<Response> => handleEuropeMcp(new Request('https://example.supabase.co/functions/v1/mcp-europe', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }), { token: TOKEN, client: { read }, logger: { error: vi.fn(), info: vi.fn() } });
  const raw = async (name: string, args: unknown) => (await (await send('tools/call', { name, arguments: args })).json() as { result: { isError?: boolean; content: { text: string }[] } }).result;
  return { read, send, raw, call: async (name: string, args: unknown): Promise<unknown> => JSON.parse((await raw(name, args)).content[0].text) };
}

describe('the Europe server', () => {
  it('reads nothing for a caller without the key', async () => {
    const { send, read } = setup({});
    expect((await send('tools/call', { name: 'europe_members', arguments: {} }, 'wrong')).status).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });

  it('offers five tools that only read', async () => {
    const { result } = await (await setup({}).send('tools/list', {})).json() as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(result.tools.map(({ name }) => name)).toEqual(['europe_members', 'europe_votes', 'europe_adopted_texts', 'europe_sittings', 'europe_questions']);
    expect(result.tools.every(({ annotations }) => annotations.readOnlyHint)).toBe(true);
  });

  it('refuses what is not a date or a country code, and passes on why a lookup failed', async () => {
    const { raw, read } = setup({});
    expect((await raw('europe_votes', { date: '2026-11-24/../x' })).isError).toBe(true);
    expect((await raw('europe_members', { country: 'Sweden' })).isError).toBe(true);
    expect(read).not.toHaveBeenCalled();
    read.mockRejectedValue(new Error('The service has had too many requests.'));
    expect(await raw('europe_members', {})).toMatchObject({ isError: true, content: [{ text: 'The service has had too many requests.' }] });
  });
});

describe('europe_members', () => {
  it('gives the Swedish members by default, as they were on the day asked for', async () => {
    const { call, read } = setup({});
    expect(await call('europe_members', { date: '2026-02-12' })).toMatchObject({ country: 'SE', count: 3, members: [{ name: 'Charlie Weimers', group: 'ECR' }, { name: 'Isabella Lövin' }, { name: 'Tomas Tobé' }] });
    expect(read).toHaveBeenCalledWith('meps/show-current', { limit: '1000', 'country-of-representation': 'SE', 'mandate-date': '2026-02-12' });
  });
});

describe('europe_votes', () => {
  const answers = { [`meetings/MTG-PL-${DAY}/vote-results`]: [ORGANIC], [`meetings/MTG-PL-${DAY}/decisions`]: [HAND_VOTE, ROLL_CALL] };

  it('lists the subjects first', async () => {
    expect(await setup(answers).call('europe_votes', { date: DAY })).toMatchObject({ subjects: [{ id: `MTG-PL-${DAY}-VOT-ITM-1`, title: { sv: 'Ekologisk produktion' }, votes: 2, rollCalls: 1 }] });
  });

  it('gives the counts and how each Swedish member voted, the latest vote first', async () => {
    const { subjects: [{ shown }] } = await setup(answers).call('europe_votes', { date: DAY, about: 'EKOLOGISK' }) as { subjects: { shown: unknown[] }[] };
    expect(shown[0]).toMatchObject({
      about: { sv: 'Preliminär överenskommelse', en: 'A10 – Provisional agreement' }, result: 'ADOPTED', for: 552, against: 9, abstained: 0,
      membersFrom: { country: 'SE', votes: { for: [{ name: 'Isabella Lövin' }], against: [{ name: 'Tomas Tobé' }], abstained: [], didNotVote: [{ name: 'Charlie Weimers' }], saidAfterwardsTheyMeant: { abstained: [{ name: 'Tomas Tobé' }] } } },
    });
  });

  it('gives null, not 0, for a show of hands that nobody counted', async () => {
    const { subjects: [{ shown }] } = await setup(answers).call('europe_votes', { date: DAY, about: 'organic' }) as { subjects: { shown: unknown[] }[] };
    expect(shown[1]).toMatchObject({ method: 'VOTE_HAND', result: 'REJECTED', for: null, against: null, abstained: null, membersFrom: { votes: null } });
  });

  it('names a subject after its votes while the subject has no title', async () => {
    const early = { ...answers, [`meetings/MTG-PL-${DAY}/vote-results`]: [{ id: ORGANIC.id }] };
    expect(await setup(early).call('europe_votes', { date: DAY })).toMatchObject({ subjects: [{ title: { sv: null, en: 'A10 – Provisional agreement' } }] });
  });

  it('says so when neither the subject nor its votes have a title yet', async () => {
    const bare = { [`meetings/MTG-PL-${DAY}/decisions`]: [HAND_VOTE] };
    expect(await setup(bare).call('europe_votes', { date: DAY })).toMatchObject({ note: expect.stringContaining('without a title') as string, subjects: [{ title: { sv: null, en: null } }] });
    expect(await setup(answers).call('europe_votes', { date: DAY })).toMatchObject({ note: expect.not.stringContaining('without a title') as string });
  });

  it('says so when there were no votes, or none on the subject', async () => {
    expect(await setup({}).call('europe_votes', { date: DAY })).toMatchObject({ subjects: [], note: expect.stringContaining('no votes') as string });
    expect(await setup(answers).call('europe_votes', { date: DAY, about: 'fiske' })).toMatchObject({ subjects: [], note: expect.stringContaining('fiske') as string });
  });
});

describe('europe_adopted_texts', () => {
  const adopted = (number: string, date: string, titles: Record<string, string>): Entry => ({ identifier: `TA-10-2026-${number}`, document_date: date, title_dcterms: titles });

  it('gives the newest first in both languages, with a link and the total', async () => {
    const { call, read } = setup({
      'adopted-texts?sv': [adopted('0413', '2026-12-15', { sv: 'Betaltjänster' }), adopted('0436', '2026-12-16', { sv: 'Avtal med Indonesien' }), adopted('0437', '2026-12-16', {})],
      'adopted-texts?en': [adopted('0436', '2026-12-16', { en: 'Agreement with Indonesia' })],
    });
    expect(await call('europe_adopted_texts', { from: '2026-12-14', to: '2026-12-17', title: 'avtal', limit: 2 })).toEqual({
      from: '2026-12-14', to: '2026-12-17', total: 3,
      texts: [
        { id: 'TA-10-2026-0437', date: '2026-12-16', title: { sv: null, en: null }, url: 'https://www.europarl.europa.eu/doceo/document/TA-10-2026-0437_SV.html' },
        { id: 'TA-10-2026-0436', date: '2026-12-16', title: { sv: 'Avtal med Indonesien', en: 'Agreement with Indonesia' }, url: 'https://www.europarl.europa.eu/doceo/document/TA-10-2026-0436_SV.html' },
      ],
    });
    expect(read.mock.calls[0][1]).toMatchObject({ 'sitting-date': '2026-12-14', 'sitting-date-end': '2026-12-17', title: 'avtal', 'search-language': 'sv' });
  });
});

describe('europe_sittings', () => {
  const debate = { had_activity_type: 'def/x/PLENARY_DEBATE', activity_label: { sv: 'Ukraina (debatt)' }, activity_start_date: '2026-11-24T10:00:00+01:00' };
  const opening = { had_activity_type: 'def/x/PLENARY_ACTIVITY', activity_label: { sv: 'Öppnande' }, activity_start_date: '2026-11-24T09:00:00+01:00' };

  it('lists the dates of a year, this year when none is named', async () => {
    const { call, read } = setup({ meetings: [{ had_activity_type: 'def/x/PLENARY_SITTING', activity_date: '2026-11-25' }, { had_activity_type: 'def/x/PLENARY_SITTING', activity_date: DAY }, { had_activity_type: 'def/x/OTHER', activity_date: DAY }] });
    expect(await call('europe_sittings', { year: 2026 })).toEqual({ year: 2026, count: 2, dates: [DAY, '2026-11-25'] });
    await call('europe_sittings', {});
    expect(read.mock.lastCall?.[1]).toMatchObject({ year: String(new Date().getUTCFullYear()) });
  });

  it('gives what a sitting held, in the order it took place', async () => {
    expect(await setup({ [`meetings/MTG-PL-${DAY}/activities`]: [debate, opening] }).call('europe_sittings', { date: DAY })).toMatchObject({ status: 'held', items: [{ title: { sv: 'Öppnande' } }, { kind: 'PLENARY_DEBATE' }] });
  });

  it('marks an agenda as an agenda, and a day without a sitting as none', async () => {
    const agenda = [{ had_activity_type: 'def/x/MEETING_PART' }, { had_activity_type: 'def/x/PLENARY_VOTE', activity_order: '10.0', activity_label: { sv: 'B' } }, { had_activity_type: 'def/x/PLENARY_DEBATE', activity_order: '9.0', activity_label: { sv: 'A' } }];
    expect(await setup({ [`meetings/MTG-PL-${DAY}/foreseen-activities`]: agenda }).call('europe_sittings', { date: DAY })).toMatchObject({ status: 'agenda', items: [{ title: { sv: 'A' } }, { title: { sv: 'B' } }] });
    expect(await setup({}).call('europe_sittings', { date: DAY })).toMatchObject({ status: 'none', items: [] });
  });
});

describe('europe_questions', () => {
  const listed = ['E-10-2026-000002', 'P-10-2026-000004', 'E-10-2026-000003', 'O-10-2026-000009'].map((identifier) => ({ identifier }));
  const detail = (identifier: string, creator: string, more: Entry = {}): Entry => ({ identifier, document_date: '2026-12-11', creator: [creator], ...more });
  const answers = {
    'parliamentary-questions': listed,
    'parliamentary-questions/P-10-2026-000004,E-10-2026-000003': [detail('E-10-2026-000003', 'person/1', { title_dcterms: { sv: 'Skogen' } }), detail('P-10-2026-000004', 'person/99', { title_dcterms: { el: 'Ελλάδα' }, inverse_answers_to: [{}] })],
    'parliamentary-questions/P-10-2026-000004,E-10-2026-000003,E-10-2026-000002': [detail('E-10-2026-000003', 'person/1'), detail('P-10-2026-000004', 'person/99'), detail('E-10-2026-000002', 'person/4')],
  };

  it('gives the newest written ones with their authors, and says when an author is unknown', async () => {
    expect(await setup(answers).call('europe_questions', { year: 2026, limit: 2 })).toMatchObject({
      totalWritten: 3, searchedNewest: 2,
      questions: [
        { id: 'P-10-2026-000004', title: { sv: null, en: null, original: 'Ελλάδα' }, authors: [{ id: 'person/99', name: null }], answered: true },
        { id: 'E-10-2026-000003', title: { sv: 'Skogen' }, authors: [{ name: 'Isabella Lövin', country: 'SE' }], answered: false },
      ],
    });
  });

  it('finds one country\'s among the newest, and says how many it searched', async () => {
    expect(await setup(answers).call('europe_questions', { year: 2026, country: 'SE' })).toMatchObject({ country: 'SE', searchedNewest: 3, questions: [{ id: 'E-10-2026-000003' }] });
  });
});

describe('the settings of the function mcp-europe', () => {
  it('checks its own key, so Supabase asks for no sign-in', () => {
    const section = fs.readFileSync('supabase/config.toml', 'utf8').split('[functions.mcp-europe]')[1]?.split('\n[')[0] ?? '';
    expect(section).toContain('verify_jwt = false');
    expect(section).toContain('import_map = "./functions/deno.json"');
  });
});
