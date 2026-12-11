/**
 * @module DashboardViews/Existing/Coalitions
 * @description The Coalitions dashboard's main view (US-0106 U9, US8.1,
 * AC8.1.1), as its refined board draws it. One bar per pair of parties for
 * the top {@link CHART_PAIRS} of the real pairs: the share of their shared
 * votes where both voted the same way, highest first and equal shares in
 * pair-code order, labelled "KD and M", with the whole percent beside each
 * bar. There is no period picker and no comparison bar: the pairs export
 * adds up all years and has no date column (open point 6).
 *
 * The "In short" summary names the closest pairs (every pair among a group
 * of parties when they share the top whole percent), then the closest
 * partner of a party on the other side: the closest pair with none of those
 * parties. Four key figures: the closest pair's share, the closest pair on
 * the left, the closest pair with the party that has fewer shared votes
 * (SD, which entered the Riksdag in 2010), and the votes compared for each
 * pair, naming that party's own count (open point 3). The drill-down lists
 * up to {@link SPLITS_SHOWN} votes where the pair took opposite sides in the
 * newest session with vote-by-vote records, each linked to the vote on
 * data.riksdagen.se, beside the pair's all-years counts (R-03); a pair that
 * never split there gets the reason and its newest split in the records
 * (open point 1). "Open every vote where this pair split" links to the
 * prepared splits file (open point 7).
 *
 * It reads two prepared files: `coalitions-pairs.csv` (first, so its data
 * date, the export's last refresh, is the chart's, the figures' and the
 * citation's date) and the small `coalitions-blocs.csv`, whose newest
 * session is the session the drill-down shows. The drill-down's
 * `coalitions-splits.csv` loads only when a bar is picked, once for every
 * bar, so a failure there shows the panel's failed state and never the
 * chart's. Shares are whole percents in the bars, sentences and figures, and
 * keep one decimal in the table. Earlier (U5) this view charted 12 pairs
 * from the export's rounded rate; the old module's five charts are gone
 * (AC8.1.3).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { loadTables } from '../../dashboard-framework/load.js';
import type {
  DashboardView,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadResult,
  LoadedTables,
  TableSpec,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { RIKSDAGEN_URLS } from '../../shared/analytics/search.js';
import { listText, partyFullName, show, viewKey } from '../shared.js';
import {
  COALITIONS_SOURCES,
  byShareThenPair,
  parseCoalitionsBlocs,
  parseCoalitionsPairs,
  parseCoalitionsSplits,
  type BlocRow,
  type PairSplit,
  type SplitRow,
} from '../summaries/coalitions.js';
import { NO_PARTY, oneDecimal, singlePeriod } from './common.js';

const ID = 'coalitions';
const key = (name: string): string => viewKey(ID, name);

/** The chart shows this many pairs, the board's top 10. */
export const CHART_PAIRS = 10;
/** The drill-down lists at most this many splits. */
export const SPLITS_SHOWN = 5;
/** A pair on the other side within this many points of the closest pairs "comes close". */
const CLOSE_POINTS = 10;
/** The year a party with fewer shared votes entered the Riksdag, where the label names it. */
const ENTERED_RIKSDAG: Readonly<Record<string, number>> = { SD: 2010 };

/** Loads the drill-down's splits file. */
export type LoadSplits = () => Promise<LoadResult>;

/** A real pair with its share. */
export interface Pair {
  readonly party1: string;
  readonly party2: string;
  readonly shared: number;
  readonly agreed: number;
  /** `agreed / shared`, 0–100. */
  readonly share: number;
}

/** What the view reads: the real pairs, highest share first, and the blocs file's sessions. */
export interface CoalitionsData {
  readonly pairs: readonly Pair[];
  readonly blocs: readonly BlocRow[];
}

/** The whole percent a bar, a sentence or a figure shows. */
const whole = (share: number): number => Math.round(share);

/** A pair as the charts label it: "KD and M". */
export function pairLabel(pair: { readonly party1: string; readonly party2: string }, text: Translate): string {
  return text(key('pairLabel'), { one: pair.party1, two: pair.party2 });
}

/** The real pairs of the pairs file, highest share first, equal shares in pair-code order. */
export function realPairs(tables: LoadedTables): Pair[] {
  return parseCoalitionsPairs(tables.pairs ?? [])
    .filter((p) => p.party1 !== NO_PARTY && p.party2 !== NO_PARTY && p.share !== null)
    .map((p) => ({ party1: p.party1, party2: p.party2, shared: p.shared, agreed: p.agreed, share: p.share! }))
    .sort(byShareThenPair((p) => p.share));
}

const has = (pair: Pair, party: string): boolean => pair.party1 === party || pair.party2 === party;
const partnerOf = (pair: Pair, party: string): string => (pair.party1 === party ? pair.party2 : pair.party1);

/** The pairs at the top whole percent, and their parties: the closest to the others first, then code. */
function closestGroup(pairs: readonly Pair[]): { pairs: Pair[]; parties: string[] } {
  const top = pairs.filter((p) => whole(p.share) === whole(pairs[0]!.share));
  const sums = new Map<string, number>();
  for (const p of top) for (const party of [p.party1, p.party2]) sums.set(party, (sums.get(party) ?? 0) + p.share);
  const parties = [...sums.keys()].sort((a, b) => sums.get(b)! - sums.get(a)! || a.localeCompare(b, 'sv'));
  return { pairs: top, parties };
}

/** Whether the top pairs are every pair among three or more parties ("each pair among …"). */
function isWholeGroup(group: { pairs: readonly Pair[]; parties: readonly string[] }): boolean {
  const n = group.parties.length;
  return n >= 3 && group.pairs.length === (n * (n - 1)) / 2;
}

/** The two parties of `pair` in the group's order. */
function inGroupOrder(pair: Pair, parties: readonly string[]): [string, string] {
  return parties.indexOf(pair.party1) <= parties.indexOf(pair.party2) ? [pair.party1, pair.party2] : [pair.party2, pair.party1];
}

/** The closest pair with none of `parties`: the other side (on the left in the data); `null` when none. */
function otherSide(pairs: readonly Pair[], parties: readonly string[]): Pair | null {
  return pairs.find((p) => !parties.includes(p.party1) && !parties.includes(p.party2)) ?? null;
}

/** On the other side, the party whose closest partner is furthest ahead of its next one, with both. */
function closestPartner(pairs: readonly Pair[], other: Pair, parties: readonly string[]): { party: string; partner: string; third: string } | null {
  const outside = pairs.filter((p) => !parties.includes(p.party1) && !parties.includes(p.party2) && p !== other);
  const options = [other.party1, other.party2].flatMap((party) => {
    const next = outside.find((p) => has(p, party) && !has(p, partnerOf(other, party)));
    return next ? [{ party, partner: partnerOf(other, party), third: partnerOf(next, party), gap: other.share - next.share }] : [];
  });
  const best = options.sort((a, b) => b.gap - a.gap)[0];
  return best ? { party: best.party, partner: best.partner, third: best.third } : null;
}

const names = (parties: readonly string[], context: ViewContext): string =>
  listText(parties.map((p) => partyFullName(p, context.text)), context.lang);

function topSentence(pairs: readonly Pair[], context: ViewContext): string {
  const group = closestGroup(pairs);
  const share = show(context, whole(pairs[0]!.share), 'percent');
  if (isWholeGroup(group)) return context.text(key('summary.closeGroup'), { parties: names(group.parties, context), share });
  const [first, second] = inGroupOrder(pairs[0]!, group.parties);
  return context.text(key('summary.closePair'), {
    first: partyFullName(first, context.text), second: partyFullName(second, context.text), share,
  });
}

function otherSentence(pairs: readonly Pair[], context: ViewContext): string | null {
  const { parties } = closestGroup(pairs);
  const other = otherSide(pairs, parties);
  const partner = other ? closestPartner(pairs, other, parties) : null;
  if (!partner) return null;
  const { text } = context;
  return text(key('summary.otherSide'), {
    party: partyFullName(partner.party, text), partner: partyFullName(partner.partner, text), third: partyFullName(partner.third, text),
  });
}

function findingOf(pairs: readonly Pair[], context: ViewContext): string {
  const group = closestGroup(pairs);
  const share = show(context, whole(pairs[0]!.share), 'percent');
  const other = otherSide(pairs, group.parties);
  const close = other !== null && whole(pairs[0]!.share) - whole(other.share) < CLOSE_POINTS;
  const values = {
    parties: listText(group.parties, context.lang),
    pair: pairLabel(pairs[0]!, context.text),
    share,
    otherPair: other ? pairLabel(other, context.text) : '',
    otherShare: other ? show(context, whole(other.share), 'percent') : '',
  };
  const kind = isWholeGroup(group) ? 'group' : 'pair';
  return context.text(key(`finding.${kind}${close ? 'Close' : ''}`), values);
}

/** The party all of whose pairs have fewer shared votes than the most (SD), with its count; `null` when none or several. */
function newcomerOf(pairs: readonly Pair[]): { party: string; shared: number } | null {
  const most = Math.max(...pairs.map((p) => p.shared));
  const parties = [...new Set(pairs.flatMap((p) => [p.party1, p.party2]))];
  const fewer = parties.filter((party) => pairs.filter((p) => has(p, party)).every((p) => p.shared < most));
  if (fewer.length !== 1) return null;
  const party = fewer[0]!;
  return { party, shared: Math.max(...pairs.filter((p) => has(p, party)).map((p) => p.shared)) };
}

function comparedLabel(newcomer: { party: string; shared: number } | null, context: ViewContext): string {
  if (!newcomer) return context.text(key('figure.compared'));
  const values = { count: show(context, newcomer.shared, 'count'), party: newcomer.party };
  const year = ENTERED_RIKSDAG[newcomer.party];
  return year === undefined
    ? context.text(key('figure.comparedFewer'), values)
    : context.text(key('figure.comparedSince'), { ...values, year });
}

function figuresOf(pairs: readonly Pair[], context: ViewContext): Figure[] {
  const { text } = context;
  const group = closestGroup(pairs);
  const [first, second] = inGroupOrder(pairs[0]!, group.parties);
  const other = otherSide(pairs, group.parties);
  const newcomer = newcomerOf(pairs);
  const withNewcomer = newcomer ? pairs.find((p) => has(p, newcomer.party)) : undefined;
  const figures: Figure[] = [
    { key: 'closest', label: text(key('figure.closest'), { first: partyFullName(first, text), second: partyFullName(second, text) }),
      value: whole(pairs[0]!.share), unit: 'percent', previous: null },
    other
      ? { key: 'left', label: text(key('figure.left'), { first: partyFullName(other.party1, text), second: partyFullName(other.party2, text) }),
        value: whole(other.share), unit: 'percent', previous: null }
      : { key: 'left', label: text(key('figure.leftNone')), value: null, unit: 'percent', previous: null, reason: key('na.noOther') },
  ];
  if (newcomer && withNewcomer) {
    figures.push({ key: 'newcomer', label: text(key('figure.newcomer'), {
      other: partyFullName(partnerOf(withNewcomer, newcomer.party), text), party: partyFullName(newcomer.party, text), code: newcomer.party,
    }), value: whole(withNewcomer.share), unit: 'percent', previous: null });
  }
  figures.push({ key: 'compared', label: comparedLabel(newcomer, context), value: Math.max(...pairs.map((p) => p.shared)),
    unit: 'count', previous: null });
  return figures;
}

function tableOf(shown: readonly Pair[], text: Translate): TableSpec {
  return {
    caption: text(key('table.caption'), { shown: shown.length }),
    columns: [
      text('dashboardFramework.labels.pair'), text('dashboardFramework.labels.votedAlike'),
      text(key('table.agreed')), text('dashboardFramework.labels.sharedVotes'),
    ],
    rows: shown.map((p) => [pairLabel(p, text), oneDecimal(p.share), p.agreed, p.shared]),
    columnUnits: [null, 'percent', 'count', 'count'],
  };
}

function dateText(isoDate: string, lang: string, style: 'medium' | 'long'): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: style, timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
}

function splitItem(split: PairSplit, context: ViewContext): DrillItems['items'][number] {
  const { text } = context;
  return {
    name: text(key('drill.item'), { title: split.title, report: split.report }),
    detail: text(key('drill.detail'), {
      date: dateText(split.voteDate, context.lang, 'medium'),
      one: split.party1, oneSide: text(key(`drill.${split.side1}`)),
      two: split.party2, twoSide: text(key(`drill.${split.side2}`)),
    }),
    href: RIKSDAGEN_URLS.vote(split.voteId),
  };
}

/** Why a pair has no split in the session, with its newest split in the records. */
function noSplitWhy(pair: SplitRow | undefined, newest: PairSplit | undefined, session: string, context: ViewContext): string {
  const { text } = context;
  const reason = pair?.kind === 'pair'
    ? text(key('drill.none'), { votes: show(context, pair.votes, 'count'), session })
    : text(key('drill.noVotes'), { session });
  const after = newest
    ? text(key('drill.newest'), { date: dateText(newest.voteDate, context.lang, 'long'), report: newest.report })
    : text(key('drill.never'));
  return `${reason} ${after}`;
}

/** The items behind one pair's bar: its splits in the session, or why there are none. */
export function drillItems(pair: Pair, rows: readonly SplitRow[], context: ViewContext): DrillItems {
  const { text } = context;
  const own = rows.filter((r) => r.kind !== 'session' && r.party1 === pair.party1 && r.party2 === pair.party2);
  const sessionRow = rows.find((r) => r.kind === 'session');
  const session = sessionRow?.session ?? '';
  const splits = own.flatMap((r) => (r.kind === 'split' ? [r] : []))
    .sort((a, b) => b.voteDate.localeCompare(a.voteDate) || a.voteId.localeCompare(b.voteId));
  if (splits.length === 0) {
    const newest = own.find((r): r is Extract<SplitRow, { kind: 'newest' }> => r.kind === 'newest');
    return { items: [], why: noSplitWhy(own.find((r) => r.kind === 'pair'), newest, session, context) };
  }
  const allYears = text(key('drill.allYears'), { shared: show(context, pair.shared, 'count'), agreed: show(context, pair.agreed, 'count') });
  const sessionLine = sessionRow?.kind === 'session'
    ? text(key('drill.session'), { session, votes: show(context, sessionRow.votes, 'count'), date: dateText(sessionRow.newestVote, context.lang, 'long') })
    : '';
  return {
    more: [allYears, sessionLine].filter(Boolean).join(' '),
    items: splits.slice(0, SPLITS_SHOWN).map((split) => splitItem(split, context)),
  };
}

/** The splits file, loaded once for every bar; a failed load is forgotten, so Try again loads it again. */
function splitsLoader(load: LoadSplits): () => Promise<readonly SplitRow[]> {
  let pending: Promise<readonly SplitRow[]> | null = null;
  return () => {
    pending ??= load().then((outcome) => {
      if (!outcome.ok) throw new Error(`Could not load ${outcome.file}`);
      return parseCoalitionsSplits(outcome.tables.splits ?? []);
    });
    pending.catch(() => { pending = null; });
    return pending;
  };
}

/** The session the drill-down shows: the blocs file's newest, the newest session with full records. */
function drillSession(blocs: readonly BlocRow[]): string | null {
  return blocs.map((b) => b.session).sort().at(-1) ?? null;
}

function drillOf(shown: readonly Pair[], data: CoalitionsData, splits: () => Promise<readonly SplitRow[]>, context: ViewContext): DrillSpec {
  const { text } = context;
  const session = drillSession(data.blocs);
  return {
    title: session === null ? text(key('drill.titleAll')) : text(key('drill.title'), { session }),
    what: text(key('drill.what')),
    load: async (bar) => {
      const pair = shown[bar.index];
      const rows = await splits();
      return pair ? drillItems(pair, rows, context) : { items: [], why: text('dashboardFramework.drill.emptyWhy') };
    },
    link: { text: text(key('drill.link')), href: COALITIONS_SOURCES.splits.path },
  };
}

function build(data: CoalitionsData, context: ViewContext, splits: () => Promise<readonly SplitRow[]>): ViewResult | EmptyResult {
  const { pairs } = data;
  if (pairs.length === 0) return { empty: true };
  const { text } = context;
  const shown = pairs.slice(0, CHART_PAIRS);
  const note = shown.length < pairs.length
    ? text(key('note'), { shown: shown.length, total: pairs.length })
    : text(key('noteAll'), { total: pairs.length });
  const sentences = [topSentence(pairs, context), otherSentence(pairs, context), text(key('summary.pick'))];
  return {
    finding: findingOf(pairs, context),
    summary: sentences.filter((s): s is string => s !== null).join(' '),
    figures: figuresOf(pairs, context),
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels: shown.map((p) => pairLabel(p, text)),
      series: [{ label: text('dashboardFramework.labels.votedAlike'), data: shown.map((p) => whole(p.share)) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.pair'),
    },
    drill: drillOf(shown, data, splits, context),
    explainer: [note, text(key('dated')), text(key('source'))].join(' '),
    table: tableOf(shown, text),
  };
}

function prepare(tables: LoadedTables): CoalitionsData {
  return { pairs: realPairs(tables), blocs: parseCoalitionsBlocs(tables.blocs ?? []) };
}

/** The Coalitions main view, with `load` for the drill-down's splits file (the framework's loader by default). */
export function createCoalitionsView(load: LoadSplits = () => loadTables({ splits: COALITIONS_SOURCES.splits })): DashboardView<CoalitionsData> {
  const splits = splitsLoader(load);
  return {
    id: ID,
    slug: 'coalitions',
    sources: { pairs: COALITIONS_SOURCES.pairs, blocs: COALITIONS_SOURCES.blocs },
    prepare,
    periods: (data, context) => singlePeriod(data.pairs.length > 0, context.text),
    build: (data, _periodId, context) => build(data, context, splits),
  };
}

/** The Coalitions dashboard's main view. */
export const coalitionsView: DashboardView<CoalitionsData> = createCoalitionsView();
