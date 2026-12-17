/**
 * @module tests/newsroom/collect/clients.test
 * @description The real `CollectClients` over the existing MCP, IMF, SCB and
 * Riksbank sources (US-0207, U2: BR2.1, BR3.3, BR3.4, NFR3.3). The existing
 * clients are replaced by small fakes, so nothing reaches the network. The
 * MCP arguments are the ones the live server takes today (recorded in
 * `tests/fixtures/newsroom/`), and a reply without its expected list is a
 * thrown failure, never an empty day.
 */

import { describe, expect, it } from 'vitest';

import {
  MCP_URL,
  McpReplyError,
  RIKSBANK_API_URL,
  RIKSBANK_URL,
  createCollectClients,
  type RealClientDeps,
} from '../../../scripts/newsroom/collect/clients.js';
import type { FetchFn } from '../../../scripts/newsroom/collect/guarded-fetch.js';
import { sessionsOf } from '../../../scripts/newsroom/collect/votes.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';

type Reply = Record<string, unknown>;

function fakeMcp(answer: (tool: string, params: Reply) => Reply): { mcp: RealClientDeps['mcp']; calls: [string, Reply][] } {
  const calls: [string, Reply][] = [];
  return {
    calls,
    mcp: {
      request: async (tool: string, params: Reply = {}) => {
        calls.push([tool, params]);
        return Promise.resolve(answer(tool, params));
      },
    },
  };
}

function deps(overrides: Partial<RealClientDeps>): Partial<RealClientDeps> {
  return { clock: new TestClock(), ...overrides };
}

function rows(count: number, from = 0): Reply[] {
  return Array.from({ length: count }, (_, index) => ({ dok_id: `HE${from + index}`, datum: '2026-10-05' }));
}

describe('searchDocuments', () => {
  it('sends the doktyp as a list with from, tom and pages of 100, until it has the hits or the limit', async () => {
    const { mcp, calls } = fakeMcp((_tool, params) => ({ traffar: 230, dokument: rows(params.sida === 3 ? 30 : 100, 100 * (Number(params.sida) - 1)) }));
    const result = await createCollectClients(deps({ mcp })).searchDocuments({ doktyp: 'mot', from_date: '2026-10-05', to_date: '2026-10-05', limit: 500 });
    expect(result.resultCount).toBe(230);
    expect(result.rows).toHaveLength(230);
    expect(calls.map(([tool, params]) => [tool, params.sida])).toEqual([['search_dokument', 1], ['search_dokument', 2], ['search_dokument', 3]]);
    expect(calls[0][1]).toEqual({ doktyp: ['mot'], from: '2026-10-05', tom: '2026-10-05', antal: 100, sida: 1, sortering: 'datum' });
  });

  it('stops at the limit of 500 rows', async () => {
    const { mcp, calls } = fakeMcp((_tool, params) => ({ traffar: 1_800, dokument: rows(100, 100 * Number(params.sida)) }));
    const result = await createCollectClients(deps({ mcp })).searchDocuments({ doktyp: 'mot', from_date: '2026-10-01', to_date: '2026-10-05', limit: 500 });
    expect(result.rows).toHaveLength(500);
    expect(result.resultCount).toBe(1_800);
    expect(calls).toHaveLength(5);
  });

  it('returns an empty type when the server answers with no hits', async () => {
    const { mcp } = fakeMcp(() => ({ traffar: 0, sida: 1, sidor: 0, dokument: [] }));
    expect(await createCollectClients(deps({ mcp })).searchDocuments({ doktyp: 'ip', from_date: '2026-10-05', to_date: '2026-10-05', limit: 500 }))
      .toEqual({ rows: [], resultCount: 0 });
  });

  it('throws when the reply holds no document list, such as a tool validation error', async () => {
    const { mcp } = fakeMcp(() => ({ text: 'MCP error -32602: Input validation error' }));
    await expect(createCollectClients(deps({ mcp })).searchDocuments({ doktyp: 'mot', from_date: '2026-10-05', to_date: '2026-10-05', limit: 500 }))
      .rejects.toBeInstanceOf(McpReplyError);
  });

  it('passes a free-text query for the formation search', async () => {
    const { mcp, calls } = fakeMcp(() => ({ traffar: 0, dokument: [] }));
    await createCollectClients(deps({ mcp })).searchDocuments({ doktyp: 'prot', from_date: '2026-09-13', to_date: '2026-10-05', limit: 5, sok: 'regeringsförklaring' });
    expect(calls[0][1]).toMatchObject({ sok: 'regeringsförklaring', doktyp: ['prot'], antal: 5 });
  });
});

describe('fetchDetails', () => {
  it('asks get_dokument for the text, cut to 4,000 characters', async () => {
    const { mcp, calls } = fakeMcp(() => ({ dok_id: 'HE1', text: { text: 'x' } }));
    expect((await createCollectClients(deps({ mcp })).fetchDetails('HE1')).dok_id).toBe('HE1');
    expect(calls[0]).toEqual(['get_dokument', { dok_id: 'HE1', inkludera_text: true, max_tecken: 4_000 }]);
  });

  it('throws when the reply is not a document', async () => {
    const { mcp } = fakeMcp(() => ({ text: 'MCP error: not found' }));
    await expect(createCollectClients(deps({ mcp })).fetchDetails('HE1')).rejects.toBeInstanceOf(McpReplyError);
  });
});

describe('searchVotes and fetchCalendar', () => {
  const row = (id: string, beteckning: string, datum: string): Record<string, unknown> => ({ votering_id: id, rm: '2026/27', beteckning, datum, rost: 'Ja' });
  const voting = (beteckning: string, punkt: string, ja: number, nej: number): Record<string, unknown> => ({
    titel: `Om ${beteckning}`, behandlat_dok_id: `HE01${beteckning}`, rm: '2026/27', beteckning, punkt, datum: '2026-12-16',
    totalt: { ja, nej, avstar: 1, franvarande: 38 },
    per_parti: [{ parti: 'M', ja, nej: 0, avstar: 0, franvarande: 7 }, { parti: 'V', ja: 0, nej, avstar: 1, franvarande: 3 }],
  });
  const REPORT = { utskottsforslag: [
    { punkt: '1', rubrik: 'Bostadspolitiskt mål', beslutstyp: 'röstning', votering_id: 'a' },
    { punkt: '2', rubrik: 'Statens budget inom utgiftsområde 18', beslutstyp: 'acklamation' },
  ] };
  const DAY = { from_date: '2026-12-16', to_date: '2026-12-16' };

  it('lists every vote of the window with its subject, its counts and what was decided without a vote', async () => {
    const { mcp, calls } = fakeMcp((tool, params) => {
      if (tool === 'search_voteringar') {
        return { roster: params.parti === 'S'
          ? [row('A', 'CU1', '2026-12-16'), row('B', 'SfU4', '2026-12-16'), row('OLD', 'FiU1', '2026-12-09')]
          : [row('A', 'CU1', '2026-12-16'), row('C', 'CU1', '2026-12-16'), row('PM', '1216-1', '2026-12-16')] };
      }
      if (tool === 'get_votering') return { A: voting('CU1', '1', 282, 27), B: voting('SfU4', '1', 176, 134), C: voting('CU1', '3', 300, 0) }[String(params.votering_id)] ?? {};
      return params.dok_id === 'HE01CU1' ? REPORT : { utskottsforslag: [] };
    });
    const facts = await createCollectClients(deps({ mcp })).searchVotes(DAY);
    expect(facts.map((fact) => [fact.beteckning, fact.hadReservations, fact.points.map((point) => [point.punkt, point.subject, point.yes, point.no])])).toEqual([
      ['CU1', true, [['1', 'Bostadspolitiskt mål', 282, 27], ['3', '', 300, 0]]],
      ['SfU4', true, [['1', '', 176, 134]]],
    ]);
    expect(facts[0]).toMatchObject({ rm: '2026/27', title: 'Om CU1', withoutVote: ['Statens budget inom utgiftsområde 18'] });
    expect(facts[0].points[0]).toMatchObject({ date: '2026-12-16', abstained: 1, absent: 38, parties: [{ party: 'M', yes: 282, no: 0, abstained: 0 }, { party: 'V', yes: 0, no: 27, abstained: 1 }] });
    expect(calls[0]).toEqual(['search_voteringar', { rm: '2026/27', valkrets: 'Gotlands län', parti: 'S', antal: 1_000 }]);
    expect(calls.some(([tool]) => tool === 'get_kalender')).toBe(false);
  });

  it('keeps a vote when the report cannot be read, without saying what it was on', async () => {
    const { mcp } = fakeMcp((tool) => {
      if (tool === 'search_voteringar') return { roster: [row('A', 'CU1', '2026-12-16')] };
      if (tool === 'get_votering') return voting('CU1', '1', 282, 27);
      throw new Error('503');
    });
    const clock = new TestClock();
    clock.sleep = (): Promise<void> => Promise.resolve();
    const facts = await createCollectClients(deps({ mcp, clock })).searchVotes(DAY);
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({ withoutVote: [], points: [{ subject: '', yes: 282 }] });
  });

  it('tries a dropped call again, and fails when it keeps failing', async () => {
    const flaky = (failures: number): RealClientDeps['mcp'] => {
      let left = failures;
      return fakeMcp((tool) => {
        if (tool === 'search_voteringar') return { roster: [row('A', 'CU1', '2026-12-16')] };
        if (tool !== 'get_votering') return REPORT;
        left -= 1;
        if (left >= 0) throw new Error('other side closed');
        return voting('CU1', '1', 282, 27);
      }).mcp;
    };
    const clock = new TestClock();
    clock.sleep = (): Promise<void> => Promise.resolve();
    expect(await createCollectClients(deps({ mcp: flaky(2), clock })).searchVotes(DAY)).toHaveLength(1);
    await expect(createCollectClients(deps({ mcp: flaky(3), clock })).searchVotes(DAY)).rejects.toThrow('other side closed');
  });

  it('fails rather than leaving votes out: a full page, or a vote without its counts', async () => {
    const full = fakeMcp(() => ({ roster: Array.from({ length: 1_000 }, (_, index) => row(`V${index}`, 'CU1', '2026-12-09')) }));
    await expect(createCollectClients(deps({ mcp: full.mcp })).searchVotes(DAY)).rejects.toThrow('votes-truncated');
    const noCounts = fakeMcp((tool) => (tool === 'search_voteringar' ? { roster: [row('A', 'CU1', '2026-12-16')] } : { text: 'MCP error' }));
    await expect(createCollectClients(deps({ mcp: noCounts.mcp })).searchVotes(DAY)).rejects.toBeInstanceOf(McpReplyError);
  });

  it('asks both sessions in September, when one ends and the next begins', () => {
    expect(sessionsOf('2026-12-16', '2026-12-16')).toEqual(['2026/27']);
    expect(sessionsOf('2027-06-15', '2027-06-16')).toEqual(['2026/27']);
    expect(sessionsOf('2026-09-09', '2026-09-09')).toEqual(['2025/26', '2026/27']);
    expect(sessionsOf('2026-08-31', '2026-09-01')).toEqual(['2025/26', '2026/27']);
    expect(sessionsOf('2099-12-01', '2099-12-01')).toEqual(['2099/00']);
  });

  it('reads the calendar for the coming days', async () => {
    const { mcp, calls } = fakeMcp(() => ({ handelser: [{ titel: 'Debatt' }] }));
    expect(await createCollectClients(deps({ mcp })).fetchCalendar('2026-10-06', '2026-10-20')).toEqual([{ titel: 'Debatt' }]);
    expect(calls[0]).toEqual(['get_kalender', { from: '2026-10-06', tom: '2026-10-20', antal: 100 }]);
  });

  it('throws when the calendar reply has no event list', async () => {
    const { mcp } = fakeMcp(() => ({ text: 'MCP error' }));
    await expect(createCollectClients(deps({ mcp })).fetchCalendar('2026-10-06', '2026-10-20')).rejects.toBeInstanceOf(McpReplyError);
  });
});

describe('figures', () => {
  it('reads the latest IMF figures for Sweden and fails only when none came back', async () => {
    const asked: string[] = [];
    const imf: RealClientDeps['imf'] = {
      getLatestWeoIndicator: (iso3: string, code: string) => {
        asked.push(`${iso3}:${code}`);
        return code === 'LUR' ? Promise.reject(new Error('503')) : Promise.resolve({ date: '2026', value: 1.5, projection: true });
      },
    };
    const figures = await createCollectClients(deps({ imf })).fetchImf();
    expect(asked.every((item) => item.startsWith('SWE:'))).toBe(true);
    expect(figures.map((figure) => figure.code)).not.toContain('LUR');
    expect(figures.length).toBe(asked.length - 1);
    const none: RealClientDeps['imf'] = { getLatestWeoIndicator: () => Promise.resolve(null) };
    await expect(createCollectClients(deps({ imf: none })).fetchImf()).rejects.toThrow('imf-no-data');
  });

  it('reads SCB with the key it was given', async () => {
    const keys: (string | null)[] = [];
    const fetchFn: FetchFn = (_input, init) => {
      keys.push(new Headers(init?.headers).get('Authorization'));
      return Promise.resolve(new Response('', { status: 503 }));
    };
    await expect(createCollectClients(deps({ fetchFn, scbToken: 'key-1' })).fetchScb()).rejects.toThrow('scb-status-503');
    expect(new Set(keys)).toEqual(new Set(['Bearer key-1']));
  });

  it('reads the European Parliament with its own key', async () => {
    const keys: (string | null)[] = [];
    const fetchFn: FetchFn = (_input, init) => {
      keys.push(new Headers(init?.headers).get('Authorization'));
      return Promise.resolve(new Response('', { status: 503 }));
    };
    await expect(createCollectClients(deps({ fetchFn, scbToken: 'key-1', europeToken: 'key-2' })).fetchEurope('2026-12-16')).rejects.toThrow('europe-status-503');
    expect(keys).toEqual(['Bearer key-2']);
  });

  /** Answers with `body`, and keeps the addresses asked for. */
  function riksbankAnswers(body: string, status = 200): { fetchFn: FetchFn; seen: string[] } {
    const seen: string[] = [];
    return {
      seen,
      fetchFn: (input) => {
        seen.push(String(input));
        return Promise.resolve(new Response(body, { status }));
      },
    };
  }

  it('gives the policy rate, when it last changed and a page a reader can open', async () => {
    const { fetchFn, seen } = riksbankAnswers('[{"date":"2026-09-29","value":1.75},{"date":"2026-09-30","value":2},{"date":"2026-10-01","value":2}]');
    const clock = new TestClock(Date.parse('2026-10-02T06:00:00Z'));
    expect(await createCollectClients({ fetchFn, clock }).fetchRiksbank()).toEqual([{
      kind: 'policy-rate',
      url: RIKSBANK_URL,
      title: 'Riksbank policy rate',
      text: 'The policy rate was 2 per cent on 2026-10-01. It changed from 1.75 per cent on 2026-09-30.',
    }]);
    expect(seen).toEqual([`${RIKSBANK_API_URL}/2025-10-02/2026-10-02`]);
  });

  it('says that the rate has not changed when it is the same all year', async () => {
    const { fetchFn } = riksbankAnswers('[{"date":"2026-09-30","value":2},{"date":"2026-10-01","value":2}]');
    expect((await createCollectClients(deps({ fetchFn })).fetchRiksbank())[0].text).toBe('The policy rate was 2 per cent on 2026-10-01. It has not changed since 2026-09-30 or earlier.');
  });

  it.each([
    ['an error page', '<html>404</html>', 404, 'riksbank-status-404'],
    ['no observation', '[]', 200, 'riksbank-no-data'],
    ['another shape', '{"date":"2026-10-01","value":2}', 200, 'riksbank-no-data'],
    ['values of the wrong kind', '[{"date":"2026-10-01","value":"2"},{"date":"today","value":2}]', 200, 'riksbank-no-data'],
  ])('fails on %s, so that the source is never marked as read', async (_name, body, status, message) => {
    const { fetchFn } = riksbankAnswers(body, status);
    await expect(createCollectClients(deps({ fetchFn })).fetchRiksbank()).rejects.toThrow(message);
  });
});

describe('fetchText', () => {
  it('asks for one page from the offset, and says where the next one starts', async () => {
    const asked: unknown[] = [];
    const reply = (text: unknown) => ({ mcp: { request: (_tool: string, params?: Record<string, unknown>) => (asked.push(params), Promise.resolve({ dok_id: 'HE098', text })) } });
    expect(await createCollectClients(deps(reply({ text: 'a\nb', next_offset: 100_000 }))).fetchText('HE098', 50_000)).toEqual({ text: 'a\nb', nextOffset: 100_000 });
    expect(asked).toEqual([{ dok_id: 'HE098', inkludera_text: true, max_tecken: 50_000, offset: 50_000 }]);
    expect(await createCollectClients(deps(reply({ text: 'end' }))).fetchText('HE098', 0)).toEqual({ text: 'end' });
    await expect(createCollectClients(deps(reply(undefined))).fetchText('HE098', 0)).rejects.toThrow('get_dokument');
  });
});

describe('fetchValse and wake', () => {
  it('returns the file bytes, and throws on an error status', async () => {
    const fetchFn: FetchFn = (input) => Promise.resolve(String(input).endsWith('ok.json') ? new Response('{"a":1}') : new Response('no', { status: 404 }));
    const clients = createCollectClients(deps({ fetchFn }));
    expect(new TextDecoder().decode(await clients.fetchValse('https://resultat.val.se/ok.json'))).toBe('{"a":1}');
    await expect(clients.fetchValse('https://resultat.val.se/missing.json')).rejects.toThrow('valse-status-404');
  });

  it('wakes the fixed MCP address through the given fetch', async () => {
    const seen: string[] = [];
    const fetchFn: FetchFn = (input) => {
      seen.push(String(input));
      return Promise.resolve(new Response('{"result":{"tools":[]}}'));
    };
    const clock = new TestClock();
    expect(await clock.run(createCollectClients({ fetchFn, clock }).wake())).toEqual({ ok: true, tries: 1 });
    expect(seen).toEqual([MCP_URL]);
  });
});
