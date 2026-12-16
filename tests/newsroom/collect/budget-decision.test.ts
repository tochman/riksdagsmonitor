/**
 * @module tests/newsroom/collect/budget-decision.test
 * @description The chamber's decision on the state budget (US-0208). The
 * record is a shortened copy of the one of 9 December 2026.
 */

import { describe, expect, it } from 'vitest';

import { collectBudgetDecision } from '../../../scripts/newsroom/collect/budget-decision.js';
import type { SourceRow } from '../../../scripts/newsroom/collect/projection.js';
import { FakeClients } from './fake-clients.js';

const DECISION = `§ 8 Statens budget 2027 – Rambeslutet

${'Ett långt anförande. '.repeat(400)}

§ 10 Beslut om ärenden som slutdebatterats vid dagens sammanträde

FiU1 Statens budget 2027 – Rambeslutet

Punkt 2 (Rambeslutet – utgiftstak, utgiftsramar och inkomsterna i statens budget)

Votering:

176 för utskottet

136 för res. 2

Kammaren biföll utskottets förslag.

Partivis fördelning av rösterna:

För utskottet: 63 M, 54 SD, 22 C, 20 KD, 17 L

För res. 2: 89 S, 27 V, 20 MP

FiU11 Höständringsbudget för 2026

Kammaren biföll ett annat förslag.

§ 11 Bordläggning

Innehållsförteckning

§ 10 Beslut om ärenden som slutdebatterats vid dagens sammanträde

FiU1 Statens budget 2027 – Rambeslutet

FiU11 Höständringsbudget för 2026`;

const TABLED = '§ 3 Bordläggning\n\nFiU1 Statens budget 2027 – Rambeslutet\n\n§ 4 Debatt';
const row = (dokId: string): SourceRow => ({ dok_id: dokId, titel: `Protokoll ${dokId}`, datum: '2026-12-09', summary: 'ett brottstycke' });

function clientsWith(texts: Record<string, string | Error>): FakeClients {
  return new FakeClients({
    search: () => ({ rows: Object.keys(texts).map(row), resultCount: Object.keys(texts).length }),
    text: (dokId, offset) => {
      const text = texts[dokId];
      return text instanceof Error ? text : { text: text.slice(offset, offset + 3_000), ...(text.length > offset + 3_000 ? { nextOffset: offset + 3_000 } : {}) };
    },
  });
}

describe('collectBudgetDecision', () => {
  it('keeps the decision with the votes by party, also when it stands late in the record', async () => {
    const clients = clientsWith({ HE0929: TABLED, HE0930: DECISION });
    const { document, error } = await collectBudgetDecision(clients, '2026-12-15');
    expect(error).toBeUndefined();
    expect(document?.dokId).toBe('HE0930');
    expect(document?.summary).toContain('FiU1 Statens budget 2027 – Rambeslutet');
    expect(document?.fullTextExcerpt).toContain('176 för utskottet 136 för res. 2 Kammaren biföll utskottets förslag.');
    expect(document?.fullTextExcerpt).toContain('54 SD');
    expect(document?.fullTextExcerpt).not.toMatch(/anförande|ett annat förslag/);
    expect(clients.searches[0]).toMatchObject({ doktyp: 'prot', from_date: '2026-09-13', to_date: '2026-12-15' });
  });

  it('says so when the records hold no decision', async () => {
    expect(await collectBudgetDecision(clientsWith({ HE0929: TABLED }), '2026-12-15')).toEqual({ error: 'no-budget-decision' });
    expect(await collectBudgetDecision(clientsWith({}), '2026-12-15')).toEqual({ error: 'no-budget-decision' });
  });

  it('says so when a record or the search fails, and still finds the decision in another record', async () => {
    expect(await collectBudgetDecision(clientsWith({ HE0929: new TypeError('down') }), '2026-12-15')).toEqual({ error: 'down' });
    expect(await collectBudgetDecision(new FakeClients({ search: () => new TypeError('down') }), '2026-12-15')).toEqual({ error: 'down' });
    const found = await collectBudgetDecision(clientsWith({ HE0929: new TypeError('down'), HE0930: DECISION }), '2026-12-15');
    expect(found.document?.dokId).toBe('HE0930');
    expect(found.error).toBeUndefined();
  });

  it('stops reading a record that never ends', async () => {
    const clients = new FakeClients({ search: () => ({ rows: [row('HE0930')], resultCount: 1 }), text: (_id, offset) => ({ text: 'x', nextOffset: offset + 1 }) });
    expect(await collectBudgetDecision(clients, '2026-12-15')).toEqual({ error: 'record-too-long' });
    expect(clients.calls.filter((call) => call.startsWith('text:')).length).toBeLessThanOrEqual(12);
  });
});
