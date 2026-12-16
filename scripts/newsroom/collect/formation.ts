/**
 * @module scripts/newsroom/collect/formation
 * @description The forming of a government in the chamber's records
 * (US-0208: BR4.2). A record can run to 450,000 characters, and a search row
 * holds only a snippet, so each record is read and only its sections about a
 * proposed prime minister, the vote, the new government's statement and its
 * ministers are kept, cut to their openings and decisions. The speeches in
 * between are left out.
 */

import { ELECTION_DAY, type BundleDocument } from '../bundle/types.js';
import type { CollectClients } from './clients.js';
import { errorTypeOf } from './context.js';
import { cutText, stripMarkup } from './digest.js';
import { FORMATION_DOKTYP, FORMATION_QUERIES, FORMATION_ROWS_PER_QUERY } from './election-sources.js';
import { rankDocuments } from './fill.js';
import { projectRows, toBundleDocument, type ProjectedRow } from './projection.js';

/** Pages of one record read at most; the sections stand early in it. */
const MAX_PAGES = 6;

/** A part of a record that is kept. */
interface SectionKind {
  heading: RegExp;
  label: string;
  points: number;
  /** Characters kept from the start of the section. */
  opening: number;
  /** Characters kept from its line "Beslut", where the vote stands. */
  decision?: number;
}

/**
 * The headings of the Riksdag's records, as they stood in the autumn of 2026.
 * "Förnyad bordläggning" is a second tabling that adds nothing.
 */
const SECTION_KINDS: readonly SectionKind[] = [
  { heading: /^§ \d+ Prövning av (?:talmannens )?förslag till statsminister/, label: 'vote on a prime minister', points: 9, opening: 700, decision: 1_300 },
  { heading: /^§ \d+ Anmälan om utsedda statsråd/, label: 'ministers of the new government', points: 5, opening: 3_000 },
  { heading: /^§ \d+ Regeringsförklaring/, label: 'statement of the new government', points: 3, opening: 900 },
  { heading: /^§ \d+ Bordläggning av (?:talmannens )?förslag till statsminister/, label: 'proposed prime minister', points: 7, opening: 1_500 },
];

interface Section {
  kind: SectionKind;
  heading: string;
  text: string;
  /** False when the next heading has not been read yet. */
  ended: boolean;
}

/** The first section of each kind; the table of contents at the end repeats the headings. */
function sectionsOf(text: string): Section[] {
  const headings = [...text.matchAll(/^§ \d+ .*$/gm)];
  return SECTION_KINDS.flatMap((kind) => {
    const at = headings.findIndex(([line]) => kind.heading.test(line));
    if (at === -1) return [];
    const [line] = headings[at];
    const next = headings.at(at + 1);
    return [{ kind, heading: line.replace(/^§ \d+ /, ''), text: text.slice(headings[at].index + line.length, next?.index), ended: next !== undefined }];
  });
}

/** Reads a record until its wanted sections have ended, or it has none on its first page. */
async function readSections(clients: CollectClients, dokId: string): Promise<Section[]> {
  let text = '';
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const part = await clients.fetchText(dokId, offset);
    text += part.text;
    const sections = sectionsOf(text);
    if (part.nextOffset === undefined || sections.every((section) => section.ended)) return sections;
    offset = part.nextOffset;
  }
  throw new Error('record-too-long');
}

/** What is kept of a section, on one line. */
function excerptOf({ kind, heading, text }: Section): string {
  const decisionAt = kind.decision === undefined ? -1 : text.search(/^Beslut\s*$/m);
  // Before a vote only the speaker is kept: the start of one party's speech would favour that party.
  const speeches = [...text.matchAll(/^Anf\. \d+ /gm)];
  const openingEnd = decisionAt === -1 ? text.length : Math.min(decisionAt, speeches.at(1)?.index ?? decisionAt);
  const opening = cutText(stripMarkup(text.slice(0, openingEnd)), kind.opening);
  const decision = decisionAt === -1 ? '' : ` ${cutText(stripMarkup(text.slice(decisionAt)), kind.decision ?? 0)}`;
  return `${stripMarkup(heading)}: ${opening}${decision}`;
}

function toFormationDocument({ row }: ProjectedRow, sections: readonly Section[]): BundleDocument | undefined {
  const doc = toBundleDocument({ ...row, undertitel: undefined }, undefined, {
    significance: sections.reduce((sum, { kind }) => sum + kind.points, 0),
    parts: sections.map(({ kind }) => `${kind.label} +${kind.points}`),
  });
  if (doc === undefined) return undefined;
  const headings = sections.map(({ heading }) => stripMarkup(heading)).join('; ');
  return {
    ...doc,
    summary: `Parts of the chamber's record: ${headings}. The text holds the opening of each part and the decision. The speeches in between are left out.`,
    fullTextExcerpt: sections.map(excerptOf).join(' '),
  };
}

/** The records found, ranked, and the first error, also when others could be read. */
export interface FormationResult {
  documents: BundleDocument[];
  error?: string;
}

/** Finds and reads the records about the forming of a government, from election day to `toDate`. */
export async function collectFormation(clients: CollectClients, toDate: string): Promise<FormationResult> {
  const rows = new Map<string, ProjectedRow>();
  const documents: BundleDocument[] = [];
  let error: string | undefined;
  for (const sok of FORMATION_QUERIES) {
    try {
      const result = await clients.searchDocuments({ doktyp: FORMATION_DOKTYP, from_date: ELECTION_DAY, to_date: toDate, limit: FORMATION_ROWS_PER_QUERY, sok });
      for (const row of projectRows(result.rows, 'formation').rows) rows.set(row.dokId, row);
    } catch (failure) {
      error ??= errorTypeOf(failure);
    }
  }
  for (const row of rows.values()) {
    try {
      const sections = await readSections(clients, row.dokId);
      const doc = sections.length === 0 ? undefined : toFormationDocument(row, sections);
      if (doc !== undefined) documents.push(doc);
    } catch (failure) {
      error ??= errorTypeOf(failure);
    }
  }
  if (documents.length === 0) error ??= 'no-formation-record';
  return { documents: rankDocuments(documents), ...(error === undefined ? {} : { error }) };
}
