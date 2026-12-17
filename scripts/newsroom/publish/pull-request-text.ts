/**
 * @module scripts/newsroom/publish/pull-request-text
 * @description The pull request's title and text, and the job summary
 * (US-0207, U5: BR4.1 to BR4.3). Pure functions. Titles, reasons and file
 * names may come from outside, so they go through `markdownCell`: in a code
 * span an `@name` notifies nobody and a section mark is no line of its own.
 * The text of an existing pull request is searched for the section marks and
 * for nothing else.
 */

import { readArticleOutcomes, type ArticleOutcome, type ArticleType } from '../analyse/outcome.js';
import { markdownCell } from '../analyse/summary.js';
import { readCollectReport } from '../bundle/collect-report.js';
import { REVIEWERS, REVIEWER_NAMES, REVIEW_GRADES, type FindingAnswer, type ReviewGrade, type ReviewOutcome } from '../review/outcome.js';
import { deriveTotals } from '../run-log/run-log.js';
import type { CostTotal, RunLogRecord } from '../shared/types.js';
import { oneLine } from '../translate/types.js';
import type { KeptArticles } from './git.js';
import type { PublishArticle, PublishPlan } from './plan.js';
import { errorText, type PublishReport } from './report.js';

/** GitHub refuses a text over 65,536 characters. */
export const MAX_BODY_CHARS = 60_000;

/** How a run's section is made shorter. An A finding is never left out (US-0209: FR4.6). */
export interface Shortening {
  /** The grades of the findings that are shown; all when absent. */
  grades?: readonly ReviewGrade[];
  /** The longest text from outside. */
  maxDetail?: number;
}

/** How a section that is too long is made shorter, one step after the other. */
const SHORTENINGS: readonly Shortening[] = [
  { grades: ['A', 'B'] }, { grades: ['A'] }, { grades: ['A'], maxDetail: 160 }, { grades: ['A'], maxDetail: 60 },
];

/** The most files named that are on the branch and were not taken. */
const MAX_FILES_NAMED = 20;

const EMPTY = '–';

/** What a run's section is made from. */
export interface RunFacts {
  record: Readonly<RunLogRecord>;
  /** Missing when the job ended before it had one. */
  plan?: PublishPlan;
  /** What became of the articles the pull request already had. */
  changes?: KeptArticles;
  /** `owner/name`, for the link to the run. */
  repository?: string;
  /** Present when the reviews ask for a draft: whether GitHub has the pull request as one, or refused. */
  draft?: 'asked' | 'refused';
}

const dollars = (micros: number): string => `$${(micros / 1_000_000).toFixed(2)}`;
const count = (value: number): string => value.toLocaleString('en-US');

/** The title holds the date and the number of articles, and no text from outside. */
export function pullRequestTitle(date: string, articles: number): string {
  return `Newsroom ${date}: ${articles} ${articles === 1 ? 'article' : 'articles'}`;
}

function statusCells(outcome: ArticleOutcome, article: PublishArticle | undefined): [status: string, reason: string] {
  if (article?.status === 'left-out') return ['left out', article.leftOutReason ?? EMPTY];
  return [outcome.status, outcome.reason ?? EMPTY];
}

function replacedText(article: PublishArticle | undefined, changes: KeptArticles | undefined): string {
  if (article?.status !== 'prepared') return EMPTY;
  if (changes?.replaced.includes(article.documentType) === true) return 'replaces the one in this pull request';
  return article.replaces === 'nothing' ? EMPTY : 'replaces the published article';
}

function articleTable(outcomes: readonly ArticleOutcome[], { record, plan, changes }: RunFacts): string[] {
  const rows = outcomes.map((outcome) => {
    const { articleId, documentType, title, specialists, gate } = outcome;
    const article = plan?.articles.find((item) => item.articleId === articleId);
    const micros = record.callRecords.filter((call) => call.articleId === articleId).reduce((sum, call) => sum + call.costMicros, 0);
    const answered = specialists.filter(({ status }) => status === 'answered').length;
    const cells = [
      documentType,
      markdownCell(title ?? ''),
      ...statusCells(outcome, article),
      specialists.length === 0 ? EMPTY : `${answered} of ${specialists.length}`,
      String(gate.at(-1)?.attempt ?? EMPTY),
      dollars(micros),
      replacedText(article, changes),
    ];
    return `| ${cells.join(' | ')} |`;
  });
  return ['| Type | Title | Status | Reason | Specialists | Attempts | Cost | Before |', '|---|---|---|---|---|---|---|---|', ...rows];
}

/** A text from outside as a code span, cut to the length that is asked for. */
const cell = (text: string, maxDetail: number | undefined): string => markdownCell(maxDetail === undefined ? text : oneLine(text, maxDetail));

/** One line per article that is not published and per specialist that did not answer. */
function problemList(outcomes: readonly ArticleOutcome[], plan: PublishPlan | undefined, maxDetail: number | undefined): string[] {
  const line = (name: string, reason: string, detail: string | undefined): string => (
    `- ${name}: ${reason}${detail === undefined ? '' : `: ${cell(detail, maxDetail)}`}`
  );
  return outcomes.flatMap((outcome) => {
    const { articleId, documentType, status, reason, detail, specialists } = outcome;
    const article = plan?.articles.find((item) => item.articleId === articleId);
    const lines: string[] = [];
    if (status !== 'ready') lines.push(line(documentType, reason ?? status, detail));
    else if (article?.status === 'left-out') lines.push(line(documentType, article.leftOutReason ?? 'left out', article.detail));
    for (const { roleId, failure, detail: why } of specialists) {
      if (failure !== undefined) lines.push(line(`${documentType}, ${roleId}`, failure, why));
    }
    return lines;
  });
}

/** Which reviewers have no findings. A missing review is never one of them. */
function withoutFindings(reviews: readonly ReviewOutcome[]): string[] {
  const clean = reviews.filter((review) => review.status === 'reported' && review.findings.length === 0);
  if (clean.length === REVIEWERS.length) return ['Both reviews are complete and have no findings.', ''];
  return clean.flatMap(({ reviewer }) => [`The ${REVIEWER_NAMES[reviewer]} has no findings.`, '']);
}

const ANSWER_TEXT: Readonly<Record<FindingAnswer['decision'], string>> = { corrected: 'corrected', rejected: 'rejected', open: '**not corrected**' };

/** What the writer did about a finding, and why. */
function answerCell(answer: FindingAnswer | undefined, maxDetail: number | undefined): string {
  return answer === undefined ? EMPTY : `${ANSWER_TEXT[answer.decision]}: ${cell(answer.reason, maxDetail)}`;
}

/** The reviews of one article: what is missing, what the cold reader understood, and the findings by grade (FR4.1 to FR4.3). */
function articleReviews(documentType: ArticleType, reviews: readonly ReviewOutcome[], { grades = REVIEW_GRADES, maxDetail }: Shortening): string[] {
  const rows = grades.flatMap((grade) => reviews.flatMap(({ reviewer, findings }) => findings
    .filter((finding) => finding.grade === grade)
    .map(({ kind, quote, quoteFound, explanation, answer }) => {
      const passage = `${cell(quote, maxDetail)}${quote === '' || quoteFound ? '' : ' (not in the article)'}`;
      return `| ${grade} | ${kind.replaceAll('-', ' ')} | ${REVIEWER_NAMES[reviewer]} | ${passage} | ${cell(explanation, maxDetail)} | ${answerCell(answer, maxDetail)} |`;
    })));
  const hidden = REVIEW_GRADES
    .map((grade) => ({ grade, left: reviews.reduce((sum, { findings, leftOut }) => (
      sum + leftOut[grade] + (grades.includes(grade) ? 0 : findings.filter((finding) => finding.grade === grade).length)
    ), 0) }))
    .filter(({ left }) => left > 0);
  return [
    ...reviews.flatMap(({ reviewer, status, detail = '' }) => (
      status === 'missing' ? [`**The review of the ${REVIEWER_NAMES[reviewer]} is missing:** ${cell(detail, maxDetail)}`, ''] : []
    )),
    ...reviews.flatMap(({ understood }) => (understood === undefined ? [] : [`What the cold reader understood: ${cell(understood, maxDetail)}`, ''])),
    ...withoutFindings(reviews),
    ...(rows.length === 0 ? [] : ['| Grade | Kind | Reviewer | Passage | Explanation | Writer |', '|---|---|---|---|---|---|', ...rows, '']),
    ...(hidden.length === 0 ? [] : [
      `Not shown here: ${hidden.map(({ grade, left }) => `${left} ${grade}`).join(', ')}. Every finding is in \`reviews/${documentType}/\` among the files of the run, which GitHub keeps for 90 days.`,
      '',
    ]),
  ];
}

/** The reviews of every article that was finished (US-0209). */
function reviewLines(outcomes: readonly ArticleOutcome[], plan: PublishPlan | undefined, shorten: Shortening): string[] {
  const reviewed = outcomes.flatMap(({ articleId, documentType, reviews }) => (reviews === undefined ? [] : [{ articleId, documentType, reviews }]));
  if (reviewed.length === 0) return [];
  return [
    '**Reviews**',
    '',
    'Two AI reviewers that did not write the articles read them. Their findings are about the text as the run wrote it, before any correction. A: blocks publishing. B: should be corrected. C: could be better.',
    '',
    'The writer then answered each A and B finding once. Corrected: the passage was changed after the review, and no reviewer has read the new text. Rejected: the writer kept the passage, for the reason it gives. Check both. An A finding still waits for your decision, whatever the writer answered.',
    '',
    ...reviewed.flatMap(({ articleId, documentType, reviews }) => {
      const leftOut = plan?.articles.some((article) => article.articleId === articleId && article.status === 'left-out') === true;
      return [`#### Review of ${documentType}${leftOut ? ', which is not in this pull request' : ''}`, '', ...articleReviews(documentType, reviews, shorten)];
    }),
  ];
}

/** Stands in a run's section as long as GitHub has not made the pull request the draft that the run asked for (FR5.5). */
export const DRAFT_REFUSED = '**GitHub refused to make this pull request a draft. Do not merge it before you have read the A findings and the missing reviews below.**';

const DRAFT_LINES = {
  asked: 'This run asked for a draft, because an article below has an A finding or a review is missing. Nobody but you marks it as ready.',
  refused: DRAFT_REFUSED,
} as const;

function costTable(record: Readonly<RunLogRecord>): string[] {
  const { byAgent, run } = deriveTotals(record.callRecords);
  const row = (name: string, { calls, inputTokens, outputTokens, costMicros }: CostTotal): string => (
    `| ${name} | ${count(calls)} | ${count(inputTokens)} | ${count(outputTokens)} | ${dollars(costMicros)} |`
  );
  return [
    '| Agent | Calls | Tokens in | Tokens out | Cost |',
    '|---|---|---|---|---|',
    ...Object.entries(byAgent).map(([agent, total]) => row(markdownCell(agent), total)),
    row('**Total**', run),
  ];
}

function collectedLines(record: Readonly<RunLogRecord>): string[] {
  const report = readCollectReport(record);
  if (report === undefined) return [];
  const { window, types, failedSources, electionMode, dateFilterIgnored } = report;
  return [
    '**What was collected**',
    '',
    ...(window === null ? [] : [`- Documents from ${window.start} to ${window.end}`]),
    ...types.map(({ documentType, includedCount, foundCount, truncated }) => (
      `- ${documentType}: ${includedCount} of ${foundCount} documents read${truncated ? ', and there may be more' : ''}`
    )),
    ...(failedSources.length === 0 ? [] : [`- Sources that failed: ${failedSources.join(', ')}`]),
    ...(dateFilterIgnored ? ['- The source gave documents from other days too; they were left out'] : []),
    ...(electionMode ? ['- Election data was collected'] : []),
    '',
  ];
}

const list = (types: readonly ArticleType[]): string => types.join(', ');

function changeLines({ kept, removed, notTaken }: KeptArticles): string[] {
  const named = notTaken.slice(0, MAX_FILES_NAMED).map((file) => markdownCell(file)).join(', ');
  const more = notTaken.length - MAX_FILES_NAMED;
  const lines = [
    ...(kept.length === 0 ? [] : [`- Articles of earlier runs that stay in this pull request: ${list(kept)}`]),
    ...(removed.length === 0 ? [] : [`- Articles that someone removed on the branch and stay removed: ${list(removed)}`]),
    ...(notTaken.length === 0 ? [] : [`- Other files on the branch that were not taken over: ${named}${more > 0 ? ` and ${more} more` : ''}`]),
  ];
  return lines.length === 0 ? [] : ['**What was here before**', '', ...lines, ''];
}

/** What one run made, cost and left out. Fails when the run log is not valid. */
export function renderRunSection(facts: RunFacts, shorten: Shortening = {}): string {
  const { record, plan, changes, repository, draft } = facts;
  const outcomes = readArticleOutcomes(record);
  const run = repository === undefined ? `Run ${record.runId}` : `[Run ${record.runId}](https://github.com/${repository}/actions/runs/${record.runId})`;
  const problems = problemList(outcomes, plan, shorten.maxDetail);
  return [
    `### ${run}${plan === undefined ? '' : ` for ${plan.runDate}`}`,
    '',
    ...(draft === undefined ? [] : [DRAFT_LINES[draft], '']),
    ...(record.stopReason === 'none' ? [] : [`The run stopped early: ${record.stopReason}.`, '']),
    ...(outcomes.length === 0 ? [] : [...articleTable(outcomes, facts), '']),
    ...reviewLines(outcomes, plan, shorten),
    ...(problems.length === 0 ? [] : ['**Not published, and specialists that did not answer**', '', ...problems, '']),
    ...(record.callRecords.length === 0 ? [] : ['**Cost**', '', ...costTable(record), '', 'Estimates from list prices.', '']),
    ...collectedLines(record),
    ...(changes === undefined ? [] : changeLines(changes)),
  ].join('\n').trimEnd();
}

/** The first lines of the pull request: what the maintainer must know and do. */
const INTRO = [
  '**These articles were written by AI. A person must read them before they are merged.**',
  '',
  '- Check the claims against the sources, in both languages. Nothing merges on its own.',
  '- Change class: Normal.',
  '- To correct an article, change its part files and `article.sv.md`, not `article.md` or the pages: the site build makes those again.',
  '- `evidence.json` holds the specialists\' working notes, which other publications can read. To correct a statement there, also add it to `corrections` with the reason.',
  '- To correct an article that is already published, also add the reason to `data/article-changes.json`.',
].join('\n');

const OLDER_LEFT_OUT = '_The sections of older runs were left out, because the text would be too long._';
const CUT = '_The text below was cut here, because it would be too long._';

const START = /^<!-- newsroom-run:(\d+) -->$/;
const END = /^<!-- \/newsroom-run:(\d+) -->$/;

interface Section {
  runId: string;
  text: string;
}

/**
 * Takes the sections out of a pull request's text. A start without its end
 * and a second section of the same run are ordinary text, so nothing the
 * maintainer wrote is lost.
 */
function splitBody(body: string): { sections: Section[]; own: string } {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const sections: Section[] = [];
  const own: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const runId = START.exec(lines[index])?.[1];
    const next = runId === undefined ? -1 : lines.findIndex((line, at) => at > index && (START.test(line) || END.test(line)));
    if (runId === undefined || next === -1 || END.exec(lines[next])?.[1] !== runId || sections.some((section) => section.runId === runId)) {
      own.push(lines[index]);
      continue;
    }
    sections.push({ runId, text: lines.slice(index + 1, next).join('\n') });
    index = next;
  }
  const fixed = [INTRO, OLDER_LEFT_OUT, CUT];
  return { sections, own: fixed.reduce((text, part) => text.replace(part, () => ''), own.join('\n')).trim() };
}

const marked = ({ runId, text }: Section): string => `<!-- newsroom-run:${runId} -->\n${text}\n<!-- /newsroom-run:${runId} -->`;

/**
 * What the text of the pull request says about a run: nothing yet, that its
 * draft is settled, or that GitHub still owes it. Only a whole line in the
 * run's own section counts, and a text from outside is never a whole line.
 */
export function draftState(body: string, runId: string): 'new-run' | 'settled' | 'owed' {
  const section = splitBody(body).sections.find((candidate) => candidate.runId === runId);
  if (section === undefined) return 'new-run';
  return section.text.split('\n').includes(DRAFT_REFUSED) ? 'owed' : 'settled';
}

/** The pull request's text: what to do, this run, the maintainer's own text, then the older runs. */
export function composeBody(existing: string, { runId, render }: { runId: string; render: (shorten?: Shortening) => string }): string {
  const { sections, own } = splitBody(existing);
  const older = sections.filter((section) => section.runId !== runId);
  const join = (parts: readonly string[]): string => parts.filter((part) => part !== '').join('\n\n');
  const newest = marked({ runId, text: render() });
  // A run before this one may have left sections out already; that stays true.
  let note = existing.includes(OLDER_LEFT_OUT) ? OLDER_LEFT_OUT : '';
  for (;;) {
    const body = join([INTRO, newest, note, own, ...older.map(marked)]);
    if (body.length <= MAX_BODY_CHARS) return body;
    if (older.length === 0) break;
    older.pop();
    note = OLDER_LEFT_OUT;
  }
  let short = newest;
  for (const shortening of SHORTENINGS) {
    short = marked({ runId, text: render(shortening) });
    const body = join([INTRO, short, note, own]);
    if (body.length <= MAX_BODY_CHARS) return body;
  }
  // The line stands before the text, where an open comment or code block in it cannot hide it.
  const start = join([INTRO, short, note, CUT]);
  return join([start, own.slice(0, Math.max(0, MAX_BODY_CHARS - start.length - 2)).replace(/[\uD800-\uDBFF]$/, '')]);
}

function resultLine({ outcome, pullRequest, reason }: PublishReport, error: unknown): string {
  if (outcome === 'failed') return `The job failed. ${markdownCell(errorText(error))}`;
  if (outcome === 'nothing-to-publish') return `Nothing to publish: ${reason ?? 'no article was ready'}.`;
  return `Pull request #${pullRequest} was ${outcome}.`;
}

/** The job's summary: how it ended, and the same section as in the pull request. */
export function renderJobSummary(facts: RunFacts | undefined, report: PublishReport, error?: unknown): string {
  let section: string;
  try {
    section = facts === undefined ? '' : renderRunSection(facts);
  } catch {
    // The result line already says that the run log is not valid.
    section = 'The run log cannot be shown.';
  }
  return ['## Newsroom: publish', '', resultLine(report, error), '', section, ''].join('\n');
}
