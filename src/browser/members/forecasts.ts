/**
 * @module Members/Forecasts
 * @description The committee forecasts page, `/members/forecasts/` (unit
 * U8, US8.11): each committee's open matters with the week the committee is
 * expected to report and the basis of that estimate, "Based on the
 * committee's median handling time this term (N matters)" (AC8.11.1,
 * AC8.11.2), or "Too little data to estimate" (AC8.11.4). The file
 * (`forecasts.json`) is built nightly with U3's `forecastReportWeek` and
 * read through the access check.
 *
 * Loaded lazily by `src/browser/main.ts` into `#members-forecasts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { t } from '../i18n/index.js';
import { defaultFetch, type BillingFetch } from '../billing/api.js';
import { asText, currentPath, element, findGate, isRecord, membersFileUrl, openGate } from './gate.js';

export interface ForecastsOptions {
  readonly fetchFn?: BillingFetch;
  readonly root?: ParentNode;
  readonly returnTo?: string;
}

/** `2027-W12` as "week 12, 2027" in the interface language; other text unchanged. */
export function weekText(isoWeek: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(isoWeek);
  if (!match) return isoWeek;
  return t('members.forecasts.week', { week: Number(match[2]), year: match[1] });
}

function matterItem(matter: Record<string, unknown>): HTMLLIElement {
  const item = element('li', '', 'rm-members-item');
  const heading = element('p', '', 'rm-members-item-title');
  heading.append(element('span', asText(matter.id), 'rm-members-code'), document.createTextNode(` ${asText(matter.title)}`));
  item.append(heading);
  const forecast = isRecord(matter.forecast) ? matter.forecast : null;
  if (forecast?.kind === 'forecast') {
    item.append(
      element('p', t('members.forecasts.expected', { week: weekText(asText(forecast.expectedWeek)), interpolation: { escapeValue: false } })),
      element('p', t('members.forecasts.basis', { count: Number(forecast.mattersCounted) || 0 }), 'rm-members-help'),
    );
  } else {
    item.append(element('p', t('members.forecasts.tooLittleData'), 'rm-members-help'));
  }
  return item;
}

export async function initForecasts(options: ForecastsOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const gate = findGate(root);
  const list = root.querySelector<HTMLElement>('[data-rm-members-committees]');
  if (!gate || !list) return;
  const body = await openGate(gate, options.fetchFn ?? defaultFetch, membersFileUrl('forecasts.json'), options.returnTo ?? currentPath());
  if (body === null) return;
  const committees = isRecord(body) && Array.isArray(body.committees) ? body.committees.filter(isRecord) : [];
  const withMatters = committees.filter((committee) => Array.isArray(committee.matters) && committee.matters.length > 0);
  if (withMatters.length === 0) {
    const empty = element('p', t('members.forecasts.empty'));
    empty.setAttribute('data-rm-members-empty', '');
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...withMatters.map((committee, index) => {
    const section = element('section', '', 'rm-members-committee');
    section.setAttribute('data-rm-members-committee', '');
    const headingId = `members-committee-${index}`;
    section.setAttribute('aria-labelledby', headingId);
    const heading = element('h2', asText(committee.committee));
    heading.id = headingId;
    const matters = element('ul', '', 'rm-members-list');
    matters.append(...(committee.matters as unknown[]).filter(isRecord).map(matterItem));
    section.append(heading, matters);
    return section;
  }));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initForecasts();
}
