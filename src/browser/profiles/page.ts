/**
 * @module Profiles/Page
 * @description The entry of a profile page (US-0106 U2, US1.5), loaded
 * lazily by `src/browser/main.ts`:
 *
 * - {@link initBasics}, for every visitor (`#profile-basics`): restates the
 *   page's dates (`time[data-rm-date]`, written in English by the
 *   generator) in the interface language, so an Arabic or Swedish reader
 *   reads them in their own language.
 * - {@link init}, only after the subscriber gate says "subscribed"
 *   (`#profile-view` sits inside the gate's subscriber area): mounts
 *   ProfileView with the person id, kind, name and path read from the page.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { formatDataDate } from '../dashboard-framework/data-dates.js';
import { isPersonId, profilePath, type ProfileKind } from '../dashboard-views/summaries/profiles.js';
import { currentLanguage } from '../i18n/index.js';
import { mountProfileView } from './profile-view.js';

/** What the page says about its person. */
export interface ProfilePageInfo {
  readonly container: HTMLElement;
  readonly kind: ProfileKind;
  readonly personId: string;
  readonly name: string;
  readonly path: string;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The profile page's person, or `null` when the page is not a profile page or is built wrong. */
export function readProfilePage(root: ParentNode = document): ProfilePageInfo | null {
  const basics = root.querySelector<HTMLElement>('#profile-basics');
  const container = basics?.querySelector<HTMLElement>('#profile-view') ?? null;
  const kind = basics?.getAttribute('data-rm-profile-kind');
  const personId = basics?.getAttribute('data-rm-person-id') ?? '';
  const name = (basics?.querySelector('h1')?.textContent ?? '').trim();
  if (!basics || !container || (kind !== 'member' && kind !== 'minister') || !isPersonId(personId) || name === '') return null;
  return { container, kind, personId, name, path: profilePath(kind, personId) };
}

/** Restate each `time[data-rm-date]` under `root` in `lang`. */
export function localiseDates(root: ParentNode, lang: string): void {
  root.querySelectorAll<HTMLTimeElement>('time[data-rm-date]').forEach((node) => {
    const day = node.getAttribute('datetime') ?? '';
    if (ISO_DAY.test(day)) node.textContent = formatDataDate(day, lang);
  });
}

/** Mount ProfileView on the page's person; logs and does nothing on a page built wrong. */
export async function initProfileView(root: ParentNode = document): Promise<void> {
  const info = readProfilePage(root);
  if (!info) {
    console.error('Profile page: #profile-basics is missing its person id, kind, name or #profile-view');
    return;
  }
  await mountProfileView({ ...info, returnTo: `/${info.path}` });
}

/** Entry for the lazy loader: the free basics, for every visitor. */
export async function initBasics(): Promise<void> {
  const basics = document.getElementById('profile-basics');
  if (basics) localiseDates(basics, currentLanguage());
}

/** Entry for the lazy loader: ProfileView, behind the gate. */
export async function init(): Promise<void> {
  await initProfileView(document);
}
