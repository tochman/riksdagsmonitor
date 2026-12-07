/**
 * @module Infrastructure/RenderLib/ArticleRelated
 * @description The "Related dashboard" link at the end of an article
 * (NewsCatalogue, U4, AC3.3.1). The dashboard follows the article's kind:
 * committee reports link the committee dashboard, the aggregated reports
 * (realtime monitor, evening analysis, weekly and monthly review) link the
 * party dashboard, and everything else links the dashboard hub. A
 * `dashboard: <slug>` front-matter key overrides the default. The link
 * carries `data-testid="article-related-dashboard-link"` (US-0405 U4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { getById, getBySubfolder } from './article-types.js';
import { depth } from './chrome/helpers.js';

/** The dashboards an article can link to (the nine dashboard pages). */
export const DASHBOARD_SLUGS = [
  'parties', 'committees', 'coalitions', 'ministers', 'risk',
  'election-cycle', 'pre-election', 'seasonal-patterns', 'anomaly-detection',
] as const;
export type DashboardSlug = (typeof DASHBOARD_SLUGS)[number];

/** A related dashboard: its slug (`hub` for the dashboard hub) and root-relative path. */
export interface RelatedDashboard {
  readonly slug: DashboardSlug | 'hub';
  readonly path: string;
}

const HUB: RelatedDashboard = { slug: 'hub', path: 'dashboard/index.html' };

function isDashboardSlug(value: string): value is DashboardSlug {
  return (DASHBOARD_SLUGS as readonly string[]).includes(value);
}

function dashboard(slug: DashboardSlug): RelatedDashboard {
  return { slug, path: `dashboards/${slug}.html` };
}

/**
 * The related dashboard for an article kind (an article-type id or
 * subfolder) and its front matter. Throws naming the slug when the front
 * matter names a dashboard that does not exist.
 */
export function relatedDashboardFor(kind: string, frontMatter: Readonly<Record<string, unknown>>): RelatedDashboard {
  const override = frontMatter.dashboard;
  if (typeof override === 'string' && override.trim() !== '') {
    const slug = override.trim();
    if (slug === 'hub') return HUB;
    if (!isDashboardSlug(slug)) throw new Error(`Unknown dashboard "${slug}" in the article front matter`);
    return dashboard(slug);
  }
  if (kind === 'committee-reports') return dashboard('committees');
  const entry = getById(kind) ?? getBySubfolder(kind);
  if (entry?.family === 'tier-c-aggregation') return dashboard('parties');
  return HUB;
}

const RELATED_TEXT: Readonly<Record<'en' | 'sv', { readonly heading: string; readonly names: Readonly<Record<RelatedDashboard['slug'], string>> }>> = {
  en: {
    heading: 'Related dashboard',
    names: {
      hub: 'All dashboards', parties: 'Party dashboard', committees: 'Committee dashboard',
      coalitions: 'Coalition dashboard', ministers: 'Ministers dashboard', risk: 'Risk dashboard',
      'election-cycle': 'Election cycle dashboard', 'pre-election': 'Pre-election dashboard',
      'seasonal-patterns': 'Seasonal patterns dashboard', 'anomaly-detection': 'Unusual votes dashboard',
    },
  },
  sv: {
    heading: 'Relaterad översikt',
    names: {
      hub: 'Alla översikter', parties: 'Partiöversikt', committees: 'Utskottsöversikt',
      coalitions: 'Översikt över samarbeten', ministers: 'Ministeröversikt', risk: 'Risköversikt',
      'election-cycle': 'Översikt över valcykeln', 'pre-election': 'Översikt inför valet',
      'seasonal-patterns': 'Översikt över årets mönster', 'anomaly-detection': 'Översikt över ovanliga omröstningar',
    },
  },
};

/** The "Related dashboard" section, linked relative to the page at `canonicalPath`. */
export function renderRelatedDashboard(related: RelatedDashboard, lang: string, canonicalPath: string): string {
  const text = lang === 'sv' ? RELATED_TEXT.sv : RELATED_TEXT.en;
  return `    <section class="rm-article-related" aria-labelledby="rm-article-related-title">
      <h2 id="rm-article-related-title">${escapeHtml(text.heading)}</h2>
      <p><a href="${depth(canonicalPath)}${related.path}" data-rm-dashboard-slug="${related.slug}" data-testid="article-related-dashboard-link">${escapeHtml(text.names[related.slug])}</a></p>
    </section>`;
}
