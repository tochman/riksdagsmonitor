/**
 * @module tests/article-feed/samples
 * @description A good evidence file for the tests of the article feed
 * (US-0210). A test that wants a fault changes one thing.
 */

import type { ArticleEvidence } from '../../scripts/article-feed/evidence.js';

export const DATE = '2026-12-15';
export const ID = `${DATE}-motions`;

const STATEMENT = 'The government asks for SEK 4.5 billion to rail upkeep.';

/** The evidence of {@link ID}, with one corrected statement. */
export function makeEvidence(change: Partial<ArticleEvidence> = {}): ArticleEvidence {
  return {
    schemaVersion: 1,
    articleId: ID,
    covers: { start: '2026-12-08', end: '2026-12-14' },
    documents: [
      { id: 'HE1054', title: 'En ny strategi', published: '2026-12-14', url: 'https://data.riksdagen.se/dokument/HE1054.html' },
      { id: 'HE1055', title: 'Minoriteter', published: '2026-12-08' },
    ],
    specialists: [{
      role: 'documents',
      summary: 'Two questions.',
      confidence: 'high',
      findings: [{
        statement: STATEMENT,
        confidence: 'medium',
        evidence: [{ source: 'HE1054', excerpt: 'Medel för underhåll', url: 'https://data.riksdagen.se/dokument/HE1054.html' }, { source: 'imf', excerpt: '' }],
      }],
      openQuestions: ['Who pays?'],
    }],
    corrections: [{ role: 'documents', statement: STATEMENT, reason: 'The sum was wrong.' }],
    ...change,
  };
}
