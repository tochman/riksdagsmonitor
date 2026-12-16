/**
 * @module tests/newsroom/collect/formation.test
 * @description The parts of the Riksdag's records about the forming of a
 * government (US-0208). The records are shortened copies of real ones from
 * the autumn of 2026.
 */

import { describe, expect, it } from 'vitest';

import { collectFormation } from '../../../scripts/newsroom/collect/formation.js';
import type { SourceRow } from '../../../scripts/newsroom/collect/projection.js';
import { FakeClients } from './fake-clients.js';

const VOTE = `§ 1 Prövning av talmannens förslag till statsminister

Anf. 1 TALMANNEN:

Jag lämnade torsdagen den 26 november förslaget att Ulf Kristersson, Moderaterna, ska utses till statsminister.

Anf. 2 LENA HALLENGREN (S):

${'Ett långt anförande. '.repeat(200)}

Beslut

Votering:

127 för godkännande

158 för avslag

Riksdagen hade således utsett Ulf Kristersson (M) till statsminister.

§ 2 Anmälan om subsidiaritetsprövning

Något annat.

Innehållsförteckning

§ 1 Prövning av talmannens förslag till statsminister

Beslut

§ 2 Anmälan om subsidiaritetsprövning`;

const PROPOSAL = `§ 1 Bordläggning av talmannens förslag till statsminister

Talmannen föreslår att riksdagen utser Ulf Kristersson, Moderaterna, till ny statsminister.

§ 2 Justering av protokoll`;

const DECLARATION = `§ 1 Regeringsförklaring

Anf. 1 Tillträdande statsminister ULF KRISTERSSON (M):

De fyra partier som i dag bildar en samarbetsregering. ${'Mer politik. '.repeat(300)}

§ 2 Anmälan om utsedda statsråd

Justitieminister blir Gunnar Strömmer.

§ 3 Justering av protokoll`;

const AGAIN = '§ 1 Förnyad bordläggning av talmannens förslag till statsminister\n\nFörslaget bordlades på nytt.\n\n§ 2 Val';
const DEBATE = '§ 1 Rikets styrelse\n\nI regeringsförklaringen stod det ingenting om förslag till statsminister.\n\n§ 2 Val';

const row = (dokId: string, datum: string): SourceRow => ({ dok_id: dokId, titel: `Protokoll ${dokId}`, datum, summary: 'ett brottstycke' });

function clientsWith(texts: Record<string, string | Error>): FakeClients {
  return new FakeClients({
    search: () => ({ rows: Object.keys(texts).map((id, index) => row(id, `2026-11-${String(index + 10)}`)), resultCount: Object.keys(texts).length }),
    text: (dokId, offset) => {
      const text = texts[dokId];
      return text instanceof Error ? text : { text: text.slice(offset, offset + 3_000), ...(text.length > offset + 3_000 ? { nextOffset: offset + 3_000 } : {}) };
    },
  });
}

describe('collectFormation', () => {
  it('keeps the opening and the decision of a vote, across pages, and leaves the speeches out', async () => {
    const { documents, error } = await collectFormation(clientsWith({ HE0925: VOTE }), '2026-12-15');
    expect(error).toBeUndefined();
    expect(documents).toHaveLength(1);
    const [doc] = documents;
    expect(doc.summary).toContain('Prövning av talmannens förslag till statsminister');
    expect(doc.fullTextExcerpt).toContain('förslaget att Ulf Kristersson, Moderaterna');
    expect(doc.fullTextExcerpt).toContain('127 för godkännande 158 för avslag');
    expect(doc.fullTextExcerpt).not.toContain('Något annat');
    expect(doc.fullTextExcerpt).not.toMatch(/HALLENGREN|anförande/);
    expect(doc.fullTextExcerpt?.length).toBeLessThan(2_500);
    expect(doc.sourceUrl).toBe('https://data.riksdagen.se/dokument/HE0925.html');
  });

  it('keeps proposals and the government with its ministers, and ranks votes first', async () => {
    const { documents } = await collectFormation(clientsWith({ HE0923: PROPOSAL, HE0928: DECLARATION, HE0925: VOTE }), '2026-12-15');
    expect(documents.map((doc) => doc.dokId)).toEqual(['HE0925', 'HE0928', 'HE0923']);
    expect(documents[1].fullTextExcerpt).toContain('samarbetsregering');
    expect(documents[1].fullTextExcerpt).toContain('Justitieminister blir Gunnar Strömmer.');
    expect(documents[2].fullTextExcerpt).toContain('utser Ulf Kristersson');
  });

  it('leaves out a second tabling, and a debate that only mentions it', async () => {
    const { documents, error } = await collectFormation(clientsWith({ HE0924: AGAIN, HE0931: DEBATE, HE0923: PROPOSAL }), '2026-12-15');
    expect(documents.map((doc) => doc.dokId)).toEqual(['HE0923']);
    expect(error).toBeUndefined();
  });

  it('says so when no record is about the forming of a government', async () => {
    expect(await collectFormation(clientsWith({ HE0931: DEBATE }), '2026-12-15')).toEqual({ documents: [], error: 'no-formation-record' });
  });

  it('says so when a record cannot be read, or a search fails, and keeps the rest', async () => {
    const partly = await collectFormation(clientsWith({ HE0923: PROPOSAL, HE0925: new TypeError('down') }), '2026-12-15');
    expect(partly.documents.map((doc) => doc.dokId)).toEqual(['HE0923']);
    expect(partly.error).toBe('down');
    expect(await collectFormation(new FakeClients({ search: () => new TypeError('down') }), '2026-12-15')).toEqual({ documents: [], error: 'down' });
  });

  it('stops reading a record that never ends', async () => {
    const clients = new FakeClients({ search: () => ({ rows: [row('HE0925', '2026-11-30')], resultCount: 1 }), text: (_id, offset) => ({ text: offset === 0 ? VOTE.slice(0, 1_000) : 'x', nextOffset: offset + 1_000 }) });
    const { error } = await collectFormation(clients, '2026-12-15');
    expect(error).toBe('record-too-long');
    expect(clients.calls.filter((call) => call.startsWith('text:')).length).toBeLessThanOrEqual(6);
  });
});
