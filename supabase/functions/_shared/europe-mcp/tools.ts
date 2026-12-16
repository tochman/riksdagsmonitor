/**
 * @module supabase/functions/_shared/europe-mcp/tools
 * @description What the Europe server can look up: members, votes, adopted
 * texts, plenary sittings and written questions. Every value is passed on from
 * the European Parliament's open data. What the service does not have is
 * `null` or left out with a note, never 0 and never an estimate.
 */

import { anyTitle, count, ids, lastPart, text, title, type Entry, type EuropeClient, type Title } from './client.ts';

const DOCUMENT_URL = 'https://www.europarl.europa.eu/doceo/document';
/** More than the service has of anything asked for here. */
const ALL = '10000';
/** Questions read in one request. The service refuses an address for 100. */
const QUESTIONS_PER_REQUEST = 50;
/** The newest questions searched when only one country's are wanted. */
const QUESTIONS_SEARCHED = 100;

export interface Member { id: string; name: string; country: string | null; group: string | null }
export interface Named { name: string; group: string | null }

const sitting = (date: string): string => `meetings/MTG-PL-${date}`;
const order = (entry: Entry): number => Number(text(entry, 'activity_order') ?? 0);
const matches = ({ sv, en }: Title, about: string): boolean => [sv, en].some((value) => value?.toLowerCase().includes(about.toLowerCase()) ?? false);

function toMember(entry: Entry): Member {
  const full = [text(entry, 'givenName'), text(entry, 'familyName')].filter(Boolean).join(' ');
  return { id: text(entry, 'id') ?? '', name: full || (text(entry, 'label') ?? ''), country: text(entry, 'api:country-of-representation'), group: text(entry, 'api:political-group') };
}

async function readMembers(client: EuropeClient, { country, date }: { country?: string; date?: string }): Promise<Member[]> {
  const { entries } = await client.read('meps/show-current', { limit: '1000', ...(country && { 'country-of-representation': country }), ...(date && { 'mandate-date': date }) });
  return entries.map(toMember).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}

/** The members from a country, today or on a given day. */
export async function findMembers(client: EuropeClient, { country, date }: { country: string; date?: string }) {
  const members = await readMembers(client, { country, date });
  return { country, date: date ?? 'today', count: members.length, members };
}

/** How the members from one country voted, by name. `null` without a roll call. */
function countryVotes(vote: Entry, members: readonly Member[]) {
  const lists = { for: ids(vote, 'had_voter_favor'), against: ids(vote, 'had_voter_against'), abstained: ids(vote, 'had_voter_abstention') };
  if (Object.values(lists).every((list) => list.length === 0)) return null;
  const named = (wanted: (id: string) => boolean): Named[] => members.filter(({ id }) => wanted(id)).map(({ name, group }) => ({ name, group }));
  const voted = new Set(Object.values(lists).flat());
  const corrected = { for: ids(vote, 'had_voter_intended_favor'), against: ids(vote, 'had_voter_intended_against'), abstained: ids(vote, 'had_voter_intended_abstention') };
  return {
    for: named((id) => lists.for.includes(id)),
    against: named((id) => lists.against.includes(id)),
    abstained: named((id) => lists.abstained.includes(id)),
    didNotVote: named((id) => !voted.has(id)),
    /** Members who said afterwards that they meant something else. The result stays as it was. */
    saidAfterwardsTheyMeant: { for: named((id) => corrected.for.includes(id)), against: named((id) => corrected.against.includes(id)), abstained: named((id) => corrected.abstained.includes(id)) },
  };
}

function toVote(vote: Entry, members: readonly Member[], country: string) {
  const label = title(vote, 'activity_label');
  const part = title(vote, 'referenceText');
  return {
    id: text(vote, 'activity_id'),
    order: order(vote),
    about: { sv: label.sv ?? part.sv, en: label.en ?? part.en },
    part,
    method: lastPart(text(vote, 'decision_method')),
    result: lastPart(text(vote, 'decision_outcome')),
    for: count(vote, 'number_of_votes_favor'),
    against: count(vote, 'number_of_votes_against'),
    abstained: count(vote, 'number_of_votes_abstention'),
    membersFrom: { country, votes: countryVotes(vote, members) },
  };
}

/**
 * The votes of one sitting. Without `about`: each subject with the number of
 * votes on it. With `about`: the votes on the subjects whose title holds those
 * words, the latest first, with the members of one country by name.
 */
export async function findVotes(client: EuropeClient, { date, about, country, limit }: { date: string; about?: string; country: string; limit: number }) {
  const [subjects, decisions] = await Promise.all([
    client.read(`${sitting(date)}/vote-results`, { limit: ALL }),
    client.read(`${sitting(date)}/decisions`, { limit: ALL }),
  ]);
  if (decisions.entries.length === 0) return { date, note: 'The European Parliament has published no votes for this date.', subjects: [] };
  const titles = new Map(subjects.entries.map((subject) => [text(subject, 'id'), title(subject, 'activity_label')]));
  const bySubject = new Map<string, Entry[]>();
  for (const decision of decisions.entries) {
    const key = ids(decision, 'inverse_consists_of')[0] ?? text(decision, 'id') ?? '';
    bySubject.set(key, [...(bySubject.get(key) ?? []), decision]);
  }
  const groups = [...bySubject].map(([id, votes]) => {
    const own = titles.get(id) ?? { sv: null, en: null };
    const labelled = votes.map((vote) => title(vote, 'activity_label')).find(({ sv, en }) => sv ?? en);
    // On the day itself the subjects have no titles yet, but the votes often do.
    return { id: lastPart(id), title: own.sv ?? own.en ? own : labelled ?? own, votes: votes.sort((a, b) => order(b) - order(a)) };
  });
  if (about === undefined) {
    return {
      date,
      note: `Ask again with \`about\` for the votes on a subject.${groups.some(({ title: { sv, en } }) => (sv ?? en) === null) ? ' A subject without a title has not been given one by the European Parliament yet. Use its id.' : ''}`,
      subjects: groups.map(({ id, title: subject, votes }) => ({ id, title: subject, votes: votes.length, rollCalls: votes.filter((vote) => ids(vote, 'had_voter_favor').length + ids(vote, 'had_voter_against').length > 0).length })),
    };
  }
  const found = groups.filter((group) => group.id === about || matches(group.title, about));
  if (found.length === 0) return { date, note: `No subject that day holds the words "${about}".`, subjects: [] };
  const members = await readMembers(client, { country, date });
  return {
    date,
    note: 'Votes are listed with the latest first. Most are on single changes to a text: read `about` and `part` before saying what a vote decided. The last one can be on a procedure, such as sending the text back to the committee.',
    subjects: found.map(({ id, title: subject, votes }) => ({ id, title: subject, votes: votes.length, shown: votes.slice(0, limit).map((vote) => toVote(vote, members, country)) })),
  };
}

const numberOf = (id: string): number => Number(/(\d+)$/.exec(id)?.[1] ?? 0);

/** The texts adopted in a period, the newest first, with Swedish and English titles. */
export async function findAdoptedTexts(client: EuropeClient, { from, to, title: words, limit }: { from: string; to: string; title?: string; limit: number }) {
  const query = { 'sitting-date': from, 'sitting-date-end': to, limit: ALL, ...(words && { title: words, 'search-language': 'sv' }) };
  // Asked one language at a time: with both, the service leaves out the titles.
  const [swedish, english] = await Promise.all(['sv', 'en'].map((language) => client.read('adopted-texts', { ...query, language })));
  const inEnglish = new Map(english.entries.map((entry) => [text(entry, 'identifier'), title(entry, 'title_dcterms').en]));
  const texts = swedish.entries
    .map((entry) => ({ id: text(entry, 'identifier') ?? '', date: text(entry, 'document_date'), title: { sv: title(entry, 'title_dcterms').sv, en: inEnglish.get(text(entry, 'identifier')) ?? null } }))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || numberOf(b.id) - numberOf(a.id));
  return { from, to, total: texts.length, texts: texts.slice(0, limit).map((adopted) => ({ ...adopted, url: `${DOCUMENT_URL}/${adopted.id}_SV.html` })) };
}

/** The sittings of a year. */
export async function listSittings(client: EuropeClient, year: number) {
  const { entries } = await client.read('meetings', { year: String(year), limit: ALL });
  const dates = entries.filter((entry) => lastPart(text(entry, 'had_activity_type')) === 'PLENARY_SITTING').map((entry) => text(entry, 'activity_date')).filter((date) => date !== null);
  return { year, count: dates.length, dates: dates.sort() };
}

/** What was debated and voted on at one sitting, or its agenda before the minutes are out. */
export async function describeSitting(client: EuropeClient, date: string) {
  const held = await client.read(`${sitting(date)}/activities`, { limit: ALL });
  const planned = held.entries.length > 0 ? null : await client.read(`${sitting(date)}/foreseen-activities`, { limit: ALL });
  const entries = (planned ?? held).entries.filter((entry) => lastPart(text(entry, 'had_activity_type')) !== 'MEETING_PART');
  if (entries.length === 0) return { date, status: 'none', note: 'The European Parliament has published no plenary sitting for this date.', items: [] };
  const items = entries
    .map((entry) => ({ kind: lastPart(text(entry, 'had_activity_type')), title: title(entry, 'activity_label'), starts: text(entry, 'activity_start_date'), order: order(entry) }))
    .sort((a, b) => (a.starts ?? '').localeCompare(b.starts ?? '') || a.order - b.order)
    .map(({ kind, title: label, starts }) => ({ kind, title: label, starts }));
  return planned
    ? { date, status: 'agenda', note: 'This is the agenda. The minutes are not published yet, so it does not show what took place.', items }
    : { date, status: 'held', items };
}

/** The newest written questions of a year, with their authors. */
export async function findQuestions(client: EuropeClient, { year, country, limit }: { year: number; country?: string; limit: number }) {
  const [list, members] = await Promise.all([client.read('parliamentary-questions', { year: String(year), limit: ALL }), readMembers(client, {})]);
  const written = list.entries.map((entry) => text(entry, 'identifier') ?? '').filter((id) => /^[EP]-/.test(id)).sort((a, b) => numberOf(b) - numberOf(a));
  const searched = written.slice(0, country ? QUESTIONS_SEARCHED : limit);
  const batches = Array.from({ length: Math.ceil(searched.length / QUESTIONS_PER_REQUEST) }, (_, i) => searched.slice(i * QUESTIONS_PER_REQUEST, (i + 1) * QUESTIONS_PER_REQUEST));
  const pages = await Promise.all(batches.map((batch) => client.read(`parliamentary-questions/${batch.join(',')}`)));
  const byId = new Map(members.map((member) => [member.id, member]));
  const questions = pages.flatMap(({ entries }) => entries)
    .map((entry) => {
      const id = text(entry, 'identifier') ?? '';
      return {
        id,
        date: text(entry, 'document_date'),
        title: { ...title(entry, 'title_dcterms'), original: anyTitle(entry, 'title_dcterms') },
        // Someone who has left the Parliament is not in the list of members.
        authors: ids(entry, 'creator').map((creator) => byId.get(creator) ?? { id: creator, name: null, country: null, group: null }),
        answered: entry.inverse_answers_to !== undefined,
        url: `${DOCUMENT_URL}/${id}_EN.html`,
      };
    })
    .filter(({ authors }) => country === undefined || authors.some((author) => author.country === country))
    .sort((a, b) => numberOf(b.id) - numberOf(a.id));
  return { year, totalWritten: written.length, searchedNewest: searched.length, ...(country && { country }), questions: questions.slice(0, limit) };
}
