/**
 * @module scripts/newsroom/collect/significance
 * @description The collector's significance score (BR2.5): a new, explained
 * score, because the downloader has no per-document score. The score and its
 * parts are stored with the document, so readers and tests can see why it
 * ranked where it did. Pure functions only.
 */

import type { DocumentType } from '../bundle/types.js';

/** What the collector knows about a document when it scores it. */
export interface ScoreFacts {
  documentType: DocumentType;
  /** Motions: a party's main motion (subtyp kommittémotion). */
  isCommitteeMotion?: boolean;
  /** Motions: the distinct parties among the signers. */
  signerParties?: readonly string[];
  /** Motions: it answers a government bill of the same window. */
  answersBillInWindow?: boolean;
  /** Committee reports: present only when the window's votes include one on it (NFR3.4). */
  vote?: { hadReservations: boolean };
  /** Committee reports: it treats a government bill. */
  treatsBill?: boolean;
  /** Interpellations: answered in the window. */
  answeredInWindow?: boolean;
  /** Interpellations: addressed to the prime minister. */
  toPrimeMinister?: boolean;
  /** All types: full text was found. */
  hasFullText: boolean;
}

/** A score and its parts, such as `committee motion +2`. */
export interface Score {
  significance: number;
  parts: string[];
}

type Part = [label: string, points: number];

function motionParts(facts: ScoreFacts): Part[] {
  const extraParties = Math.max(0, (facts.signerParties?.length ?? 0) - 1);
  const parts: Part[] = [];
  if (facts.isCommitteeMotion) parts.push(['committee motion', 2]);
  if (extraParties > 0) parts.push([`${extraParties} extra ${extraParties === 1 ? 'party' : 'parties'}`, extraParties]);
  if (facts.answersBillInWindow) parts.push(['answers a bill in the window', 1]);
  return parts;
}

function committeeReportParts(facts: ScoreFacts): Part[] {
  const parts: Part[] = [];
  if (facts.vote !== undefined) parts.push(['voted in the window', 2]);
  if (facts.treatsBill) parts.push(['treats a government bill', 1]);
  if (facts.vote?.hadReservations) parts.push(['vote with reservations', 1]);
  return parts;
}

function interpellationParts(facts: ScoreFacts): Part[] {
  const parts: Part[] = [];
  if (facts.answeredInWindow) parts.push(['answered in the window', 1]);
  if (facts.toPrimeMinister) parts.push(['to the prime minister', 1]);
  return parts;
}

const PARTS_BY_TYPE: Readonly<Record<DocumentType, (facts: ScoreFacts) => Part[]>> = {
  propositions: () => [['government bill', 3]],
  motions: motionParts,
  committeeReports: committeeReportParts,
  interpellations: interpellationParts,
};

/** Scores one document from its facts (BR2.5). */
export function scoreDocument(facts: ScoreFacts): Score {
  const parts = PARTS_BY_TYPE[facts.documentType](facts);
  if (facts.hasFullText) parts.push(['full text', 1]);
  return {
    significance: parts.reduce((sum, [, points]) => sum + points, 0),
    parts: parts.map(([label, points]) => `${label} +${points}`),
  };
}

/** The distinct party abbreviations written in brackets, as in `av Anna Andersson (S)`. */
export function partiesIn(text: string): string[] {
  const found = [...text.matchAll(/\(([A-ZÅÄÖ]{1,3})\)/g)].map((match) => match[1]);
  return [...new Set(found)];
}

/** The government bills a text refers to, as `2026/27:1`. */
export function billRefsIn(text: string): string[] {
  return [...text.matchAll(/prop\.\s*(\d{4}\/\d{2}:\d+)/gi)].map((match) => match[1]);
}

/** True for the subtyp of a party's main motion. */
export function isCommitteeMotion(subtyp: string): boolean {
  return /kommitt[ée]motion/i.test(subtyp);
}

/** True for an interpellation addressed to the prime minister. */
export function isToPrimeMinister(text: string): boolean {
  return /\btill statsminister/i.test(text);
}
