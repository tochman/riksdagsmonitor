/**
 * @module CIA/DashboardInit
 * @category Intelligence Platform - System Orchestration
 *
 * @description
 * Dashboard Initialization Module – Intelligence Platform Orchestration Layer.
 * Coordinates the bootstrap sequence for multi-layered data integration,
 * visualization rendering, and interactive intelligence presentation. Manages
 * component lifecycle, dependency resolution, error recovery, and state
 * coordination across distributed rendering engines and data transformation
 * pipelines.
 *
 * @author Hack23 AB - Intelligence Platforms
 * @license Apache-2.0
 * @version 1.0.0
 * @since 2024-01-15

 *
 * @intelligence Intelligence Platform Orchestration Layer — coordinates bootstrap sequence for multi-layered data integration, visualization rendering, and interactive intelligence presentation. Manages component lifecycle, dependency resolution, error recovery, and state coordination across rendering engines and data pipelines.
 *
 * @business Platform reliability SLA foundation — initialization resilience directly impacts uptime metrics and user trust. Error recovery ensures graceful degradation, maintaining partial functionality during outages. SLA commitments for enterprise clients depend on robust initialization.
 *
 * @marketing First-load experience quality — dashboard initialization speed and reliability determine first-impression quality for new users. Time to Interactive (< 3s target) is critical for conversion from landing page visitor to engaged user. Loading state UX affects bounce rate.
 * */

import { CIADataLoader } from './data-loader.js';
import { CIADashboardRenderer } from './visualizations.js';
import { Election2026Predictions } from './election-predictions.js';
import { t } from './i18n-translations.js';

import type { CIADataPayload } from './types.js';
import type { RendererData } from './visualizations.js';

/* ------------------------------------------------------------------ */
/*  Dashboard initialization                                          */
/* ------------------------------------------------------------------ */

async function initDashboard(): Promise<void> {
  const loader = new CIADataLoader();

  // Loading and errors for the hub are shown by its framework section (U5);
  // the charts below it fill in when their data arrives.
  try {
    const data: CIADataPayload = await loader.loadAll();
    const { overview, election, partyPerf, top10, committees, votingPatterns, ministry, demographics, documentActivity, riskEvolution } = data;

    const rendererData: RendererData = {
      overview,
      partyPerf,
      top10,
      committees,
      votingPatterns,
      ministry,
      demographics,
      documentActivity,
      riskEvolution
    };
    const renderer = new CIADashboardRenderer(rendererData);

    const electionRenderer = new Election2026Predictions(election);

    renderer.renderKeyMetrics();
    renderer.renderPartyPerformance();
    renderer.renderTop10Rankings();
    renderer.renderVotingPatterns();
    renderer.renderCommitteeNetwork();
    renderer.renderMinistryPerformance();
    renderer.renderDemographics();
    renderer.renderDocumentActivity();
    renderer.renderRiskEvolution();

    electionRenderer.renderSeatPredictions();
    electionRenderer.renderCoalitionScenarios();
    electionRenderer.renderKeyFactors();
  } catch (error: unknown) {
    // The charts stay empty; the reason goes to the console, and the
    // framework section above keeps its own error and retry (U5).
    console.error(`Dashboard initialization error (${t('errorLoadingData')}):`, error);
  }
}

export function startDashboard(): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => void initDashboard());
  } else {
    void initDashboard();
  }
}
