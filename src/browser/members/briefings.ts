/**
 * @module Members/Briefings
 * @description The weekly briefings page, `/members/briefings/` (unit U8,
 * finishing U7's AC8.5.1): U7's briefing issues, newest first, from
 * `/api/members-briefings` behind the access check. "Read" opens one issue
 * below the list in the page language (Swedish on a Swedish page, English
 * on any other), with its text split into paragraphs and set as text,
 * never as markup.
 *
 * Loaded lazily by `src/browser/main.ts` into `#members-briefings`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { defaultFetch, formatDate, type BillingFetch } from '../billing/api.js';
import { MEMBERS_BRIEFINGS_ENDPOINT, asText, currentPath, element, findGate, isRecord, openGate, requestMembers } from './gate.js';

export interface BriefingsOptions {
  readonly fetchFn?: BillingFetch;
  readonly language?: string;
  readonly root?: ParentNode;
  readonly returnTo?: string;
}

interface Issue {
  readonly id: string;
  readonly title: string;
  readonly publishedAt: string;
}

function title(record: Record<string, unknown>, swedish: boolean): string {
  return asText(swedish ? record.titleSv : record.titleEn) || asText(record.week);
}

function toIssues(body: unknown, swedish: boolean): Issue[] {
  if (!isRecord(body) || !Array.isArray(body.issues)) return [];
  return body.issues
    .filter(isRecord)
    .map((issue) => ({ id: asText(issue.id), title: title(issue, swedish), publishedAt: asText(issue.publishedAt) }))
    .filter((issue) => issue.id !== '')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

async function openIssue(target: HTMLElement, fetchFn: BillingFetch, id: string, swedish: boolean): Promise<void> {
  target.replaceChildren(element('p', t('members.briefings.loading')));
  target.hidden = false;
  const reply = await requestMembers(fetchFn, `${MEMBERS_BRIEFINGS_ENDPOINT}?id=${encodeURIComponent(id)}`);
  const issue = reply.kind === 'ok' && isRecord(reply.body) && isRecord(reply.body.issue) ? reply.body.issue : null;
  if (!issue) {
    target.replaceChildren(element('p', t('members.briefings.failed')));
    return;
  }
  const heading = element('h2', title(issue, swedish));
  heading.tabIndex = -1;
  const paragraphs = asText(swedish ? issue.bodySv : issue.bodyEn)
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => element('p', part));
  target.replaceChildren(heading, ...paragraphs);
  heading.focus();
}

export async function initBriefings(options: BriefingsOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const els = findGate(root);
  const list = root.querySelector<HTMLElement>('[data-rm-members-briefings]');
  const reader = root.querySelector<HTMLElement>('[data-rm-members-issue]');
  if (!els || !list || !reader) return;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const language = options.language ?? currentLanguage();
  const swedish = language === 'sv';
  const body = await openGate(els, fetchFn, MEMBERS_BRIEFINGS_ENDPOINT, options.returnTo ?? currentPath());
  if (body === null) return;
  const issues = toIssues(body, swedish);
  if (issues.length === 0) {
    const empty = element('p', t('members.briefings.empty'));
    empty.setAttribute('data-rm-members-empty', '');
    list.replaceWith(empty);
    return;
  }
  list.replaceChildren(...issues.map((issue) => {
    const item = element('li', '', 'rm-members-item');
    item.setAttribute('data-rm-members-briefing', '');
    const name = element('span', issue.title, 'rm-members-item-title');
    const date = element('span', issue.publishedAt ? formatDate(issue.publishedAt, language) : '', 'rm-members-help');
    const button = element('button', t('members.briefings.read'), 'rm-button');
    button.type = 'button';
    button.setAttribute('aria-label', t('members.briefings.readLabel', { title: issue.title, interpolation: { escapeValue: false } }));
    button.addEventListener('click', () => void openIssue(reader, fetchFn, issue.id, swedish));
    item.append(name, date, button);
    return item;
  }));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initBriefings();
}
