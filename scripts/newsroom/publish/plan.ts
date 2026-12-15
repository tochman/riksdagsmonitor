/**
 * @module scripts/newsroom/publish/plan
 * @description What a run publishes (US-0207, U5: BR1.1, NFR4.7). The first
 * step of the job makes the plan and prepares its articles; the second step,
 * which holds the token, reads the plan file through its own guard and does
 * not trust that the first one wrote it.
 */

import fs from 'node:fs';
import path from 'node:path';

import {
  ARTICLE_TYPES,
  MAX_DETAIL_CHARS,
  isPublishedFile,
  readArticleOutcomes,
  type ArticleOutcome,
  type ArticleType,
} from '../analyse/outcome.js';
import { isRecord } from '../bundle/guards.js';
import type { RunLogRecord } from '../shared/types.js';
import { PublishError } from './report.js';

/** The plan's file name in the run folder. */
export const PLAN_FILE = 'publish-plan.json';

/** Why a ready article is not published. */
const LEFT_OUT_REASONS = ['files-invalid', 'assembly-differs', 'render-failed', 'page-check-failed'] as const;
export type LeftOutReason = (typeof LEFT_OUT_REASONS)[number];

/** What stood in the article's place before. */
const REPLACED = ['nothing', 'published-article', 'open-pull-request'] as const;
export type Replaced = (typeof REPLACED)[number];

/** An article that analyse finished. */
export interface ReadyArticle {
  articleId: string;
  documentType: ArticleType;
  /** The files to publish, and nothing else. */
  files: readonly string[];
}

/** A ready article after the first step. Its folder and pages follow from the date and the type (`paths.ts`). */
export interface PublishArticle extends ReadyArticle {
  replaces: Replaced;
  status: 'prepared' | 'left-out';
  /** Present exactly when left out. */
  leftOutReason?: LeftOutReason;
  detail?: string;
}

/** What the first step hands to the second. */
export interface PublishPlan {
  planVersion: 1;
  runId: string;
  runDate: string;
  articles: PublishArticle[];
}

/**
 * The run date, when it is a real day. Every path, the branch and every
 * address is built from it, so nothing else may pass.
 */
export function readRunDate(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const time = Date.parse(`${value}T00:00:00Z`);
    if (!Number.isNaN(time) && new Date(time).toISOString().startsWith(value)) return value;
  }
  throw new PublishError('run-date');
}

/** True for the number GitHub gives a run; it stands in the marks of the pull request's text. */
export function isRunId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,20}$/.test(value);
}

/** The articles to publish, in the order of the run log. */
export function readyArticles(record: Pick<RunLogRecord, 'articles'>): ReadyArticle[] {
  let outcomes: ArticleOutcome[];
  try {
    outcomes = readArticleOutcomes(record);
  } catch (error) {
    throw new PublishError('run-log', error instanceof Error ? error.message : '');
  }
  const ready = outcomes.filter(({ status }) => status === 'ready');
  const twice = ready.find(({ documentType }, index) => ready.findIndex((other) => other.documentType === documentType) !== index);
  if (twice !== undefined) throw new PublishError('run-log', `${twice.documentType} is ready twice`);
  return ready.map(({ articleId, documentType, files = [] }) => ({ articleId, documentType, files }));
}

function isOneOf(list: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && list.includes(value);
}

function isPublishArticle(value: unknown): value is PublishArticle {
  return isRecord(value)
    && isOneOf(ARTICLE_TYPES, value.documentType)
    && typeof value.articleId === 'string' && value.articleId !== ''
    && Array.isArray(value.files) && value.files.every(isPublishedFile)
    && isOneOf(REPLACED, value.replaces)
    && (value.status === 'left-out' ? isOneOf(LEFT_OUT_REASONS, value.leftOutReason) : value.status === 'prepared' && value.leftOutReason === undefined)
    && (value.detail === undefined || (typeof value.detail === 'string' && value.detail.length <= MAX_DETAIL_CHARS));
}

/** True for a complete plan with at most one article of each type. */
export function isPublishPlan(value: unknown): value is PublishPlan {
  if (!isRecord(value) || value.planVersion !== 1 || !isRunId(value.runId) || !Array.isArray(value.articles)) return false;
  try {
    readRunDate(value.runDate);
  } catch {
    return false;
  }
  return value.articles.length > 0
    && value.articles.every(isPublishArticle)
    && new Set(value.articles.map(({ documentType }) => documentType)).size === value.articles.length;
}

/** Writes the plan into the run folder. */
export function writePlan(runDir: string, plan: PublishPlan): void {
  fs.writeFileSync(path.join(runDir, PLAN_FILE), `${JSON.stringify(plan, null, 2)}\n`);
}

/** Reads the plan back and checks all of it. */
export function readPlan(runDir: string): PublishPlan {
  let value: unknown;
  try {
    value = JSON.parse(fs.readFileSync(path.join(runDir, PLAN_FILE), 'utf8')) as unknown;
  } catch {
    throw new PublishError('plan-file');
  }
  if (!isPublishPlan(value)) throw new PublishError('plan-file');
  return value;
}
