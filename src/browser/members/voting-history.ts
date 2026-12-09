/**
 * @module Members/VotingHistory
 * @description The voting history page, `/members/voting-history/` (unit
 * U8, US8.6): find a member and see every vote they cast this term.
 *
 * - The member index (`voting-history/index.json`) is read through the
 *   access check, so nothing shows before it passes.
 * - The search box is an ARIA 1.2 combobox with a list: typing filters the
 *   members by any part of the name; Arrow Down and Arrow Up move through
 *   the list (`aria-activedescendant`), Enter or a click chooses, Escape
 *   closes. The number of matches is announced.
 * - The chosen member's file (`voting-history/<id>.json`) fills a table,
 *   newest vote first (AC8.6.1). A member who took their seat during the
 *   term gets "Took their seat on …" above it (AC8.6.2).
 *
 * Loaded lazily by `src/browser/main.ts` into `#members-voting-history`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { defaultFetch, formatDate, type BillingFetch } from '../billing/api.js';
import { asText, currentPath, element, findGate, isRecord, membersFileUrl, openGate, requestMembers } from './gate.js';

export interface VotingHistoryOptions {
  readonly fetchFn?: BillingFetch;
  readonly language?: string;
  readonly root?: ParentNode;
  readonly returnTo?: string;
}

export interface IndexMember {
  readonly id: string;
  readonly name: string;
  readonly party: string;
}

/** The most matches the list shows at once. */
export const MAX_OPTIONS = 12;

const HISTORY_INDEX_PATH = 'voting-history/index.json';
const VOTE_CHOICES = new Set(['yes', 'no', 'abstain', 'absent']);

function normalise(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('sv').replace(/\s+/g, ' ').trim();
}

/** The members whose name contains `query`, ignoring case; none for an empty query. */
export function matchMembers(members: readonly IndexMember[], query: string): IndexMember[] {
  const wanted = normalise(query);
  if (!wanted) return [];
  return members.filter((member) => normalise(member.name).includes(wanted)).slice(0, MAX_OPTIONS);
}

function toMembers(body: unknown): IndexMember[] {
  if (!isRecord(body) || !Array.isArray(body.members)) return [];
  return body.members
    .filter(isRecord)
    .map((member) => ({ id: asText(member.id), name: asText(member.name), party: asText(member.party) }))
    .filter((member) => /^\d+$/.test(member.id) && member.name !== '');
}

interface Elements {
  readonly input: HTMLInputElement;
  readonly list: HTMLElement;
  readonly count: HTMLElement;
  readonly status: HTMLElement;
  readonly seat: HTMLElement;
  readonly table: HTMLTableElement;
  readonly body: HTMLTableSectionElement;
  readonly caption: HTMLElement;
}

function findElements(root: ParentNode): Elements | null {
  const input = root.querySelector<HTMLInputElement>('[data-rm-members-search]');
  const list = root.querySelector<HTMLElement>('[data-rm-members-options]');
  const count = root.querySelector<HTMLElement>('[data-rm-members-match-count]');
  const status = root.querySelector<HTMLElement>('[data-rm-members-history-status]');
  const seat = root.querySelector<HTMLElement>('[data-rm-members-seat]');
  const table = root.querySelector<HTMLTableElement>('[data-rm-members-votes]');
  const body = table?.querySelector('tbody') ?? null;
  const caption = table?.querySelector<HTMLElement>('caption') ?? null;
  if (!input || !list || !count || !status || !seat || !table || !body || !caption) return null;
  return { input, list, count, status, seat, table, body, caption };
}

/** One vote in a member's voting history file. */
export interface VoteRecord {
  readonly date: string;
  readonly matter: string;
  readonly point: string;
  readonly subject: string;
  /** `yes`, `no`, `abstain`, `absent`, or another value as written in the file. */
  readonly vote: string;
}

/** A member's voting history file: the votes, newest first, and the day they took their seat (empty when they sat all term). */
export interface VotingHistory {
  readonly votes: readonly VoteRecord[];
  readonly tookSeatOn: string;
}

/** Whether `choice` is one of the four vote choices with a text key. */
export function isVoteChoice(choice: string): choice is 'yes' | 'no' | 'abstain' | 'absent' {
  return VOTE_CHOICES.has(choice);
}

/**
 * Read a voting history file (`voting-history/<id>.json`): `null` when it
 * has no vote list. The profile page's Votes tab (US-0106 U2) reads the same
 * file through the same parser.
 */
export function parseVotingHistory(body: unknown): VotingHistory | null {
  if (!isRecord(body) || !Array.isArray(body.votes)) return null;
  const votes = body.votes.filter(isRecord)
    .map((vote) => ({ date: asText(vote.date), matter: asText(vote.matter), point: asText(vote.point), subject: asText(vote.subject), vote: asText(vote.vote) }))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { votes, tookSeatOn: asText(body.tookSeatOn) };
}

/** The matter and point of a vote, `FiU18:3`. */
export function matterOf(vote: VoteRecord): string {
  return [vote.matter, vote.point].filter(Boolean).join(':');
}

function voteRow(vote: VoteRecord): HTMLTableRowElement {
  const row = document.createElement('tr');
  const choice = vote.vote;
  const cells: Array<readonly [string, string]> = [
    ['date', vote.date],
    ['matter', matterOf(vote)],
    ['subject', vote.subject],
    ['vote', isVoteChoice(choice) ? t(`members.history.votes.${choice}`) : choice],
  ];
  // data-label repeats the column header, shown beside the value when the
  // ruled .rm-table stacks its rows on phones.
  row.append(...cells.map(([column, value]) => {
    const cell = element('td', value);
    cell.setAttribute('data-label', t(`members.history.columns.${column}`));
    return cell;
  }));
  return row;
}

class MemberCombobox {
  private matches: IndexMember[] = [];
  private active = -1;

  constructor(
    private readonly els: Elements,
    private readonly members: readonly IndexMember[],
    private readonly onChoose: (member: IndexMember) => void,
  ) {
    els.input.addEventListener('input', () => this.filter());
    els.input.addEventListener('keydown', (event) => this.key(event));
    els.list.addEventListener('click', (event) => {
      const option = (event.target as HTMLElement | null)?.closest<HTMLElement>('[role="option"]');
      const index = option ? Number(option.dataset.index) : -1;
      if (index >= 0) this.choose(index);
    });
  }

  private optionId(index: number): string {
    return `${this.els.list.id}-option-${index}`;
  }

  private filter(): void {
    this.matches = matchMembers(this.members, this.els.input.value);
    this.active = -1;
    this.els.list.replaceChildren(...this.matches.map((member, index) => {
      const option = element('li', `${member.name} (${member.party})`, 'rm-members-option');
      option.id = this.optionId(index);
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.dataset.index = String(index);
      return option;
    }));
    this.setOpen(this.matches.length > 0);
    this.els.count.textContent = this.els.input.value.trim() ? t('members.history.matches', { count: this.matches.length }) : '';
  }

  private setOpen(open: boolean): void {
    this.els.input.setAttribute('aria-expanded', String(open));
    this.els.list.hidden = !open;
    if (!open) this.els.input.removeAttribute('aria-activedescendant');
  }

  private move(step: number): void {
    if (this.matches.length === 0) return;
    this.setOpen(true);
    this.active = (this.active + step + this.matches.length) % this.matches.length;
    this.els.list.querySelectorAll<HTMLElement>('[role="option"]').forEach((option, index) => {
      option.setAttribute('aria-selected', String(index === this.active));
    });
    this.els.input.setAttribute('aria-activedescendant', this.optionId(this.active));
  }

  private key(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.move(-1);
        break;
      case 'Enter':
        if (this.active >= 0) {
          event.preventDefault();
          this.choose(this.active);
        }
        break;
      case 'Escape':
        this.setOpen(false);
        break;
      default:
    }
  }

  private choose(index: number): void {
    const member = this.matches[index];
    if (!member) return;
    this.els.input.value = member.name;
    this.setOpen(false);
    this.onChoose(member);
  }
}

async function showHistory(els: Elements, fetchFn: BillingFetch, member: IndexMember, language: string): Promise<void> {
  els.table.hidden = true;
  els.seat.hidden = true;
  els.status.textContent = t('members.history.loading');
  const reply = await requestMembers(fetchFn, membersFileUrl(`voting-history/${member.id}.json`));
  const history = reply.kind === 'ok' ? parseVotingHistory(reply.body) : null;
  if (!history) {
    els.status.textContent = t(reply.kind === 'not_found' ? 'members.history.missing' : 'members.history.failed');
    return;
  }
  const { votes } = history;
  const seat = history.tookSeatOn;
  if (seat) {
    els.seat.textContent = t('members.history.tookSeat', { date: formatDate(seat, language), interpolation: { escapeValue: false } });
    els.seat.hidden = false;
  }
  els.caption.textContent = t('members.history.caption', { name: member.name, count: votes.length, interpolation: { escapeValue: false } });
  els.body.replaceChildren(...votes.map(voteRow));
  els.table.hidden = votes.length === 0;
  els.status.textContent = votes.length === 0 ? t('members.history.noVotes') : '';
}

export async function initVotingHistory(options: VotingHistoryOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const gate = findGate(root);
  const els = findElements(root);
  if (!gate || !els) return;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const language = options.language ?? currentLanguage();
  const body = await openGate(gate, fetchFn, membersFileUrl(HISTORY_INDEX_PATH), options.returnTo ?? currentPath());
  if (body === null) return;
  const members = toMembers(body);
  new MemberCombobox(els, members, (member) => void showHistory(els, fetchFn, member, language));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initVotingHistory();
}
