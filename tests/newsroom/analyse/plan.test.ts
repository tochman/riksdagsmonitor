/**
 * @module tests/newsroom/analyse/plan
 * @description Which articles a run writes, in which order, and the list of
 * documents the writer gets (US-0207, US-0208, U4: BR2.1, BR4.1, BR4.2).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { planArticles, writerDocuments, type PlannedArticle } from '../../../scripts/newsroom/analyse/plan.js';
import { BundleReadError } from '../../../scripts/newsroom/bundle/readers.js';
import { makeBundleDocument } from '../bundle/builders.js';
import { makeRunDir, removeRunDir, writeJson } from '../helpers.js';
import { makeDocuments } from './articles.js';
import { leftOut, writeTestBundle, type TestBundle } from './bundles.js';

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

function plan(bundle: TestBundle): PlannedArticle[] {
  writeTestBundle(runDir, bundle);
  return planArticles(runDir);
}

describe('an ordinary run (BR4.1)', () => {
  it('puts the type with most documents first, and equal ones in alphabetical order', () => {
    const articles = plan({
      types: {
        propositions: { included: makeDocuments(2) },
        motions: { included: makeDocuments(1), leftOut: leftOut(4) },
        committeeReports: { included: makeDocuments(1), leftOut: leftOut(1) },
      },
    });
    expect(articles.map(({ articleId, foundCount }) => [articleId, foundCount])).toEqual([
      ['2026-12-15-motions', 5],
      ['2026-12-15-committeeReports', 2],
      ['2026-12-15-propositions', 2],
    ]);
    expect(articles[0]).toMatchObject({ documentType: 'motions', runDate: '2026-12-15', electionMode: false, leftOutCount: 4, nothingToRead: false });
    expect(articles[0].roles).toHaveLength(5);
    expect(articles[0].digests.map(({ name }) => name)).toEqual(['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe']);
  });

  it('marks a type where nothing could be included', () => {
    expect(plan({ types: { motions: { leftOut: leftOut(2) } } })).toMatchObject([{ documentType: 'motions', nothingToRead: true }]);
  });

  it('plans nothing when nothing was found', () => {
    expect(plan({})).toEqual([]);
  });

  it('fails on a bundle that its readers refuse', () => {
    expect(() => planArticles(runDir)).toThrow(BundleReadError);
    writeTestBundle(runDir, { types: { motions: { included: makeDocuments(1) } } });
    writeJson(runDir, 'motions/documents.json', {});
    expect(() => planArticles(runDir)).toThrow(BundleReadError);
  });
});

describe('an election run (BR4.2)', () => {
  it('plans one article on the formation documents and the documents since the election', () => {
    const [formation] = makeDocuments(1, 3_900);
    const articles = plan({
      types: { motions: { included: makeDocuments(3) } },
      election: { formation: [formation], included: [...makeDocuments(2), formation] },
    });
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({ articleId: '2026-12-15-election-cycle', documentType: 'election-cycle', electionMode: true, nothingToRead: false });
    expect(articles[0].roles.map(({ roleId }) => roleId)).toContain('election');
    expect(articles[0].documents.map(({ dokId }) => dokId)).toEqual(['HD03900', 'HD03101', 'HD03102']);
    expect(articles[0].election?.summary?.parties).toHaveLength(1);
  });

  it('marks an election without any document', () => {
    expect(plan({ election: {} })).toMatchObject([{ documentType: 'election-cycle', nothingToRead: true }]);
  });
});

describe('the documents the writer gets (BR2.1)', () => {
  it('lists the most significant first', () => {
    const [low, high] = [makeBundleDocument({ dokId: 'A1', significance: 1, organ: undefined, authors: undefined }), makeBundleDocument({ dokId: 'A2', significance: 9 })];
    expect(writerDocuments([low, high])).toEqual([
      { dokId: 'A2', title: 'Statens budget 2027', organ: 'FiU', authors: ['Finansutskottet'], published: '2026-10-05', address: high.sourceUrl },
      { dokId: 'A1', title: 'Statens budget 2027', published: '2026-10-05', address: low.sourceUrl },
    ]);
  });

  it.each(['https://data.riksdagen.se/a b', 'https://data.riksdagen.se/a​b', 'https://data.riksdagen.se/a&#47;b', 'javascript:alert(1)'])(
    'lists a document without its address when the check would refuse it: %j',
    (sourceUrl) => {
      const [entry] = writerDocuments([makeBundleDocument({ dokId: 'A1', sourceUrl })]);
      expect(entry.dokId).toBe('A1');
      expect(entry).not.toHaveProperty('address');
    },
  );

  it('names the day a document was published as that, and gives its steps with their own dates', () => {
    const [entry] = writerDocuments([makeBundleDocument({ published: '2026-12-14', dates: ['Inlämnad 2026-12-11', 'Svarsdatum 2026-12-21 (planned)'] })]);
    expect(entry).toMatchObject({ published: '2026-12-14', dates: ['Inlämnad 2026-12-11', 'Svarsdatum 2026-12-21 (planned)'] });
    expect(entry).not.toHaveProperty('date');
  });

  it('lists at most 30', () => {
    const documents = Array.from({ length: 31 }, (_value, index) => makeBundleDocument({ dokId: `A${index}`, title: 'T', authors: [] }));
    expect(writerDocuments(documents)).toHaveLength(30);
  });

  it('leaves out from the end what goes over 9,000 characters', () => {
    const list = writerDocuments(makeDocuments(30).map((doc) => ({ ...doc, title: 'x'.repeat(290) })));
    expect(list.map((entry) => JSON.stringify(entry)).join('\n').length).toBeLessThanOrEqual(9_000);
    expect(list.length).toBeGreaterThan(15);
    expect(list.at(-1)?.dokId).toBe(`HD0${3_100 + list.length}`);
  });

  it('keeps the first document even when its own texts are very long', () => {
    const doc = makeBundleDocument({ title: 'x'.repeat(20_000), authors: Array.from({ length: 500 }, () => 'Someone Somebody') });
    expect(writerDocuments([doc])).toHaveLength(1);
  });
});
