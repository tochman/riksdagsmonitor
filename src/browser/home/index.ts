/**
 * @module Home
 * @description Browser side of the Direction A homepage (HomePage, U4):
 * shows the "This week" list for the interface language and wires the
 * search box. `main.ts` starts it on pages with `[data-rm-home]`. The
 * hemicycle needs no script.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage } from '../i18n/index.js';
import { initHomeSearch } from './search.js';
import { showThisWeekFor } from './this-week.js';

export { initHomeSearch } from './search.js';
export { showThisWeekFor } from './this-week.js';

/** Start the homepage behaviour; does nothing on other pages. */
export function initHome(root: ParentNode = document): void {
  if (!root.querySelector('[data-rm-home]')) return;
  showThisWeekFor(currentLanguage(), root);
  initHomeSearch(root);
}
