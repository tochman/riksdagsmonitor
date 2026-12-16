/**
 * @module scripts/newsroom/collect/budget-decision
 * @description The chamber's decision on the state budget (US-0208). It shows
 * which parties carry a government's policy, and a search row of the bill
 * does not tell that it has been decided. The decision stands late in the
 * record of the sitting, after the debate, so the record is read until it is
 * found. Only the decision and the votes by party are kept.
 */

import { ELECTION_DAY, type BundleDocument } from '../bundle/types.js';
import type { CollectClients } from './clients.js';
import { errorTypeOf } from './context.js';
import { cutText, stripMarkup } from './digest.js';
import { BUDGET_DECISION_QUERY, FORMATION_DOKTYP, FORMATION_ROWS_PER_QUERY } from './election-sources.js';
import { projectRows, toBundleDocument, type ProjectedRow } from './projection.js';

/** Pages of one record read at most; a long sitting fills about 10. */
const MAX_PAGES = 12;
/** Characters kept of the decision. */
const DECISION_CHARS = 2_000;
/** As high as a vote on a prime minister. */
const DECISION_POINTS = 9;

/** The heading of the budget in a list of decisions, such as "FiU1 Statens budget 2027 – Rambeslutet". */
const BUDGET_HEADING = /^FiU\d+ Statens budget \d{4} [–-] Rambeslutet[^\S\n]*$/gm;
/** The next report or section, where the decision ends. */
const NEXT_HEADING = /^(?:§ \d+ |[A-ZÅÄÖ][A-Za-zÅÄÖåäö]*U\d+ )/m;

interface Decision {
  heading: string;
  text: string;
}

/** The decision in `text`; a tabling or a table of contents has the heading but no outcome. */
function decisionIn(text: string): Decision | undefined {
  for (const match of text.matchAll(BUDGET_HEADING)) {
    const rest = text.slice(match.index + match[0].length);
    const end = rest.search(NEXT_HEADING);
    const decision = end === -1 ? '' : rest.slice(0, end);
    if (/^(?:Votering:|Kammaren biföll )/m.test(decision)) return { heading: match[0].trim(), text: decision };
  }
  return undefined;
}

/** Reads a record until the decision is found or the record ends. */
async function readDecision(clients: CollectClients, dokId: string): Promise<Decision | undefined> {
  let text = '';
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const part = await clients.fetchText(dokId, offset);
    text += part.text;
    const decision = decisionIn(text);
    if (decision !== undefined || part.nextOffset === undefined) return decision;
    offset = part.nextOffset;
  }
  throw new Error('record-too-long');
}

function toDecisionDocument({ row }: ProjectedRow, { heading, text }: Decision): BundleDocument | undefined {
  const doc = toBundleDocument({ ...row, undertitel: undefined }, undefined, {
    significance: DECISION_POINTS,
    parts: [`decision on the state budget +${DECISION_POINTS}`],
  });
  if (doc === undefined) return undefined;
  return {
    ...doc,
    summary: `Part of the chamber's record: the decision on ${heading}. The text holds the outcome and the votes by party. The debate is left out.`,
    fullTextExcerpt: `${heading}: ${cutText(stripMarkup(text), DECISION_CHARS)}`,
  };
}

/** The record with the decision, or why there is none. */
export interface BudgetDecisionResult {
  document?: BundleDocument;
  error?: string;
}

/** Finds the decision on the state budget, from election day to `toDate`. */
export async function collectBudgetDecision(clients: CollectClients, toDate: string): Promise<BudgetDecisionResult> {
  let error: string | undefined;
  let rows: ProjectedRow[] = [];
  try {
    const result = await clients.searchDocuments({ doktyp: FORMATION_DOKTYP, from_date: ELECTION_DAY, to_date: toDate, limit: FORMATION_ROWS_PER_QUERY, sok: BUDGET_DECISION_QUERY });
    rows = projectRows(result.rows, 'formation').rows;
  } catch (failure) {
    error = errorTypeOf(failure);
  }
  for (const row of rows) {
    try {
      const decision = await readDecision(clients, row.dokId);
      const document = decision === undefined ? undefined : toDecisionDocument(row, decision);
      if (document !== undefined) return { document };
    } catch (failure) {
      error ??= errorTypeOf(failure);
    }
  }
  return { error: error ?? 'no-budget-decision' };
}
