/**
 * @module Dashboards/AccessPolicy
 * @description The one list of which dashboards are free and which are for
 * subscribers (US-0405 U6, ADR-002). The dashboard hub's access column and
 * the subscriber gate ({@link module:Dashboards/Gate}) both read it, so a
 * tier is never written into a page by hand.
 *
 * This is a product gate on the interactive dashboards, not data
 * protection: the list names dashboards only, never data files. Every CSV
 * stays public open data, credited to the CIA project. A contract test keeps
 * the list in step with the dashboard slugs in `src/browser/cia/csv-contracts.ts`
 * and the containers `src/browser/main.ts` loads.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Who may use a dashboard. */
export type DashboardTier = 'free' | 'subscribers';

/** One dashboard's access tier. */
export interface DashboardAccess {
  /** The dashboard's slug, as in `data-rm-dashboard` and `dashboards/<slug>.html`. */
  readonly slug: string;
  readonly tier: DashboardTier;
  /** The id of the element `main.ts` mounts the dashboard into. */
  readonly containerId: string;
}

function entry(slug: string, tier: DashboardTier, containerId: string): DashboardAccess {
  return Object.freeze({ slug, tier, containerId });
}

/** Every dashboard and its tier: 4 free, 10 for subscribers. Frozen. */
export const DASHBOARD_ACCESS: readonly DashboardAccess[] = Object.freeze([
  entry('attendance', 'free', 'attendance-dashboard'),
  entry('close-votes', 'free', 'close-votes-dashboard'),
  entry('government-alignment', 'free', 'government-alignment-dashboard'),
  entry('committee-workload', 'free', 'committee-workload-dashboard'),
  entry('parties', 'subscribers', 'party-dashboard'),
  entry('coalitions', 'subscribers', 'coalition-dashboard'),
  entry('committees', 'subscribers', 'committee-dashboard'),
  entry('ministers', 'subscribers', 'ministry-dashboard'),
  entry('politician', 'subscribers', 'politician-dashboard'),
  entry('election-cycle', 'subscribers', 'election-cycle-dashboard'),
  entry('pre-election', 'subscribers', 'pre-election-dashboard'),
  entry('seasonal-patterns', 'subscribers', 'seasonal-patterns-dashboard'),
  entry('anomaly-detection', 'subscribers', 'anomaly-detection-dashboard'),
  entry('risk', 'subscribers', 'risk-dashboard'),
]);

/**
 * Slugs in `csv-contracts.ts` that are not dashboards: `cia-hub` is the
 * dashboard hub's own data.
 */
export const NON_DASHBOARD_CONTRACT_SLUGS: readonly string[] = Object.freeze(['cia-hub']);

/**
 * The two kinds of profile page (US-0106 U2, US1.5, NFR7), beside the
 * dashboards and not among them: a member's and a minister's profile. The
 * basics are free in the page's HTML; the gate hands `#profile-view` to
 * ProfileView only for subscribers. The voting record behind it is checked
 * on the server as well (the members' file API). Frozen.
 */
export const PROFILE_ACCESS: readonly DashboardAccess[] = Object.freeze([
  entry('profile-member', 'subscribers', 'profile-view'),
  entry('profile-minister', 'subscribers', 'profile-view'),
]);

/** The access entry for `slug`, a dashboard or a profile kind; throws naming the slug when it is neither. */
export function accessOf(slug: string): DashboardAccess {
  const found = DASHBOARD_ACCESS.find((item) => item.slug === slug) ?? PROFILE_ACCESS.find((item) => item.slug === slug);
  if (!found) throw new Error(`Unknown dashboard slug "${slug}": add it to DASHBOARD_ACCESS in src/browser/dashboards/access-policy.ts`);
  return found;
}

/** The tier of `slug`; throws naming the slug when it is not a dashboard. */
export function tierOf(slug: string): DashboardTier {
  return accessOf(slug).tier;
}

/** The free dashboards, in list order. */
export function freeDashboards(): readonly DashboardAccess[] {
  return DASHBOARD_ACCESS.filter((item) => item.tier === 'free');
}
