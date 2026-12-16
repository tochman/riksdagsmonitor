/**
 * @module tests/supabase/europe-mcp/client.test
 * @description Reading the European Parliament's open data service.
 */

import { describe, expect, it, vi } from 'vitest';

import { count, createEuropeClient, ids, title } from '../../../supabase/functions/_shared/europe-mcp/client.ts';

function setup(...answers: Response[]) {
  const fetchFn = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  for (const answer of answers) fetchFn.mockResolvedValueOnce(answer);
  const wait = vi.fn().mockResolvedValue(undefined);
  return { client: createEuropeClient({ fetchFn, wait }), fetchFn, wait };
}
const json = (body: unknown): Response => new Response(JSON.stringify(body));

describe('createEuropeClient', () => {
  it('reads the records and the total', async () => {
    const { client, fetchFn } = setup(json({ data: [{ id: 'a' }, 'stray'], meta: { total: 7 } }));
    expect(await client.read('meetings', { year: '2026' })).toEqual({ entries: [{ id: 'a' }], total: 7 });
    expect(fetchFn.mock.calls[0][0]).toBe('https://data.europarl.europa.eu/api/v2/meetings?year=2026&format=application%2Fld%2Bjson');
  });

  it.each([204, 404])('takes %i as nothing there', async (status) => {
    expect(await setup(new Response(null, { status })).client.read('meetings')).toEqual({ entries: [], total: 0 });
  });

  it('tries once more after a failure in the service', async () => {
    const { client, fetchFn, wait } = setup(new Response('', { status: 502 }), json({ data: [] }));
    expect((await client.read('meetings')).entries).toEqual([]);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledOnce();
  });

  it('says what went wrong when it cannot read', async () => {
    await expect(setup(new Response('', { status: 500 }), new Response('', { status: 500 })).client.read('meetings')).rejects.toThrow('(500)');
    const busy = setup(new Response('', { status: 429 }));
    await expect(busy.client.read('meetings')).rejects.toThrow('too many requests');
    expect(busy.fetchFn).toHaveBeenCalledOnce();
    await expect(setup(json({ error: 'x' })).client.read('meetings')).rejects.toThrow('unknown kind');
  });
});

describe('the readers of fields', () => {
  it('give null for what is missing, never 0 or an empty text', () => {
    expect(count({}, 'number_of_votes_favor')).toBeNull();
    expect(count({ number_of_votes_favor: 0 }, 'number_of_votes_favor')).toBe(0);
    expect(title({ label: { sv: ' ', en: 'Trade' } }, 'label')).toEqual({ sv: null, en: 'Trade' });
    expect(ids({ one: 'a', many: ['a', 'b'] }, 'one')).toEqual(['a']);
    expect(ids({}, 'many')).toEqual([]);
  });
});
