/**
 * @module Profiles/VotesTab
 * @description The Votes tab of a member's profile (US-0106 U2, US1.5,
 * AC1.5.3, FR6.4, NFR7): the member's votes this term, newest first, each
 * with its title, date and how the member voted.
 *
 * The voting record is never a public file: it is read from the members'
 * file API (`/api/members-file?path=voting-history/<id>.json`) with the
 * session cookies, which checks the subscription on the server, through
 * `membersFileUrl` and `requestMembers` and the voting history page's own
 * parser. The person id stays a string, leading zeros and all (FR6.7).
 *
 * States, all inside the tab: loading (a status line), the list, empty with
 * its reason (no votes this term, or no record yet), failed with Try again,
 * and the members' sign-in or renew notice on a 401 or 403. The rest of the
 * profile is never changed. Everything is built with DOM methods.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { defaultFetch, type BillingFetch } from '../billing/api.js';
import { formatDataDate } from '../dashboard-framework/data-dates.js';
import { el } from '../dashboard-framework/dom.js';
import type { ViewContext } from '../dashboard-framework/types.js';
import { membersFileUrl, requestMembers, showRefusal } from '../members/gate.js';
import { isVoteChoice, matterOf, parseVotingHistory, type VoteRecord } from '../members/voting-history.js';

export interface VotesTabOptions {
  /** The tab's panel; its content is replaced in each state. */
  readonly panel: HTMLElement;
  readonly personId: string;
  readonly context: ViewContext;
  readonly fetchFn?: BillingFetch;
  /** Where sign-in comes back to: the profile page. */
  readonly returnTo: string;
}

/** The members' file of a member's voting record. */
export function votingHistoryUrl(personId: string): string {
  return membersFileUrl(`voting-history/${personId}.json`);
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

function voteItem(vote: VoteRecord, context: ViewContext): HTMLLIElement {
  const item = el('li', { class: 'rm-profile-activity-item', 'data-testid': 'profile-vote' });
  const matter = matterOf(vote);
  const title = vote.subject ? (matter ? `${vote.subject} (${matter})` : vote.subject) : matter;
  const how = isVoteChoice(vote.vote) ? context.text(`profiles.view.votes.${vote.vote}`) : vote.vote;
  const meta = el('span', { class: 'rm-profile-activity-meta' });
  if (ISO_DAY.test(vote.date)) {
    const day = vote.date.slice(0, 10);
    meta.append(el('time', { datetime: day }, formatDataDate(day, context.lang)));
  } else {
    meta.append(vote.date);
  }
  meta.append(` · ${how}`);
  item.append(el('span', { class: 'rm-profile-activity-title' }, title), meta);
  return item;
}

function emptyLine(text: string): HTMLElement {
  return el('p', { class: 'rm-profile-activity-empty' }, text);
}

/** Load the member's votes into the panel, showing each state as it comes. */
export async function loadVotes(options: VotesTabOptions): Promise<void> {
  const { panel, context } = options;
  const fetchFn = options.fetchFn ?? defaultFetch;
  panel.setAttribute('aria-busy', 'true');
  panel.replaceChildren(el('p', { class: 'rm-profile-activity-status', role: 'status' }, context.text('profiles.view.votes.loading')));
  const reply = await requestMembers(fetchFn, votingHistoryUrl(options.personId));
  panel.removeAttribute('aria-busy');
  switch (reply.kind) {
    case 'ok': {
      const history = parseVotingHistory(reply.body);
      if (!history) break;
      if (history.votes.length === 0) {
        panel.replaceChildren(emptyLine(context.text('profiles.view.votes.empty')));
        return;
      }
      const list = el('ul', { class: 'rm-profile-activity-list' });
      list.append(...history.votes.map((vote) => voteItem(vote, context)));
      panel.replaceChildren(list, el('p', { class: 'rm-profile-activity-note' }, context.text('profiles.view.votes.note')));
      return;
    }
    case 'not_found':
      panel.replaceChildren(emptyLine(context.text('profiles.view.votes.missing')));
      return;
    case 'signed_out':
    case 'session_expired':
    case 'subscription_ended': {
      const notice = el('div', { class: 'rm-profile-votes-notice' });
      panel.replaceChildren(notice);
      showRefusal(notice, reply.kind, options.returnTo);
      notice.setAttribute('role', 'status');
      notice.querySelector('a')?.setAttribute('data-testid', reply.kind === 'subscription_ended' ? 'profile-votes-renew-link' : 'profile-votes-sign-in-link');
      return;
    }
    default:
  }
  const retry = el('button', { type: 'button', class: 'rm-button rm-button--secondary', 'data-testid': 'profile-votes-retry' }, context.text('profiles.view.votes.retry'));
  retry.addEventListener('click', () => {
    void loadVotes(options);
  });
  const failed = el('div', { class: 'rm-profile-activity-failed', role: 'alert' });
  failed.append(el('p', {}, context.text('profiles.view.votes.failed')), retry);
  panel.replaceChildren(failed);
}
