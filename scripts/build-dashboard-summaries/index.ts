/**
 * @module Scripts/BuildDashboardSummaries
 * @description Public surface of the dashboard data builder (U5 Step 17a;
 * US-0106 U1: modules found by file pattern, the dates file and the 1 MB
 * limit).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export {
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  buildDashboardSummaries,
  dataDatesJson,
  type BuildDashboardSummariesOptions,
  type DataDatesFile,
  type WrittenSummary,
} from './build.js';
export { MODULES_DIR, SUMMARY_MODULES, loadSummaryModules } from './discover.js';
export {
  DashboardSummaryBuildError,
  SUMMARY_OUTPUTS,
  preparedCsv,
  type DataDate,
  type DataDateRule,
  type ModuleContext,
  type PreparedFile,
  type SummaryModule,
} from './module-api.js';
export { DASHBOARD_SUMMARY_SOURCES, requireColumns } from './sources.js';
export { DEFAULT_OPTIONS, main } from './cli.js';
