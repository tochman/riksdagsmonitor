/**
 * @module tests/newsroom/collect/documents.test
 * @description The score facts read from the live MCP row and details shapes
 * (US-0207, U2: BR2.5, NFR3.4): signer parties from `undertecknare`, a bill
 * treated through `relaterade_dokument`, an interpellation answered in the
 * window through `aktiviteter`, one addressed to the prime minister, and the
 * vote looked up by `rm:beteckning`.
 */

import { describe, expect, it } from 'vitest';

import { billRefsOf, factsFor, rowsInRange, typeOfDoktyp, type ScoreContext } from '../../../scripts/newsroom/collect/documents.js';

const CTX: ScoreContext = {
  window: { start: '2026-12-09', end: '2026-12-09' },
  billRefs: new Set(['2026/27:45']),
  votes: new Map([['2026/27:UU1', { rm: '2026/27', beteckning: 'UU1', title: '', hadReservations: false, points: [], withoutVote: [] }]]),
};

const LONG_TEXT = { text: { text: `Förslag till riksdagsbeslut ${'x'.repeat(300)}`, total_chars: 330, offset: 0 } };

describe('factsFor', () => {
  it('reads a motion: committee motion, signer parties from details, an answered bill of the window', () => {
    const row = { subtyp: 'Kommittémotion', undertitel: 'av Anna A (S)', titel: 'med anledning av prop. 2026/27:45 Ny lag' };
    const details = { undertecknare: [{ namn: 'Anna A', parti: 's' }, { namn: 'Bo B', parti: 'MP' }, 'Cia C (V)'], ...LONG_TEXT };
    expect(factsFor('motions', row, details, CTX)).toEqual({
      documentType: 'motions',
      hasFullText: true,
      isCommitteeMotion: true,
      signerParties: ['S', 'MP', 'V'],
      answersBillInWindow: true,
    });
  });

  it('falls back to the undertitel for signers when the details hold none', () => {
    const facts = factsFor('motions', { subtyp: 'Enskild motion', undertitel: 'av Åsa L m.fl. (MP)', titel: 'Om skolan' }, undefined, CTX);
    expect(facts).toMatchObject({ isCommitteeMotion: false, signerParties: ['MP'], answersBillInWindow: false, hasFullText: false });
  });

  it('reads a committee report: the vote of the window and a treated bill from related documents', () => {
    const details = { relaterade_dokument: [{ typ: 'behandlar', dok_id: 'HD03045', doktyp: 'prop' }] };
    expect(factsFor('committeeReports', { rm: '2026/27', beteckning: 'UU1', titel: 'Utgiftsområde 7' }, details, CTX))
      .toMatchObject({ vote: { hadReservations: false }, treatsBill: true });
    expect(factsFor('committeeReports', { rm: '2026/27', beteckning: 'TU6', titel: 'Trafik' }, undefined, CTX))
      .toEqual({ documentType: 'committeeReports', hasFullText: false, treatsBill: false });
  });

  it('reads an interpellation: answered in the window, addressed to the prime minister', () => {
    const row = { titel: 'Regeringens politik', sammanfattning: 'av Gustaf L (S) till Statsminister Ulf K (M)' };
    const details = { aktiviteter: [{ namn: 'Inlämnad', datum: '2026-12-01' }, { namn: 'Besvarad', datum: '2026-12-09 13:00' }] };
    expect(factsFor('interpellations', row, details, CTX)).toMatchObject({ answeredInWindow: true, toPrimeMinister: true });
    const answeredLater = { aktiviteter: [{ namn: 'Svar', datum: '2026-12-16' }] };
    expect(factsFor('interpellations', { titel: 'Energi', sammanfattning: 'till Energiminister X (M)' }, answeredLater, CTX))
      .toMatchObject({ answeredInWindow: false, toPrimeMinister: false });
  });

  it('gives a proposition only its full-text fact', () => {
    expect(factsFor('propositions', { titel: 'Budget' }, LONG_TEXT, CTX)).toEqual({ documentType: 'propositions', hasFullText: true });
  });
});

describe('rows and types', () => {
  it('maps each doktyp to its type and nothing else', () => {
    expect(['prop', 'mot', 'bet', 'ip', 'prot'].map(typeOfDoktyp)).toEqual(['propositions', 'motions', 'committeeReports', 'interpellations', undefined]);
  });

  it('keeps rows in the range, tags their type and collects the window bills', () => {
    const rows = [
      { dok_id: 'HD03045', datum: '2026-12-09', rm: '2026/27', beteckning: '45' },
      { dok_id: 'HD03046', datum: '2026-12-01', rm: '2026/27', beteckning: '46' },
    ];
    const checked = rowsInRange(rows, 'propositions', '2026-12-09', '2026-12-09');
    expect(checked.outOfRange).toBe(true);
    expect(checked.rows.map((row) => [row.dokId, row.documentType])).toEqual([['HD03045', 'propositions']]);
    expect([...billRefsOf(checked.rows)]).toEqual(['2026/27:45']);
  });

  it('leaves out a report that is only planned, and says so', () => {
    const rows = [
      { dok_id: 'HE01SfU7', datum: '2026-11-30', status: 'planerat' },
      { dok_id: 'HE01SfU1', datum: '2026-11-30', status: 'Webbpublicering' },
      { dok_id: 'HE01SfU2', datum: '2026-11-30' },
    ];
    const checked = rowsInRange(rows, 'committeeReports', '2026-11-30', '2026-11-30');
    expect(checked.rows.map((row) => row.dokId)).toEqual(['HE01SfU1', 'HE01SfU2']);
    expect(checked.notes).toEqual(['planned:committeeReports']);
    expect(checked.outOfRange).toBe(false);
  });
});
