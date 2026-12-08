/**
 * @module CIA/HubCharts
 * @description The dashboard hub's legacy CIA charts (U5, Step 17b). Until
 * Step 17b this was the body of `cia-entry.ts`; it is now loaded with
 * `import()` when the charts near the viewport (`hub-loader.ts`), so Chart.js
 * and D3 no longer load before the hub's first view (NFR2, AC1.7.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

// IMPORTANT: This side-effect import MUST come first. ECMAScript module
// imports are evaluated in source order, so importing the bootstrap module
// here registers `globalThis.Chart` (and `d3` / `Papa`) BEFORE the CIA
// dashboard modules evaluate. The downstream `cia/visualizations.ts`
// captures `globalThis.Chart` at module-init time — without this ordering
// it would capture `undefined` and silently disable every chart on
// `dashboard/index.html`. See `register-globals-bootstrap.ts` for the
// full rationale and the contract constraints that drive this layout.
import '../shared/register-globals-bootstrap.js';
import { registerBrowserGlobals } from '../shared/register-globals.js';

import { startDashboard } from './dashboard-init.js';

// `registerBrowserGlobals` is re-imported and referenced (no-op call) so the
// `cia-dashboard-entry-contract.test.ts` tree-shaking contract still asserts
// that the canonical bootstrap symbol is reachable from this module.
void registerBrowserGlobals;

/** Load the CIA data and draw the hub's legacy charts. */
export function startHubCharts(): void {
  startDashboard();
}
