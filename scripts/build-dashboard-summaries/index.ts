/**
 * @module Scripts/BuildDashboardSummaries
 * @description Public surface of the dashboard summaries step (U5, Step 17a).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export {
  DASHBOARD_SUMMARY_SOURCES,
  SUMMARY_OUTPUTS,
  DashboardSummaryBuildError,
  buildDashboardSummaries,
  type BuildDashboardSummariesOptions,
  type WrittenSummary,
} from './build.js';
export { DEFAULT_OPTIONS, main } from './cli.js';
