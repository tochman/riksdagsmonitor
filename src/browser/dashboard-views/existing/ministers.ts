/**
 * @module DashboardViews/Existing/Ministers
 * @description The Ministers dashboard's main view (US-0106 U11, US10.1,
 * AC10.1.1, AC10.1.2, AC10.1.5), as its refined board draws it. A year
 * picker with the full years of the ministry export, newest first, and no
 * comparison bar: the export starts in 2023 (open point 1). One bar per
 * ministry for the picked year: the government bills (propositions) it sent
 * to the Riksdag, most first and equal counts in name order, under the
 * ministry's short name, with the count beside each bar. Every ministry in
 * the year is shown (open point 2).
 *
 * The "In short" summary and the finding name the ministry with the most
 * bills and the next one, and the share the two sent together ("half" when
 * it rounds to 49–51 %). Four key figures: the year's bills, the bills of the
 * busiest and the second ministry, and the ministers in the government (the
 * people with a current post). The drill-down lists the ministers of the
 * picked ministry: in the newest year its current ministers, in an earlier
 * year everyone whose post there overlapped that year (open point 6), most
 * bills as a minister first, each linked to their profile page when it has
 * one (FR6.5). The bill count is every bill the minister has put to the
 * Riksdag in any post (open point 4).
 *
 * It reads two prepared files: `ministers-bills.csv` (first, so its date,
 * the end of the newest full year, is the chart's, the figures' and the
 * citation's) and `ministers-people.csv`, which also feeds the drill-down.
 * The drill-down names its own date, the date the export's days in office
 * run to, from the data-dates file, loaded once when a bar is first picked;
 * without it the date is left out. Earlier (U5) this view charted documents
 * per quarter from the ministry effectiveness export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { dataDateFor, formatDataDate, loadDataDates, type DataDates } from '../../dashboard-framework/data-dates.js';
import type {
  DashboardView,
  DrillItem,
  DrillItems,
  DrillSpec,
  EmptyResult,
  Figure,
  LoadedTables,
  TableSpec,
  Translate,
  ViewContext,
  ViewResult,
} from '../../dashboard-framework/types.js';
import { show, viewKey } from '../shared.js';
import {
  MINISTERS_SOURCES,
  ministryOf,
  parseMinistersBills,
  parseMinistersPeople,
  type MinisterPost,
  type MinistryYear,
} from '../summaries/ministers.js';
import { isPersonId, profilePath, textKeyOf } from '../summaries/profiles.js';
import { newestFirst } from './committees.js';
import { oneDecimal } from './common.js';

const ID = 'ministers';
const key = (name: string): string => viewKey(ID, name);

/** A share of the top two within this many points of 50 % is "half". */
const HALF_WITHIN = 1;

/** Loads the data dates for the drill-down's date; `null` when they cannot be loaded. */
export type LoadMinistersDates = () => Promise<DataDates | null>;

/** What the view reads: the bills per ministry and year, and every minister's posts. */
export interface MinistersData {
  readonly bills: readonly MinistryYear[];
  readonly people: readonly MinisterPost[];
}

const byName = (a: string, b: string): number => a.localeCompare(b, 'sv');

/** The text `text(k)` gives, or `fallback` when the key has no text. */
function keyedOr(text: Translate, textKey: string, fallback: string): string {
  const value = text(textKey);
  return value === textKey || value === '' ? fallback : value;
}

/** A ministry's short name ("Finance"); the export's name when it is not a known ministry. */
export function ministryShort(ministry: string, text: Translate): string {
  const info = ministryOf(ministry);
  return info ? text(key(`short.${info.key}`)) : ministry;
}

/** A ministry's long name ("Ministry of Finance"), the profiles' ministry text; the export's name when it is not a known ministry. */
export function ministryLong(ministry: string, text: Translate): string {
  const info = ministryOf(ministry);
  return info ? text(`profiles.ministries.${info.key}`) : ministry;
}

/** A minister's title in the reader's language; the Swedish title when it has no text. */
export function ministerTitle(title: string, text: Translate): string {
  return keyedOr(text, `profiles.titles.${textKeyOf(title)}`, title);
}

/** The relative link from a dashboard to a minister's profile page; `undefined` without a page. */
export function ministerHref(post: MinisterPost): string | undefined {
  return post.profile && isPersonId(post.personId) ? `../${profilePath('minister', post.personId)}` : undefined;
}

/** The ministries of one year, most bills first, equal counts in name order. */
export function ministriesOf(bills: readonly MinistryYear[], year: number): MinistryYear[] {
  return bills.filter((b) => b.year === year).sort((a, b) => b.bills - a.bills || byName(a.ministry, b.ministry));
}

/** One post per person: the one that started last. */
function latestPerPerson(posts: readonly MinisterPost[]): MinisterPost[] {
  const latest = new Map<string, MinisterPost>();
  for (const post of posts) {
    const seen = latest.get(post.personId);
    if (!seen || post.from > seen.from) latest.set(post.personId, post);
  }
  return [...latest.values()];
}

/** The people with a current post, one post each. */
export function currentMinisters(people: readonly MinisterPost[]): MinisterPost[] {
  return latestPerPerson(people.filter((p) => p.active));
}

/** Most bills first (no count last), equal counts in name order. */
export function byBillsThenName(a: MinisterPost, b: MinisterPost): number {
  return (b.bills ?? -1) - (a.bills ?? -1) || byName(a.name, b.name);
}

/** The ministers of a ministry in a year: its current ministers in the newest year, else everyone whose post overlapped it. */
export function ministersIn(people: readonly MinisterPost[], ministry: string, year: number, newest: boolean): MinisterPost[] {
  const own = people.filter((p) => p.ministry === ministry);
  const held = newest
    ? own.filter((p) => p.active)
    : own.filter((p) => p.from <= `${year}-12-31` && (p.to === '' || p.to >= `${year}-01-01`));
  return latestPerPerson(held).sort(byBillsThenName);
}

function dateText(isoDate: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
}

function drillItem(post: MinisterPost, context: ViewContext): DrillItem {
  const { text } = context;
  const since = post.from ? dateText(post.from, context.lang) : '';
  const href = ministerHref(post);
  return {
    name: text(key('drill.item'), { name: post.name, title: ministerTitle(post.title, text), party: post.party }),
    detail: post.bills === null
      ? text(key('drill.detailNoCount'), { date: since })
      : text(key('drill.detail'), { count: show(context, post.bills, 'count'), date: since }),
    ...(href ? { href } : {}),
  };
}

/** The data dates, loaded once for every bar; a failed load is forgotten, so the next pick tries again. */
function datesLoader(load: LoadMinistersDates): () => Promise<DataDates | null> {
  let pending: Promise<DataDates | null> | null = null;
  return () => {
    pending ??= load().catch(() => {
      pending = null;
      return null;
    });
    return pending;
  };
}

/** The items behind one ministry's bar, with the drill-down's own date when the dates are known. */
export function drillItems(people: readonly MinisterPost[], ministry: string, year: number, newest: boolean,
  dates: DataDates | null, context: ViewContext): DrillItems {
  const { text } = context;
  const ministers = ministersIn(people, ministry, year, newest);
  if (ministers.length === 0) return { items: [], why: text(key('drill.none'), { year }) };
  const asOf = dates ? dataDateFor(dates, MINISTERS_SOURCES.people.path) : null;
  const more = [text(key('drill.more'), { year }), asOf ? text(key('drill.dated'), { date: formatDataDate(asOf, context.lang) }) : '']
    .filter(Boolean).join(' ');
  return { more, items: ministers.map((post) => drillItem(post, context)) };
}

function drillOf(shown: readonly MinistryYear[], data: MinistersData, year: number, dates: () => Promise<DataDates | null>,
  context: ViewContext): DrillSpec {
  const { text } = context;
  const newest = year === Math.max(...data.bills.map((b) => b.year));
  return {
    title: text(key('drill.title')),
    what: text(key('drill.what')),
    load: async (bar) => {
      const row = shown[bar.index];
      if (!row) return { items: [], why: text('dashboardFramework.drill.emptyWhy') };
      return drillItems(data.people, row.ministry, year, newest, await dates(), context);
    },
    link: { text: text(key('drill.link')), href: MINISTERS_SOURCES.people.path },
  };
}

function summaryOf(rows: readonly MinistryYear[], total: number, year: number, context: ViewContext): string {
  const { text } = context;
  const [top, second] = rows;
  const count = (value: number): string => show(context, value, 'count');
  if (!second) {
    return [text(key('summary.only'), { ministry: ministryLong(top!.ministry, text), year, count: count(top!.bills) }),
      text(key('summary.pick'))].join(' ');
  }
  return [
    text(key('summary.top'), {
      ministry: ministryLong(top!.ministry, text), year, count: count(top!.bills), total: count(total),
      second: ministryShort(second.ministry, text), secondCount: count(second.bills),
    }),
    togetherText(top!.bills + second.bills, total, 'summary', context),
    text(key('summary.pick')),
  ].join(' ');
}

/** "half" when the share of the top two rounds to within a point of 50 %, else the whole percent. */
function togetherText(together: number, total: number, part: 'summary' | 'finding', context: ViewContext, values: Readonly<Record<string, string | number>> = {}): string {
  const share = total > 0 ? (together / total) * 100 : 0;
  return Math.abs(share - 50) <= HALF_WITHIN
    ? context.text(key(`${part}.half`), values)
    : context.text(key(`${part}.share`), { ...values, share: show(context, Math.round(share), 'percent') });
}

function findingOf(rows: readonly MinistryYear[], total: number, year: number, context: ViewContext): string {
  const { text } = context;
  const [top, second] = rows;
  if (!second) return text(key('finding.only'), { first: ministryShort(top!.ministry, text), year });
  return togetherText(top!.bills + second.bills, total, 'finding', context,
    { first: ministryShort(top!.ministry, text), second: ministryShort(second.ministry, text), year });
}

function figuresOf(rows: readonly MinistryYear[], total: number, year: number, data: MinistersData, context: ViewContext): Figure[] {
  const { text } = context;
  const [top, second] = rows;
  return [
    { key: 'total', label: text(key('figure.total'), { year }), value: total, unit: 'count', previous: null },
    { key: 'top', label: text(key('figure.top'), { ministry: ministryLong(top!.ministry, text) }), value: top!.bills, unit: 'count', previous: null },
    second
      ? { key: 'second', label: text(key('figure.second'), { ministry: ministryLong(second.ministry, text) }), value: second.bills, unit: 'count', previous: null }
      : { key: 'second', label: text(key('figure.secondNone')), value: null, unit: 'count', previous: null, reason: key('na.oneMinistry') },
    { key: 'ministers', label: text(key('figure.ministers')), value: currentMinisters(data.people).length, unit: 'count', previous: null },
  ];
}

function tableOf(rows: readonly MinistryYear[], total: number, year: number, text: Translate): TableSpec {
  return {
    caption: text(key('table.caption'), { year }),
    columns: [text('dashboardFramework.labels.ministry'), text('dashboardFramework.labels.bills'), text(key('table.share'))],
    rows: rows.map((r) => [ministryShort(r.ministry, text), r.bills, oneDecimal(r.share ?? (total > 0 ? (r.bills / total) * 100 : 0))]),
    columnUnits: [null, 'count', 'percent'],
  };
}

function build(data: MinistersData, periodId: string, context: ViewContext, dates: () => Promise<DataDates | null>): ViewResult | EmptyResult {
  const year = Number(periodId);
  const rows = ministriesOf(data.bills, year);
  if (rows.length === 0) return { empty: true };
  const { text } = context;
  const total = rows.reduce((sum, r) => sum + r.bills, 0);
  return {
    finding: findingOf(rows, total, year, context),
    summary: summaryOf(rows, total, year, context),
    figures: figuresOf(rows, total, year, data, context),
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels: rows.map((r) => ministryShort(r.ministry, text)),
      series: [{ label: String(year), data: rows.map((r) => r.bills) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.ministry'),
    },
    drill: drillOf(rows, data, year, dates, context),
    explainer: [text(key('note'), { year }), text(key('source'))].join(' '),
    table: tableOf(rows, total, year, text),
  };
}

function prepare(tables: LoadedTables): MinistersData {
  return { bills: parseMinistersBills(tables.bills ?? []), people: parseMinistersPeople(tables.people ?? []) };
}

/** The Ministers main view, with `loadDates` for the drill-down's date (the framework's loader by default). */
export function createMinistersView(loadDates: LoadMinistersDates = () => loadDataDates()): DashboardView<MinistersData> {
  const dates = datesLoader(loadDates);
  return {
    id: ID,
    slug: 'ministers',
    sources: { bills: MINISTERS_SOURCES.bills, people: MINISTERS_SOURCES.people },
    prepare,
    periods: (data) => newestFirst(data.bills.map((b) => b.year)),
    defaultPeriod: (options) => options[0]?.id,
    periodLabel: 'dashboardFramework.labels.year',
    build: (data, periodId, context) => build(data, periodId, context, dates),
  };
}

/** The Ministers dashboard's main view. */
export const ministersView: DashboardView<MinistersData> = createMinistersView();
