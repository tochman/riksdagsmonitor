/**
 * @module lighthouse-batch/result
 * @description The Lighthouse result record, the results/baseline file
 * schema, the comparison against the baseline, and the page-kind table of
 * US2.1 AC2.1.1 (US-0405 U9, US2.3, NFR1, components.md `LighthouseResult`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** The score every page must reach (NFR1). */
export const SCORE_TARGET = 90;

/** The 16 page kinds of AC2.1.1, in the order the acceptance criterion names them. */
export const PAGE_KINDS = [
  'homepage',
  'news-list',
  'article',
  'older-article',
  'dashboard-hub',
  'dashboard',
  'politician-dashboard',
  'political-intelligence',
  'sitemap',
  'learn',
  'subscribe',
  'sign-in',
  'account',
  'members',
  'privacy',
  'open-data',
] as const;

export type PageKind = (typeof PAGE_KINDS)[number];
export type PageKindOrOther = PageKind | 'other';

/** The two Lighthouse categories the batch measures. */
export const CATEGORIES = ['performance', 'accessibility'] as const;
export type Category = (typeof CATEGORIES)[number];

/** The part of a Lighthouse report (LHR) the batch reads. */
export interface LighthouseReport {
  requestedUrl?: string;
  finalDisplayedUrl?: string;
  lighthouseVersion?: string;
  categories?: Record<string, { score: number | null } | undefined>;
}

/** One measured page (components.md `LighthouseResult`). */
export interface LighthouseResult {
  readonly pageUrl: string;
  readonly pageKind: PageKindOrOther;
  readonly performance: number;
  readonly accessibility: number;
  /** The id of the run that measured it. */
  readonly run: string;
}

/** A page that could not be measured, with the reason. */
export interface FailedPage {
  readonly pageUrl: string;
  readonly pageKind: PageKindOrOther;
  readonly error: string;
  readonly run: string;
}

/** What a run measured and with which tools. */
export interface LighthouseRunInfo {
  readonly id: string;
  readonly commit: string;
  readonly measuredAt: string;
  readonly lighthouseVersion: string;
  readonly formFactor: 'mobile';
  readonly mode: 'sample' | 'all';
}

/** The results file (`builds/lighthouse/results.json`) and the baseline file share this schema. */
export interface LighthouseFile {
  readonly schemaVersion: 1;
  readonly kind: 'results' | 'baseline';
  readonly run: LighthouseRunInfo;
  readonly results: readonly LighthouseResult[];
  readonly failed: readonly FailedPage[];
}

/** A page in a comparison list, with its baseline scores when it has them. */
export interface ComparedPage {
  readonly pageUrl: string;
  readonly pageKind: PageKindOrOther;
  readonly performance: number;
  readonly accessibility: number;
  readonly baseline?: { readonly performance: number; readonly accessibility: number };
}

export interface Comparison {
  /** Pages with either score below 90, lowest first. */
  readonly below90: readonly ComparedPage[];
  /** Pages whose performance or accessibility fell below their baseline score, lowest first. */
  readonly dropped: readonly ComparedPage[];
  /** Pages the baseline does not have. */
  readonly newPages: readonly ComparedPage[];
}

const SINGLE_FILE_KINDS: Readonly<Record<string, PageKind>> = {
  'index.html': 'homepage',
  'news/index.html': 'news-list',
  'dashboard/index.html': 'dashboard-hub',
  'politician-dashboard.html': 'politician-dashboard',
  'subscribe/index.html': 'subscribe',
  'sign-in/index.html': 'sign-in',
  'account/index.html': 'account',
  'open-data/index.html': 'open-data',
};

/** Root pages kept as static English and Swedish copies (`<name>.html`, `<name>_sv.html`). */
const ROOT_PAIRS: Readonly<Record<string, PageKind>> = {
  privacy: 'privacy',
  sitemap: 'sitemap',
  'political-intelligence': 'political-intelligence',
};

/** The page kinds whose Swedish copy (`<name>_sv.html`) is a static page of its own. */
export const STATIC_EN_SV_KINDS: ReadonlySet<PageKindOrOther> = new Set(Object.values(ROOT_PAIRS));

/**
 * The page kind of a built page, from its path relative to the site root
 * (a leading `/` is ignored). `olderNews` holds the news pages that are
 * older articles (`tests/design-foundation/older-news-baseline.json`).
 */
export function pageKindOf(relPath: string, olderNews: ReadonlySet<string> = new Set()): PageKindOrOther {
  const rel = relPath.replace(/^\/+/, '');
  const single = SINGLE_FILE_KINDS[rel];
  if (single) return single;
  const rootPair = /^([a-z-]+?)(?:_sv)?\.html$/.exec(rel);
  if (rootPair?.[1] && ROOT_PAIRS[rootPair[1]]) return ROOT_PAIRS[rootPair[1]] ?? 'other';
  // Articles, including the two older ones kept as folder pages (news/<slug>/index.html).
  if (/^news\/(?:[^/]+\.html|[^/]+\/index(?:_[a-z]{2})?\.html)$/.test(rel)) return olderNews.has(rel) ? 'older-article' : 'article';
  if (/^dashboards\/[^/]+\.html$/.test(rel)) return 'dashboard';
  if (/^learn\/[^/]+\.html$/.test(rel)) return 'learn';
  if (/^members\/(?:[^/]+\/)?index\.html$/.test(rel)) return 'members';
  return 'other';
}

/** The page path of a report's requested URL (`/privacy.html`). */
function pagePathOf(report: LighthouseReport): string {
  const url = report.requestedUrl ?? report.finalDisplayedUrl;
  if (!url) throw new Error('Lighthouse report has no requestedUrl');
  return new URL(url).pathname;
}

/** Map a Lighthouse report to a result; a missing category or score throws, naming the page. */
export function toLighthouseResult(
  report: LighthouseReport,
  context: { readonly pageKind: PageKindOrOther; readonly run: string },
): LighthouseResult {
  const pageUrl = pagePathOf(report);
  const score = (category: Category): number => {
    const value = report.categories?.[category]?.score;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Lighthouse report for ${pageUrl} has no ${category} score`);
    }
    return Math.round(value * 100);
  };
  return { pageUrl, pageKind: context.pageKind, performance: score('performance'), accessibility: score('accessibility'), run: context.run };
}

const lowest = (page: ComparedPage): number => Math.min(page.performance, page.accessibility);
const byScore = (a: ComparedPage, b: ComparedPage): number => lowest(a) - lowest(b) || a.pageUrl.localeCompare(b.pageUrl);

/** Compare a run with the baseline (or with none): pages below 90, pages that dropped, new pages. */
export function compareToBaseline(results: readonly LighthouseResult[], baseline: readonly LighthouseResult[] | null): Comparison {
  const before = new Map((baseline ?? []).map((b) => [b.pageUrl, b]));
  const pages: ComparedPage[] = results.map((r) => {
    const b = before.get(r.pageUrl);
    const page: ComparedPage = { pageUrl: r.pageUrl, pageKind: r.pageKind, performance: r.performance, accessibility: r.accessibility };
    return b ? { ...page, baseline: { performance: b.performance, accessibility: b.accessibility } } : page;
  });
  const isDrop = (p: ComparedPage): boolean =>
    p.baseline !== undefined && (p.performance < p.baseline.performance || p.accessibility < p.baseline.accessibility);
  return {
    below90: pages.filter((p) => lowest(p) < SCORE_TARGET).sort(byScore),
    dropped: pages.filter(isDrop).sort(byScore),
    newPages: pages.filter((p) => p.baseline === undefined).sort(byScore),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isScore = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100;
const isKind = (v: unknown): v is PageKindOrOther => v === 'other' || (PAGE_KINDS as readonly unknown[]).includes(v);

function isResult(v: unknown): v is LighthouseResult {
  return isRecord(v) && isString(v.pageUrl) && isKind(v.pageKind) && isScore(v.performance) && isScore(v.accessibility) && isString(v.run);
}

function isFailed(v: unknown): v is FailedPage {
  return isRecord(v) && isString(v.pageUrl) && isKind(v.pageKind) && typeof v.error === 'string' && isString(v.run);
}

function isRunInfo(v: unknown): v is LighthouseRunInfo {
  return (
    isRecord(v) &&
    isString(v.id) &&
    isString(v.commit) &&
    isString(v.measuredAt) &&
    isString(v.lighthouseVersion) &&
    v.formFactor === 'mobile' &&
    (v.mode === 'sample' || v.mode === 'all')
  );
}

/** Type guard for the shared results/baseline file schema. */
export function isLighthouseFile(v: unknown): v is LighthouseFile {
  return (
    isRecord(v) &&
    v.schemaVersion === 1 &&
    (v.kind === 'results' || v.kind === 'baseline') &&
    isRunInfo(v.run) &&
    Array.isArray(v.results) &&
    v.results.every(isResult) &&
    Array.isArray(v.failed) &&
    v.failed.every(isFailed)
  );
}
