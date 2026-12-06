import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// U5 Step 17b (NFR2, AC1.7.1): the hub's legacy CIA charts, with Chart.js and
// D3, moved from `cia-entry.ts` to `cia/hub-charts.ts`, which `cia-entry`
// loads with `import()` when the charts near the viewport. The bootstrap
// contract below now holds for that module.
const HUB_CHARTS = 'src/browser/cia/hub-charts.ts';

describe('CIA dashboard production entry contract', () => {
  it('uses explicit imports so production tree shaking keeps the dashboard bootstrap', () => {
    const charts = readFileSync(resolve(process.cwd(), HUB_CHARTS), 'utf8');

    expect(charts).toContain('registerBrowserGlobals');
    expect(charts).toContain('startDashboard');
    expect(charts).toContain('startDashboard();');
  });

  it('loads the hub charts module with import(), never statically, from cia-entry', () => {
    const entry = readFileSync(resolve(process.cwd(), 'src/browser/cia-entry.ts'), 'utf8');

    expect(entry).toContain("import('./cia/hub-charts.js')");
    expect(entry).not.toMatch(/^import\b[^;]*['"]\.\/cia\/hub-charts\.js['"]/m);
  });

  it('keeps bootstrap ownership explicit without module import side effects', () => {
    const registerGlobals = readFileSync(resolve(process.cwd(), 'src/browser/shared/register-globals.ts'), 'utf8');
    const dashboardInit = readFileSync(resolve(process.cwd(), 'src/browser/cia/dashboard-init.ts'), 'utf8');

    expect(registerGlobals).not.toMatch(/\nregisterBrowserGlobals\(\);/);
    expect(dashboardInit).not.toContain('export async function initDashboard');
    expect(dashboardInit).toContain('export function startDashboard');
  });

  it('marks only the source entry bootstrap as side-effectful for the app build', () => {
    const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'));

    // Both the production entry AND the bootstrap helper must be flagged as
    // side-effectful, otherwise Vite/Rollup tree-shake the bare side-effect
    // import `import './shared/register-globals-bootstrap.js';` from
    // `cia-entry.ts` and Chart.js / D3 are silently dropped from the
    // CIA dashboard bundle. Reproduced 2026-05-13: live
    // `/assets/js/cia-entry-*.js` shipped 3 144 lines (no Chart.js); after
    // adding the bootstrap to `sideEffects` it ships 32 000+ lines and
    // executes `globalThis.Chart = Chart$1;` before any chart renders.
    expect(packageJson.sideEffects).toEqual(
      expect.arrayContaining([
        './src/browser/cia-entry.ts',
        './src/browser/shared/register-globals-bootstrap.ts',
      ]),
    );
    expect(packageJson.sideEffects).not.toContain('./src/browser/cia/dashboard-init.ts');
    expect(packageJson.sideEffects).not.toContain('./src/browser/shared/register-globals.ts');
  });

  it('keeps the bootstrap import on the first line of executable code in the hub charts module', () => {
    const charts = readFileSync(resolve(process.cwd(), HUB_CHARTS), 'utf8');

    // Strip block/line comments, then find first non-empty line.
    const code = charts
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^[ \t]*\/\/.*$/gm, '');
    const firstImport = code.split('\n').map((l) => l.trim()).find((l) => l.length > 0);

    expect(firstImport, 'first executable statement in cia/hub-charts.ts').toMatch(
      /^import\s+['"]\.\.\/shared\/register-globals-bootstrap\.js['"]\s*;?$/,
    );
  });
});
