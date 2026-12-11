/**
 * @module Tests/Dashboards/NoInventedValues
 * @description Guard for US-0106 U3 (US2.1, AC2.1.1; FR2.1): no dashboard
 * module may invent a value. It reads the source text of every module under
 * `src/browser/dashboards/` and `src/browser/dashboard-views/`, so a new
 * invented value added by any later unit fails here too.
 *
 * Comments are stripped before the checks, so a module header may name what
 * was removed without tripping the guard.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it, expect } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const DASHBOARD_DIRS = ['src/browser/dashboards', 'src/browser/dashboard-views'];

/** Every `.ts` file below `dir`, as absolute paths. */
function tsFilesUnder(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...tsFilesUnder(path));
    else if (name.endsWith('.ts')) files.push(path);
  }
  return files;
}

/** Source text without block comments and whole-line `//` comments. */
function codeOf(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
}

const modules = DASHBOARD_DIRS.flatMap((dir) => tsFilesUnder(join(ROOT, dir)))
  .map((path) => ({ file: relative(ROOT, path), code: codeOf(path) }));

/** Files whose code matches `pattern`. */
function filesMatching(pattern: RegExp): string[] {
  return modules.filter((m) => pattern.test(m.code)).map((m) => m.file);
}

describe('Dashboards invent no values (US2.1, FR2.1)', () => {
  it('finds the dashboard modules it guards', () => {
    expect(modules.length).toBeGreaterThan(10);
  });

  it('no dashboard module calls Math.random()', () => {
    expect(filesMatching(/Math\.random\s*\(/)).toEqual([]);
  });

  it('no dashboard module defines or calls mock or fallback data generators', () => {
    expect(filesMatching(/\b(generateMock\w*|generateFallbackData|useMockData)\b/)).toEqual([]);
  });

  it('the Parties view shows no "last updated" built from the current date, and the old module is gone (US-0106 U8)', () => {
    expect(modules.find((m) => m.file.endsWith('dashboards/party-dashboard.ts'))).toBeUndefined();
    const parties = modules.filter((m) => /dashboard-views\/(existing|summaries|pages)\/parties[\w-]*\.ts$/.test(m.file));
    expect(parties.length).toBeGreaterThanOrEqual(5);
    for (const party of parties) expect(party.code, party.file).not.toMatch(/new Date\(\s*\)|Date\.now\(/);
  });

  it('the Coalitions views show no date built from the current date, and the old module is gone (US-0106 U9)', () => {
    expect(modules.find((m) => m.file.endsWith('dashboards/coalition-dashboard.ts'))).toBeUndefined();
    const coalitions = modules.filter((m) => /dashboard-views\/(existing|summaries|pages)\/coalitions[\w-]*\.ts$/.test(m.file));
    expect(coalitions.length).toBeGreaterThanOrEqual(5);
    for (const view of coalitions) expect(view.code, view.file).not.toMatch(/new Date\(\s*\)|Date\.now\(/);
  });

  it('the Ministers views show no date built from the current date, and the old module is gone (US-0106 U11)', () => {
    expect(modules.find((m) => m.file.endsWith('dashboards/ministry-dashboard.ts'))).toBeUndefined();
    const ministers = modules.filter((m) => /dashboard-views\/(existing|summaries|pages)\/ministers[\w-]*\.ts$/.test(m.file));
    expect(ministers.length).toBeGreaterThanOrEqual(5);
    for (const view of ministers) expect(view.code, view.file).not.toMatch(/new Date\(\s*\)|Date\.now\(|Math\.random\(/);
  });

  it('the Politician views show no date built from the current date, and the old module is gone (US-0106 U12)', () => {
    expect(modules.find((m) => m.file.endsWith('dashboards/politician-dashboard.ts'))).toBeUndefined();
    const politician = modules.filter((m) => /dashboard-views\/(existing|summaries|pages)\/politician[\w-]*\.ts$/.test(m.file));
    expect(politician.length).toBeGreaterThanOrEqual(6);
    for (const view of politician) expect(view.code, view.file).not.toMatch(/new Date\(\s*\)|Date\.now\(|Math\.random\(/);
  });

  it('the Risk views show no date built from the current date, and the old module is gone (US-0106 U17)', () => {
    expect(modules.find((m) => m.file.endsWith('dashboards/risk-dashboard.ts'))).toBeUndefined();
    const risk = modules.filter((m) => /dashboard-views\/(existing|summaries|pages)\/risk[\w-]*\.ts$/.test(m.file));
    expect(risk.length).toBeGreaterThanOrEqual(5);
    for (const view of risk) expect(view.code, view.file).not.toMatch(/new Date\(\s*\)|Date\.now\(|Math\.random\(/);
  });

  it('no dashboard module passes a synthetic or mock source to the disclaimer', () => {
    const offenders = modules
      .filter((m) => m.code.includes('showDataSourceDisclaimer('))
      .filter((m) => /'(synthetic|mock)'/.test(m.code))
      .map((m) => m.file);
    expect(offenders).toEqual([]);
  });
});
