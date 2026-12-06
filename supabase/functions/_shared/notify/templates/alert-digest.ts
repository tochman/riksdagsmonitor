/**
 * @module supabase/functions/_shared/notify/templates/alert-digest
 * @description The saved-search alert email (unit U7, AC8.12.2, AC8.12.3):
 * one email per saved search per day, listing the new items as links, in
 * the language saved with the search (English or Swedish). At most
 * {@link MAX_ITEMS_PER_EMAIL} items are listed; the rest are counted, with a
 * link to the saved searches in the members' area (a U8 page). The footer
 * says why the email was sent and links to the account page.
 *
 * Every inserted value is escaped; an item address that is not `https` is
 * shown as text, never linked.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DigestItem } from '../../alerts/digest.ts';
import { accountUrl, emailDocument, escapeHtml, httpsUrl, link, oneLine, type EmailLanguage, type RenderedEmail } from '../escape.ts';

export interface AlertDigestInput {
  language: EmailLanguage;
  query: string;
  /** The items to list, newest first (already capped). */
  items: DigestItem[];
  /** How many new items there are in all. */
  totalNew: number;
  siteOrigin: string;
}

export const SAVED_SEARCHES_PATH = '/members/saved-searches/';

interface AlertTexts {
  subject(query: string, count: number): string;
  heading(query: string): string;
  intro: string;
  more(count: number): string;
  savedSearches: string;
  /** The footer up to the account-page link text. */
  footerLead(query: string): string;
  accountPage: string;
}

const TEXTS: Readonly<Record<EmailLanguage, AlertTexts>> = {
  en: {
    subject: (query, count) => `New for your saved search "${query}": ${count} ${count === 1 ? 'item' : 'items'}`,
    heading: (query) => `New for "${query}"`,
    intro: 'These votes, members and documents matching your saved search were published since your last alert.',
    more: (count) => `and ${count} more`,
    savedSearches: 'See them all in your saved searches',
    footerLead: (query) => `You get this email because you saved the search "${query}" on Riksdagsmonitor. Manage your saved searches and emails on your `,
    accountPage: 'account page',
  },
  sv: {
    subject: (query, count) => `Nytt i din sparade sökning "${query}": ${count} ${count === 1 ? 'träff' : 'träffar'}`,
    heading: (query) => `Nytt för "${query}"`,
    intro: 'De här omröstningarna, ledamöterna och dokumenten som matchar din sparade sökning har publicerats sedan din förra bevakning.',
    more: (count) => `och ${count} till`,
    savedSearches: 'Se alla i dina sparade sökningar',
    footerLead: (query) => `Du får det här mejlet eftersom du sparade sökningen "${query}" på Riksdagsmonitor. Hantera dina sparade sökningar och mejl på `,
    accountPage: 'kontosidan',
  },
};

function itemHtml(item: DigestItem): string {
  const href = httpsUrl(item.url);
  const title = href ? link(href, item.title) : escapeHtml(item.title);
  return `<li>${title} (${escapeHtml(item.publishedOn)})</li>`;
}

function itemText(item: DigestItem): string {
  const href = httpsUrl(item.url);
  return href ? `- ${item.title} (${item.publishedOn})\n  ${href}` : `- ${item.title} (${item.publishedOn})`;
}

export function renderAlertDigest(input: AlertDigestInput): RenderedEmail {
  const texts = TEXTS[input.language];
  const query = oneLine(input.query);
  const subject = oneLine(texts.subject(query, input.totalNew));
  const remaining = input.totalNew - input.items.length;
  const savedSearchesUrl = `${input.siteOrigin}${SAVED_SEARCHES_PATH}`;
  const account = accountUrl(input.siteOrigin);

  const body = [
    `<h1>${escapeHtml(texts.heading(query))}</h1>`,
    `<p>${escapeHtml(texts.intro)}</p>`,
    `<ul>\n${input.items.map(itemHtml).join('\n')}\n</ul>`,
  ];
  if (remaining > 0) body.push(`<p>${escapeHtml(texts.more(remaining))}: ${link(savedSearchesUrl, texts.savedSearches)}</p>`);
  const footerLead = texts.footerLead(query);
  const footerHtml = `<p>${escapeHtml(footerLead)}${link(account, texts.accountPage)}.</p>`;

  const text = [texts.heading(query), '', texts.intro, '', ...input.items.map(itemText)];
  if (remaining > 0) text.push('', `${texts.more(remaining)}: ${texts.savedSearches}: ${savedSearchesUrl}`);
  text.push('', '--', `${footerLead}${texts.accountPage}: ${account}`);

  return { subject, html: emailDocument(input.language, subject, body.join('\n'), footerHtml), text: text.join('\n') };
}
