/**
 * @module scripts/newsroom/analyse/plan
 * @description Reads the bundle and plans the run's articles (US-0207,
 * US-0208, U4: BR4.1, BR4.2), with the list of documents the writer gets
 * (BR2.1). Everything is read before the first Claude call, so a bad bundle
 * costs nothing.
 */

import {
  readBundle,
  readContext,
  readDocumentSet,
  readElection,
  type ContextDigest,
  type ElectionRead,
} from '../bundle/readers.js';
import { ELECTION_SET_TYPE, type BundleDocument, type RunWindow } from '../bundle/types.js';
import { oneLine } from '../translate/types.js';
import type { ArticleType } from './outcome.js';
import { isPlainAddress } from './references.js';
import { rolesFor,type RoleDefinition } from './roles.js';

/** Most documents in the writer's list, and its most characters as one JSON line per document. */
export const MAX_WRITER_DOCUMENTS = 30;
export const MAX_WRITER_LIST_CHARS = 9_000;

/** Bounds that keep one odd document from emptying the list. */
const MAX_LISTED_TITLE_CHARS = 300;
const MAX_LISTED_AUTHORS = 8;

/** One document as the writer sees it. */
export interface WriterDocument {
  dokId: string;
  title: string;
  organ?: string;
  authors?: string[];
  /** The day it was published, which is seldom the day it was handed in. */
  published: string;
  dates?: string[];
  /** Missing when the source gave none that an article may hold. */
  address?: string;
}

/** One article to write. */
export interface PlannedArticle {
  articleId: string;
  documentType: ArticleType;
  runDate: string;
  /** The period the run looked at. */
  window: RunWindow;
  electionMode: boolean;
  /** Documents found for it, the ones left out included. */
  foundCount: number;
  /** True when no document was included, so there is nothing to analyse. */
  nothingToRead: boolean;
  roles: readonly RoleDefinition[];
  /** What every role reads; in an election run the formation documents first. */
  documents: readonly BundleDocument[];
  leftOutCount: number;
  digests: readonly ContextDigest[];
  election?: ElectionRead;
}

/** A formation document can also be among the documents since the election. */
function withoutRepeats(documents: readonly BundleDocument[]): BundleDocument[] {
  return [...new Map(documents.map((doc) => [doc.dokId, doc])).values()];
}

/** The planned articles of the bundle in `runDir`, in the order they are written. */
export function planArticles(runDir: string): PlannedArticle[] {
  const bundle = readBundle(runDir);
  const digests = readContext(runDir, bundle);
  const election = readElection(runDir, bundle);
  const planned = (documentType: ArticleType, documents: readonly BundleDocument[], leftOutCount: number): PlannedArticle => ({
    articleId: `${bundle.runDate}-${documentType}`,
    documentType,
    runDate: bundle.runDate,
    window: bundle.window,
    electionMode: election !== undefined,
    foundCount: documents.length + leftOutCount,
    nothingToRead: documents.length === 0,
    roles: rolesFor(election !== undefined),
    documents,
    leftOutCount,
    digests,
    ...(election === undefined ? {} : { election }),
  });

  if (election !== undefined) {
    const { formationDocuments, documentsSinceElection } = election.context;
    return [planned(ELECTION_SET_TYPE, withoutRepeats([...formationDocuments, ...documentsSinceElection.included]), documentsSinceElection.leftOut.length)];
  }
  return bundle.documentSets
    .map((entry) => readDocumentSet(runDir, entry))
    .filter((set) => set.foundCount > 0)
    .map((set) => planned(set.documentType, set.included, set.leftOut.length))
    .sort((a, b) => b.foundCount - a.foundCount || (a.documentType < b.documentType ? -1 : 1));
}

/** The writer's list: the most significant first, cut from the end to its maximum. */
export function writerDocuments(documents: readonly BundleDocument[]): WriterDocument[] {
  const list: WriterDocument[] = [];
  let length = 0;
  for (const doc of [...documents].sort((a, b) => b.significance - a.significance).slice(0, MAX_WRITER_DOCUMENTS)) {
    const entry: WriterDocument = {
      dokId: doc.dokId,
      title: oneLine(doc.title, MAX_LISTED_TITLE_CHARS),
      ...(doc.organ === undefined ? {} : { organ: oneLine(doc.organ) }),
      ...(doc.authors === undefined ? {} : { authors: doc.authors.slice(0, MAX_LISTED_AUTHORS).map((author) => oneLine(author)) }),
      published: doc.published,
      ...(doc.dates === undefined ? {} : { dates: doc.dates }),
      // An address that the check would refuse would only make the article fail.
      ...(isPlainAddress(doc.sourceUrl) ? { address: doc.sourceUrl } : {}),
    };
    length += JSON.stringify(entry).length + (list.length === 0 ? 0 : 1);
    if (length > MAX_WRITER_LIST_CHARS) break;
    list.push(entry);
  }
  return list;
}
