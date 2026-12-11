/**
 * @file tests/dashboard-framework/chart-globals.test.ts
 * @description The four framework views load only what they draw with
 * (U5, Step 17a, Lighthouse 90): Chart.js with the values-table plugin and
 * Papa Parse, not D3 (94 KB on the wire), which only the legacy dashboards
 * use. `registerChartGlobals` sets those two; `registerBrowserGlobals` still
 * sets all three for the legacy dashboards.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const FRAMEWORK_VIEWS = ['government-alignment', 'close-votes', 'attendance', 'committee-workload'];
const globals = globalThis as Record<string, unknown>;

afterEach(() => {
  delete globals.Chart;
  delete globals.Papa;
  delete globals.d3;
});

describe('registerChartGlobals', () => {
  it('sets Chart and Papa, with the values-table plugin registered, and leaves d3 unset', async () => {
    const { registerChartGlobals } = await import('../../src/browser/shared/register-chart-globals.js');
    // The test setup puts a mock d3 on globalThis; clear it so this tests what registerChartGlobals sets.
    delete globals.d3;
    registerChartGlobals();
    const chart = globals.Chart as { registry: { plugins: { get(id: string): unknown } } } | undefined;
    expect(chart).toBeDefined();
    expect(chart!.registry.plugins.get('rmValuesTable')).toBeDefined();
    expect(typeof (globals.Papa as { parse?: unknown } | undefined)?.parse).toBe('function');
    expect(globals.d3).toBeUndefined();
  });

  it('does not import d3', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/browser/shared/register-chart-globals.ts'), 'utf8');
    expect(source).not.toMatch(/from ['"]d3['"]/);
  });
});

describe('registerPapaGlobal (Step 17b)', () => {
  it('sets Papa only, so a framework view can read its CSVs before Chart.js arrives', async () => {
    const { registerPapaGlobal } = await import('../../src/browser/shared/register-papa-global.js');
    delete globals.Chart;
    registerPapaGlobal();
    expect(typeof (globals.Papa as { parse?: unknown } | undefined)?.parse).toBe('function');
    expect(globals.Chart).toBeUndefined();
  });

  it('imports neither Chart.js nor d3', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/browser/shared/register-papa-global.ts'), 'utf8');
    expect(source).not.toMatch(/from ['"](chart\.js[^'"]*|d3)['"]/);
  });
});

describe('registerBrowserGlobals (legacy dashboards)', () => {
  it('still sets Chart, Papa and d3', async () => {
    const { registerBrowserGlobals } = await import('../../src/browser/shared/register-globals.js');
    registerBrowserGlobals();
    expect(globals.Chart).toBeDefined();
    expect(globals.Papa).toBeDefined();
    expect(globals.d3).toBeDefined();
  });
});

describe('main.ts lazy registry', () => {
  const main = readFileSync(resolve(process.cwd(), 'src/browser/main.ts'), 'utf8');

  it.each(FRAMEWORK_VIEWS)('loads the %s view with the chart-only globals', (slug) => {
    const entry = new RegExp(`containerId: '${slug}-dashboard',\\s*loader: \\(\\) => loadFrameworkView\\(`);
    expect(main).toMatch(entry);
  });

  it('loads the Parties page on the framework (US-0106 U8)', () => {
    expect(main).toMatch(/containerId: 'party-dashboard',\s*loader: \(\) => loadFrameworkView\(/);
  });

  it('loads the Ministers page on the framework (US-0106 U11)', () => {
    expect(main).toMatch(/containerId: 'ministry-dashboard',\s*loader: \(\) => loadFrameworkView\(\(\) => import\('\.\/dashboard-views\/pages\/ministers\.js'\)\)/);
  });

  it('loads the Politician page on the framework, and no longer the old module (US-0106 U12)', () => {
    expect(main).toMatch(/containerId: 'politician-dashboard',\s*loader: \(\) => loadFrameworkView\(\(\) => import\('\.\/dashboard-views\/pages\/politician\.js'\)\)/);
    expect(main).not.toMatch(/dashboards\/politician-dashboard\.js/);
  });

  it('loads the Risk page on the framework, and no longer the old module (US-0106 U17)', () => {
    expect(main).toMatch(/containerId: 'risk-dashboard',\s*loader: \(\) => loadFrameworkView\(\(\) => import\('\.\/dashboard-views\/pages\/risk\.js'\)\)/);
    expect(main).not.toMatch(/dashboards\/risk-dashboard\.js/);
  });
});
