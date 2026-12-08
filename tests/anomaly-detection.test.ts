/**
 * @module Tests/AnomalyDetection
 * @description US-0106 U3 (US2.1, AC2.1.2): the Anomaly detection dashboard
 * invents no data. When every source fails, its loader returns no rows and
 * reports the failure, and the page shows the failed state with Try again
 * instead of made-up quarterly z-scores.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const MODULE_PATH = '../src/browser/dashboards/anomaly-detection.js';

const HEADER = [
  'year', 'quarter', 'is_election_year', 'total_ballots', 'active_politicians', 'attendance_rate',
  'documents_produced', 'q_baseline_ballots', 'q_stddev_ballots', 'ballot_z_score', 'q_baseline_docs',
  'q_stddev_docs', 'doc_z_score', 'q_baseline_attendance', 'q_stddev_attendance', 'attendance_z_score',
  'activity_classification', 'quarter_label', 'parliamentary_period', 'anomaly_type', 'anomaly_direction',
  'max_z_score', 'anomaly_severity',
].join(',');

const GOOD_CSV = [
  HEADER,
  '2021,1,f,153,357,15.9,331,141.4,34.7,0.33,251.1,122.1,0.65,80.4,16.7,-3.84,NORMAL,Q1_JAN_MAR,Winter Session,ATTENDANCE_ANOMALY,UNUSUALLY_LOW,3.84,CRITICAL',
  '2022,3,t,193,355,88.4,607,199.8,67.9,-0.10,224.5,111.0,3.44,77.7,22.6,0.47,NORMAL,Q3_JUL_SEP,Summer Recess/Election,DOCUMENT_ANOMALY,UNUSUALLY_HIGH,3.44,CRITICAL',
].join('\n');

interface DataManager {
  fetchData(): Promise<Record<string, string>[]>;
  loadFailed: boolean;
}

interface AnomalyModule {
  init(): Promise<void>;
  AnomalyDetectionDataManager: new () => DataManager;
}

/** A fresh copy of the module, so module state never leaks between tests. */
async function loadModule(): Promise<AnomalyModule> {
  vi.resetModules();
  return (await import(MODULE_PATH)) as unknown as AnomalyModule;
}

/** The page's anomaly section with one chart card. */
function anomalyPage(): void {
  document.body.innerHTML = `
    <section id="anomaly-detection-dashboard">
      <h2>Anomaly detection</h2>
      <div class="dashboard-grid">
        <div class="chart-card"><h3>Timeline</h3><canvas id="anomaly-timeline-chart"></canvas></div>
      </div>
    </section>`;
}

describe('Anomaly detection invents no data (US2.1)', () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    localStorage.clear();
    anomalyPage();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    document.body.innerHTML = '';
  });

  it('returns no rows and reports the failure when every source fails', async () => {
    globalThis.fetch = vi.fn(async () => new Response('', { status: 503 }));
    const { AnomalyDetectionDataManager } = await loadModule();
    const manager = new AnomalyDetectionDataManager();

    const rows = await manager.fetchData();

    expect(rows).toEqual([]);
    expect(manager.loadFailed).toBe(true);
  });

  it('parses a good file as before, newest quarter first', async () => {
    globalThis.fetch = vi.fn(async () => new Response(GOOD_CSV, { status: 200 }));
    const { AnomalyDetectionDataManager } = await loadModule();
    const manager = new AnomalyDetectionDataManager();

    const rows = await manager.fetchData();

    expect(manager.loadFailed).toBe(false);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.year).toBe('2022');
    expect(rows[0]?.anomaly_type).toBe('DOCUMENT_ANOMALY');
    expect(rows[1]?.max_z_score).toBe('3.84');
  });

  it('never labels the data synthetic, and shows the failed state with Try again', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('offline'); });
    const { init } = await loadModule();

    await init();

    expect(document.querySelector('.data-source-synthetic')).toBeNull();
    expect(document.querySelector('.data-source-disclaimer')).toBeNull();
    const grid = document.querySelector<HTMLElement>('#anomaly-detection-dashboard .dashboard-grid');
    expect(grid?.hidden).toBe(true);
    const failure = grid?.nextElementSibling;
    expect(failure?.getAttribute('data-testid')).toBe('chart-failure');
    expect(failure?.querySelector('[role="alert"]')).not.toBeNull();
    expect(failure?.querySelector('[data-testid="chart-failure-retry"]')).not.toBeNull();
  });
});
