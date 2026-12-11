/**
 * @file tests/dashboard-summaries/committee-workload-module.test.ts
 * @description The Committee workload builder module (US-0106 U7, US6.1,
 * AC6.1.2): found in `modules/` by file pattern, it writes
 * `committee-workload.csv` from the yearly committee documents and the
 * committee decisions, with the same columns and rows as before (year,
 * committee, received, reported). The file is dated by the newest
 * publication date among the reports of the newest full year, rule
 * `newest-record`, so a later partial year is passed over. Both exports'
 * columns are checked first, and the file is checked against the 1 MB limit.
 * Fixtures use both exports' real headers; the reports and counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES as SOURCES,
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  SUMMARY_MODULES,
  SUMMARY_OUTPUTS,
  buildDashboardSummaries,
  type DataDatesFile,
} from '../../scripts/build-dashboard-summaries.js';
import { summaryModule } from '../../scripts/build-dashboard-summaries/modules/committee-workload.js';

const NOW = new Date('2026-12-10T12:00:00Z');

/** The real header of `distribution_annual_committee_documents.csv`. */
const DOCUMENTS_HEADER = 'year,committee,doc_count';

/** The real header of `view_riksdagen_committee_decisions.csv`. */
const DECISIONS_HEADER = 'embedded_id_id,title,header,embedded_id_hangar_id,committee_report,rm,end_number,embedded_id_issue_nummer,'
  + 'org,created_date,public_date,committee_proposal_url_xml,decision_type,ballot_id,against_proposal_parties,against_proposal_number,winner';

interface Report {
  readonly report: string;
  readonly rm: string;
  readonly org: string;
  readonly published: string;
  /** Decision points of the report; each is a row, the report counts once. */
  readonly points?: number;
}

/**
 * 2025, the newest full year: KU2 is published last (2025-12-29), FIU2 has
 * two decision points, UFÖU1 is the joint committee. 2026, a partial year:
 * a report published later (2026-05-28), passed over for the date.
 */
const REPORTS: readonly Report[] = [
  { report: 'KU1', rm: '2024/25', org: 'KU', published: '2025-03-10' },
  { report: 'KU2', rm: '2025/26', org: 'KU', published: '2025-12-29' },
  { report: 'FiU2', rm: '2025/26', org: 'FIU', published: '2025-11-20', points: 2 },
  { report: 'UFöU1', rm: '2024/25', org: 'UFÖU', published: '2025-05-02' },
  { report: 'JuU5', rm: '2025/26', org: 'JUU', published: '2026-05-28' },
  { report: 'SoU1', rm: '2023/24', org: 'SOU', published: '2024-02-01' },
];

const DOCUMENTS = ['2024,SoU,80', '2025,KU,321', '2025,FiU,174', '2025,UFöU,3', '2026,JuU,120'];

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

function decisionRows(reports: readonly Report[]): string[] {
  return reports.flatMap((r) => Array.from({ length: r.points ?? 1 }, (_v, i) => line(DECISIONS_HEADER, {
    embedded_id_id: `H${r.report}`, title: 'Betänkande', header: `Punkt ${i + 1}`, committee_report: r.report, rm: r.rm,
    embedded_id_issue_nummer: i + 1, org: r.org, created_date: r.published, public_date: r.published, decision_type: 'acklamation',
  })));
}

let ciaDir: string;
let outDir: string;

function writeExports(reports = REPORTS, documentsHeader = DOCUMENTS_HEADER, decisionsHeader = DECISIONS_HEADER): void {
  writeFileSync(join(ciaDir, SOURCES.committeeDocuments), `${[documentsHeader, ...DOCUMENTS].join('\n')}\n`, 'utf8');
  // A renamed header column keeps its place, so the rows still line up.
  writeFileSync(join(ciaDir, SOURCES.committeeDecisions), `${[decisionsHeader, ...decisionRows(reports)].join('\n')}\n`, 'utf8');
}

function build(now = NOW): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now, modules: [summaryModule] });
}

function dates(): DataDatesFile['files'] {
  return (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'committee-workload-module-'));
  outDir = join(ciaDir, 'summaries');
  writeExports();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Committee workload builder module', () => {
  it('is found in modules/ by file pattern and writes its file', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('committee-workload');
    expect(build().map((w) => w.file)).toEqual([SUMMARY_OUTPUTS.committeeWorkload]);
    expect(SUMMARY_OUTPUTS.committeeWorkload).toBe('committee-workload.csv');
  });

  it('dates the file by the newest report of the newest full year, rule newest-record, passing over a later partial year', () => {
    build();
    expect(dates()[SUMMARY_OUTPUTS.committeeWorkload])
      .toEqual({ asOf: '2025-12-29', source: SOURCES.committeeDecisions, rule: 'newest-record' });
    // Before 2025 has ended, 2024 is the newest full year.
    build(new Date('2025-06-01T00:00:00Z'));
    expect(dates()[SUMMARY_OUTPUTS.committeeWorkload]?.asOf).toBe('2024-02-01');
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeExports(REPORTS, DOCUMENTS_HEADER, DECISIONS_HEADER.replace(',public_date,', ',published,'));
    expect(() => build()).toThrow(SOURCES.committeeDecisions);
    expect(() => build()).toThrow('missing column "public_date"');
    writeExports(REPORTS, DOCUMENTS_HEADER.replace('doc_count', 'documents'));
    expect(() => build()).toThrow(SOURCES.committeeDocuments);
    expect(() => build()).toThrow('missing column "doc_count"');
  });

  it('keeps the file under 1 MB', () => {
    const entry = build().find((w) => w.file === SUMMARY_OUTPUTS.committeeWorkload);
    expect(entry).toBeDefined();
    expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
  });

  it('writes the rows unchanged: year, committee, received and reported, a report counted once', () => {
    build();
    expect(readFileSync(join(outDir, SUMMARY_OUTPUTS.committeeWorkload), 'utf8').trim().split('\n')).toEqual([
      'year,committee,received,reported',
      '2024,SOU,80,1',
      '2025,FIU,174,1',
      '2025,KU,321,2',
      '2025,UFÖU,3,1',
      '2026,JUU,120,1',
    ]);
  });
});
