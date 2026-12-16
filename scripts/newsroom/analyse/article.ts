/**
 * @module scripts/newsroom/analyse/article
 * @description One article, from the specialists to the Swedish version
 * (US-0207, U4: BR1.7, BR2.5, BR4.6, NFR1.4, NFR3.1 to NFR3.5). The steps are
 * written out one by one, so that the number of calls can be read: one per
 * role, one writer call, at most one repair, U3's own one or two, and one per
 * reviewer (US-0209). Every end is an outcome; an exception is a file error or a fault in the code.
 */

import path from 'node:path';

import { EVIDENCE_FILE } from '../../article-feed/evidence.js';
import type { CallResult, ClaudeGateway, ClaudeRequest } from '../claude/gateway.js';
import type { Reviewer } from '../review/outcome.js';
import { reviewArticle } from '../review/review.js';
import { redact } from '../run-log/redact.js';
import type { Outcome } from '../shared/types.js';
import { translateArticle } from '../translate/translator.js';
import { mismatchLines, type TranslationResult } from '../translate/types.js';
import { articleFolder, articleFolderName, handoffFile, listPublished, writeFile, type FileOps } from './files.js';
import { checkAttempt, type CheckedAttempt } from './gate.js';
import { articleEvidence, type Handoff } from './handoff.js';
import {
  MAX_TITLE_CHARS,
  outcomeText,
  type ArticleOutcome,
  type DropReason,
  type RoleId,
  type SpecialistOutcome,
  type TranslationSummary,
} from './outcome.js';
import { originalQuotations } from './originals.js';
import { articleParts } from './parts.js';
import { writerDocuments, type PlannedArticle } from './plan.js';
import { runSpecialist, type SpecialistResult } from './specialist.js';
import { buildRepairRequest, buildWriterRequest, writerGiven, type FirstAttempt, type WriterInput } from './writer.js';

/** An article rests on at least this many specialists. */
const MIN_ANSWERED = 3;

/** After these the gateway refuses every later call of the run, so no second one is tried. */
const FINAL_OUTCOMES: ReadonlySet<Outcome> = new Set<Outcome>(['refused-by-budget', 'monthly-limit', 'out-of-time']);

/** The ends of a call that stop the run. */
const STOPPING: readonly Outcome[] = ['monthly-limit', 'out-of-time'];

/** What the article flow needs. */
export interface ArticleDeps {
  gateway: Pick<ClaudeGateway, 'callClaude'>;
  runDir: string;
  guides: ReadonlyMap<RoleId, string>;
  reviewGuides: ReadonlyMap<Reviewer, string>;
  bannedPhrases: readonly string[];
  /** Where the published articles are. */
  repoRoot?: string;
  ops?: FileOps;
}

/** Asks all specialists at once, and waits for every one of them also when one throws. */
async function askSpecialists(article: PlannedArticle, { gateway, guides }: ArticleDeps): Promise<SpecialistResult[]> {
  const settled = await Promise.allSettled(article.roles.map((role) => runSpecialist(role, guides.get(role.roleId) ?? '', article, gateway)));
  return settled.map((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });
}

/** Why there are too few specialists, or undefined when there are enough (BR1.7). */
function tooFew(specialists: readonly SpecialistOutcome[], electionMode: boolean): string | undefined {
  const answered = specialists.filter(({ status }) => status === 'answered').map(({ roleId }) => roleId);
  const needed: readonly RoleId[] = electionMode ? ['documents', 'election'] : ['documents'];
  const missing = needed.find((roleId) => !answered.includes(roleId));
  if (answered.length >= MIN_ANSWERED && missing === undefined) return undefined;
  const stop = specialists.find(({ detail }) => (STOPPING as readonly (string | undefined)[]).includes(detail));
  if (stop?.detail !== undefined) return stop.detail;
  return answered.length < MIN_ANSWERED
    ? `${answered.length} of ${specialists.length} specialists answered`
    : `the ${missing} specialist gave no answer`;
}

function translationSummary(result: TranslationResult): TranslationSummary {
  if (result.ok) return { ok: true, attempts: result.attempts };
  return {
    ok: false,
    attempts: result.attempts,
    reason: result.reason,
    ...(result.reason === 'call-failed' ? { callOutcome: result.callOutcome } : {}),
    ...(result.reason === 'check-failed' ? { mismatches: mismatchLines(result).map((line) => outcomeText(line)) } : {}),
  };
}

/** Makes one article, or says why there is none. */
export async function produceArticle(article: PlannedArticle, deps: ArticleDeps): Promise<ArticleOutcome> {
  const { gateway, runDir, bannedPhrases, repoRoot, ops } = deps;
  const { articleId, documentType, runDate, electionMode } = article;
  const outcome: ArticleOutcome = { articleId, documentType, status: 'dropped', specialists: [], gate: [] };
  const drop = (reason: DropReason, detail: string): ArticleOutcome => ({ ...outcome, reason, detail: outcomeText(detail) });

  const specialists = await askSpecialists(article, deps);
  outcome.specialists = specialists.map((result) => result.outcome);
  const handoffs = specialists.flatMap(({ handoff }) => (handoff === undefined ? [] : [handoff]));
  for (const handoff of handoffs) writeFile(handoffFile(runDir, documentType, handoff.roleId), `${JSON.stringify(handoff, null, 2)}\n`, ops);
  const shortage = tooFew(outcome.specialists, electionMode);
  if (shortage !== undefined) return drop('too-few-specialists', shortage);

  const documents = writerDocuments(article.documents);
  const parts = articleParts({ electionMode, dokIds: documents.map(({ dokId }) => dokId) });
  const materialChars = article.documents.reduce((sum, { summary, fullTextExcerpt = '' }) => sum + Math.max(summary.length, fullTextExcerpt.length), 0);
  const input: WriterInput = { documentType, runDate, documents, parts, handoffs, materialChars, bannedPhrases };
  const given = writerGiven(input);
  const write = (kind: 'writer' | 'writer-repair', request: ClaudeRequest): Promise<CallResult> => gateway.callClaude(kind, 'writer', articleId, request);
  const check = async (attempt: 1 | 2, reply: string): Promise<CheckedAttempt> => {
    const checked = await checkAttempt({ attempt, reply, parts, given, runDir, runDate, documentType }, { repoRoot, ops });
    outcome.gate.push(checked.result);
    if (checked.article !== undefined) {
      const title = outcomeText(checked.article.title, MAX_TITLE_CHARS);
      if (title !== '') outcome.title = title;
      outcome.words = checked.article.words;
    }
    return checked;
  };

  const first = await write('writer', buildWriterRequest(input));
  let failed: FirstAttempt;
  if (first.ok) {
    const checked = await check(1, first.text);
    if (checked.result.passed) return translate(checked, { article, handoffs, deps, outcome, drop });
    failed = { reply: first.text, files: checked.files, gate: checked.result };
  } else {
    if (FINAL_OUTCOMES.has(first.outcome)) return drop('writer-failed', first.outcome);
    failed = { callOutcome: first.outcome };
  }

  const second = await write('writer-repair', buildRepairRequest(input, failed));
  if (!second.ok) return drop('writer-failed', second.outcome);
  const checked = await check(2, second.text);
  if (checked.result.passed) return translate(checked, { article, handoffs, deps, outcome, drop });
  const count = checked.result.failures.length + checked.result.leftOut;
  return drop('gate-failed', `${count} ${count === 1 ? 'failure' : 'failures'} after the repair`);
}

/** What the last step takes from the steps before it. */
interface Finishing {
  article: PlannedArticle;
  handoffs: readonly Handoff[];
  deps: ArticleDeps;
  outcome: ArticleOutcome;
  drop: (reason: DropReason, detail: string) => ArticleOutcome;
}

/** Has the accepted article translated, saves its evidence (US-0210) and has it reviewed (US-0209); only then is it ready (BR4.6). */
async function translate({ files, article: assembled }: CheckedAttempt, { article, handoffs, deps, outcome, drop }: Finishing): Promise<ArticleOutcome> {
  if (assembled === undefined) throw new Error('an article passed the gate without being assembled');
  const { markdown, title, description } = assembled;
  const folder = articleFolder(deps.runDir, article.documentType);
  const originals = originalQuotations(markdown, article.documents, handoffs);
  const translated = await translateArticle({ articleId: article.articleId, folder, title, description, markdown, originals }, { gateway: deps.gateway });
  outcome.translation = translationSummary(translated);
  if (!translated.ok) return drop('translation-failed', translated.reason === 'call-failed' ? translated.callOutcome : translated.reason);
  writeFile(path.join(folder, EVIDENCE_FILE), `${JSON.stringify(redact(articleEvidence(article, handoffs)), null, 2)}\n`, deps.ops);
  // The last calls, so that a lack of money or time costs a review and never the article.
  const { gateway, runDir, reviewGuides, ops } = deps;
  const reviews = await reviewArticle({ article, handoffs, title, markdown }, { gateway, runDir, guides: reviewGuides, ops });
  return {
    ...outcome,
    status: 'ready',
    folder: articleFolderName(article.documentType),
    files: listPublished(folder, [...files.keys()], deps.ops),
    reviews,
  };
}
