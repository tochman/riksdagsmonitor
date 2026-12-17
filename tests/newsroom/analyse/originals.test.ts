/**
 * @module tests/newsroom/analyse/originals
 * @description The Swedish words behind an article's quotations, as the
 * translator gets them (US-0508): only words that stand in a document the
 * article names, the quoted ones first, within a fixed length.
 */

import { describe, expect, it } from 'vitest';

import type { Evidence, Handoff } from '../../../scripts/newsroom/analyse/handoff.js';
import { originalQuotations } from '../../../scripts/newsroom/analyse/originals.js';
import { MAX_ORIGINALS_CHARS } from '../../../scripts/newsroom/translate/types.js';
import { makeBundleDocument } from '../bundle/builders.js';

const TEXT = 'Den senaste strategin löpte över åren 2022–2025. Från och med 2026 står Sverige utan en samlad strategi.';
const documents = [
  makeBundleDocument({ dokId: 'HE1054', title: 'Strategi för ANDTS-arbetet', summary: 'Kort.', fullTextExcerpt: TEXT }),
  makeBundleDocument({ dokId: 'HE1055', title: 'Handlingsplan', summary: 'En plan gällde 2022–2024.', fullTextExcerpt: undefined }),
];

function handoff(...evidence: Evidence[]): Handoff {
  return {
    schemaVersion: 1, articleId: 'a', roleId: 'documents', summary: 's', confidence: 'high', openQuestions: [], adjustments: [],
    findings: evidence.map((item) => ({ statement: 's', confidence: 'high', evidence: [item] })),
  };
}

const ARTICLE = 'HE1054 asks, and so does HE1055.';

describe('originalQuotations', () => {
  it('gives the titles and the excerpts of the documents the article names', () => {
    const handoffs = [
      handoff({ source: 'HE1054', excerpt: 'Från och med 2026  står Sverige utan' }, { source: 'votes', excerpt: 'No report was voted on.' }),
      handoff({ source: 'HE1055', excerpt: 'En plan gällde 2022–2024.' }),
    ];
    expect(originalQuotations(ARTICLE, documents, handoffs)).toEqual([
      'HE1054: Strategi för ANDTS-arbetet',
      'HE1055: Handlingsplan',
      'HE1054: Från och med 2026 står Sverige utan',
      'HE1055: En plan gällde 2022–2024.',
    ]);
    expect(originalQuotations('Only HE1055.', documents, handoffs)).toEqual(['HE1055: Handlingsplan', 'HE1055: En plan gällde 2022–2024.']);
  });

  it('leaves out words that do not stand in the document', () => {
    const invented = handoff({ source: 'HE1054', excerpt: 'Sverige saknar helt en plan' }, { source: 'HE1055', excerpt: 'Från och med 2026 står Sverige' });
    expect(originalQuotations(ARTICLE, documents, [invented])).toEqual(['HE1054: Strategi för ANDTS-arbetet', 'HE1055: Handlingsplan']);
  });

  it('gives an excerpt that was cut off without its mark, and one inside another only once', () => {
    const handoffs = [handoff({ source: 'HE1054', excerpt: 'Från och med 2026 står…' }), handoff({ source: 'HE1054', excerpt: 'Från och med 2026 står Sverige utan en samlad strategi.' })];
    expect(originalQuotations('HE1054', documents, handoffs)).toEqual(['HE1054: Strategi för ANDTS-arbetet', 'HE1054: Från och med 2026 står Sverige utan en samlad strategi.']);
  });

  it('takes the first finding of every specialist before the second of any, up to the limit', () => {
    const sentences = Array.from({ length: 60 }, (_value, index) => `Mening nummer ${index} ${'ord '.repeat(30)}slut${index}.`);
    const long = [makeBundleDocument({ dokId: 'HE1054', title: 'Titel', fullTextExcerpt: sentences.join(' ') })];
    const of = (from: number): Handoff => handoff(...sentences.slice(from, from + 30).map((excerpt) => ({ source: 'HE1054', excerpt })));
    const lines = originalQuotations('HE1054', long, [of(0), of(30)]);
    expect(lines.slice(1, 3)).toEqual([`HE1054: ${sentences[0]}`, `HE1054: ${sentences[30]}`]);
    expect(lines.join('\n').length).toBeLessThanOrEqual(MAX_ORIGINALS_CHARS);
    expect(lines.length).toBeGreaterThan(10);
  });

  describe('when the list is full', () => {
    const RULE = 'Om mer än hälften av riksdagens ledamöter röstade nej hade riksdagen förkastat förslaget.';
    const fillers = Array.from({ length: 60 }, (_value, index) => `Mening nummer ${index} ${'ord '.repeat(30)}slut${index}.`);
    const full = [
      makeBundleDocument({ dokId: 'HE1054', title: 'Titel', fullTextExcerpt: fillers.join(' ') }),
      makeBundleDocument({ dokId: 'HE0925', title: 'Protokoll', fullTextExcerpt: `Inledning. ${RULE}` }),
    ];
    const handoffs = [handoff(...fillers.map((excerpt) => ({ source: 'HE1054', excerpt })), { source: 'HE0925', excerpt: RULE })];
    const QUOTED = '"If more than half of the members had voted no, the Riksdag would have rejected it"';

    it.each([
      ['the paragraph of the quotation', `HE1054 says much.\n\nThe record states the rule: ${QUOTED} (HE0925).`],
      ['the same row of a table', `HE1054 says much.\n\n| Rule | ${QUOTED} | HE0925 |`],
      ['a heading above it', `HE1054 says much.\n\n### HE0925\n\nThe record states the rule: ${QUOTED}.`],
    ])('puts the excerpts of a quoted document first when it is named in %s', (_where, article) => {
      const lines = originalQuotations(article, full, handoffs);
      expect(lines[0]).toBe(`HE0925: ${RULE}`);
      expect(lines.filter((line) => line === `HE0925: ${RULE}`)).toHaveLength(1);
      expect(lines.join('\n').length).toBeLessThanOrEqual(MAX_ORIGINALS_CHARS);
    });

    it('keeps the usual order for a document that is named but not quoted', () => {
      const lines = originalQuotations('HE1054 says much, and HE0925 names a "caretaker government".', full, handoffs);
      expect(lines[0]).toBe('HE1054: Titel');
      expect(lines).not.toContain(`HE0925: ${RULE}`);
    });
  });
});
