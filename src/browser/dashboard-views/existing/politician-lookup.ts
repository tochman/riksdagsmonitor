/**
 * @module DashboardViews/Existing/PoliticianLookup
 * @description "Look up a member" (US-0106 U12, US11.1, AC11.1.5): a "More
 * charts" section on the Politician page. A text field suggests every serving
 * member as "<name> (<party>)", in name order; a match says the member's party
 * and documents written in the last year, with the name linked to the
 * member's profile page; an unknown name is asked to pick from the list. It
 * reads `politician-members.csv` and is drawn by the renderer the Attendance
 * member lookup has ({@link renderLookup}), so the loading, failed (Try again)
 * and no-data states and the data date are the same.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { normalise, renderLookup, type LookupIds, type LookupView, type MemberLookup, type MemberLookupOptions } from '../attendance-member.js';
import type { EmptyResult, LoadedTables, Translate, ViewContext } from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import { POLITICIAN_SOURCES, parsePoliticianMembers, type PoliticianMember } from '../summaries/politician.js';
import { partyLabel } from './common.js';
import { memberHref } from './politician.js';

const ID = 'politician-lookup';
const key = (name: string): string => viewKey(ID, name);

/** The serving members, in name order. */
export interface LookupData {
  readonly members: readonly PoliticianMember[];
}

const IDS: LookupIds = { testid: 'politician-lookup', input: 'rm-politician-lookup', list: 'rm-politician-lookup-names' };

/** How a member is suggested: "<name> (<party>)", a member with no party as such. */
function suggestion(member: PoliticianMember, text: Translate): string {
  return `${member.name} (${partyLabel(member.party, text)})`;
}

/** The member a name means: by suggestion or by name, ignoring case and spacing. */
function findMember(data: LookupData, query: string, text: Translate): PoliticianMember | undefined {
  const wanted = normalise(query);
  return wanted === '' ? undefined
    : data.members.find((m) => normalise(suggestion(m, text)) === wanted || normalise(m.name) === wanted);
}

/** What the lookup says for a name. */
export function lookUpPolitician(data: LookupData, query: string, context: ViewContext): string {
  const { text } = context;
  const member = findMember(data, query, text);
  if (!member) return text(key('unknown'));
  if (member.documentsLastYear === null) return text(key('noDocuments'), { member: suggestion(member, text) });
  return text(key('answer'), { member: suggestion(member, text), documents: show(context, member.documentsLastYear, 'count') });
}

function prepare(tables: LoadedTables): LookupData {
  return { members: parsePoliticianMembers(tables.members ?? []).sort((a, b) => a.name.localeCompare(b.name, 'sv')) };
}

function build(data: LookupData, context: ViewContext): MemberLookup | EmptyResult {
  if (data.members.length === 0) return { empty: true };
  return {
    suggestions: data.members.map((m) => suggestion(m, context.text)),
    lookUp: (query) => lookUpPolitician(data, query, context),
    profileOf: (query) => {
      const member = findMember(data, query, context.text);
      const href = member ? memberHref(member) : undefined;
      return member && href ? { name: member.name, href } : null;
    },
  };
}

/** The member lookup of the Politician page. */
export const politicianLookupView: LookupView<LookupData> = {
  id: ID,
  slug: 'politician',
  sources: { members: POLITICIAN_SOURCES.members },
  prepare,
  build,
};

/** Draw the lookup into its section, under the page's heading and line. */
export async function renderPoliticianLookup(container: HTMLElement, options: MemberLookupOptions): Promise<void> {
  await renderLookup(politicianLookupView, IDS, container, options);
}
