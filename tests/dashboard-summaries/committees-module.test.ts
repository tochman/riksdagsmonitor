/**
 * @file tests/dashboard-summaries/committees-module.test.ts
 * @description The Committees builder module (US-0106 U10, US9.1, AC9.1.1):
 * found in `modules/` by file pattern, it writes four prepared files from the
 * yearly committee documents and the committee decisions: documents per
 * committee and year, reports decided per year with the share settled by a
 * vote, reports per committee and quarter, and each committee's newest
 * decided reports with how they were decided and a link. Each file is checked
 * against the 1 MB limit and dated in `data-dates.json`. Fixtures use the
 * exports' real column names, committee codes and made-up report titles.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES,
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  SUMMARY_MODULES,
  buildDashboardSummaries,
  type DataDatesFile,
} from '../../scripts/build-dashboard-summaries.js';
import { COMMITTEES_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/committees.js';

const NOW = new Date('2026-12-08T12:00:00Z');

const DECISIONS_HEADER = 'embedded_id_id,title,header,embedded_id_hangar_id,committee_report,rm,end_number,'
  + 'embedded_id_issue_nummer,org,created_date,public_date,committee_proposal_url_xml,decision_type,ballot_id,'
  + 'against_proposal_parties,against_proposal_number,winner';

interface PointFixture {
  readonly id: string;
  readonly title: string;
  readonly report: string;
  readonly rm: string;
  readonly org: string;
  readonly created: string;
  readonly published: string;
  readonly type: string;
  readonly winner: string;
}

function decisionLine(p: PointFixture): string {
  const url = p.id ? `https://data.riksdagen.se/utskottsforslag/${p.id}` : '';
  return [p.id, p.title, 'Point', '1', p.report, p.rm, '0', '1', p.org, p.created, p.published, url, p.type, '', '', '0', p.winner].join(',');
}

const sou = (report: string, rm: string, created: string, published: string, type: string, winner: string): PointFixture => ({
  id: `${rm === '2025/26' ? 'HD01' : 'HC01'}${report}`, title: `Report ${report}`, report, rm, org: 'SOU', created, published, type, winner,
});

/** One decision point per line; SoU1 repeats in two sessions, SoU6 is not decided yet, KU has nothing decided. */
const POINTS: readonly PointFixture[] = [
  sou('SoU1', '2024/25', '2025-03-01', '2025-03-10', 'acklamation', 'utskottet'),
  sou('SoU1', '2024/25', '2025-03-01', '2025-03-10', 'röstning', 'utskottet'),
  sou('SoU2', '2024/25', '2025-04-20', '2025-05-02', 'acklamation', 'utskottet'),
  sou('SoU3', '2024/25', '2025-05-20', '2025-06-01', 'röstning', 'reservation 1'),
  sou('SoU4', '2025/26', '2025-08-20', '2025-09-01', 'acklamation', 'utskottet'),
  sou('SoU5', '2025/26', '2025-09-20', '2025-10-01', 'acklamation', 'utskottet'),
  sou('SoU6', '2025/26', '2025-10-20', '2025-11-01', '', ''),
  sou('SoU7', '2025/26', '2026-01-20', '2026-02-01', 'acklamation', 'utskottet'),
  sou('SoU1', '2025/26', '2026-02-20', '2026-03-01', 'acklamation', 'utskottet'),
  { id: 'HC01TU1', title: 'Report TU1', report: 'TU1', rm: '2024/25', org: 'TU', created: '2024-11-20', published: '2024-12-01', type: 'röstning', winner: 'utskottet' },
  { id: '', title: 'Report TU2', report: 'TU2', rm: '2024/25', org: 'TU', created: '2024-11-21', published: '2024-12-02', type: 'acklamation', winner: 'utskottet' },
  { id: 'HC01KU1', title: 'Report KU1', report: 'KU1', rm: '2024/25', org: 'KU', created: '2025-03-20', published: '2025-04-01', type: '-', winner: '' },
  { id: 'HC01JuSoU1', title: 'Report JuSoU1', report: 'JuSoU1', rm: '2024/25', org: 'JUSOU', created: '2025-03-20', published: '2025-04-01', type: 'acklamation', winner: 'utskottet' },
];

const DOCUMENTS = [
  'year,committee,doc_count',
  '2021,SoU,600',
  '2021,SfU,280',
  '2025,SoU,550',
  '2025,SfU,170',
  '2025,FIU,10',
  '2025,FiU,5',
  '2025,Finansdepartementet,40',
  '2026,SoU,40',
].join('\n');

let ciaDir: string;
let outDir: string;

function writeSources(decisions: string = [DECISIONS_HEADER, ...POINTS.map(decisionLine)].join('\n')): void {
  writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDocuments), `${DOCUMENTS}\n`, 'utf8');
  writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDecisions), `${decisions}\n`, 'utf8');
}

/** A written file's lines, header first. */
function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): void {
  buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'committees-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Committees builder module', () => {
  it('is found in modules/ by file pattern and writes its 4 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('committees');
    const written = buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
    expect(written.map((w) => w.file).sort()).toEqual(Object.values(COMMITTEES_OUTPUTS).sort());
    expect(Object.values(COMMITTEES_OUTPUTS).sort()).toEqual([
      'committees-decisions.csv', 'committees-documents.csv', 'committees-latest.csv', 'committees-quarters.csv',
    ]);
  });

  it('sums the documents per committee and complete year, with one code per committee', () => {
    build();
    expect(lines(COMMITTEES_OUTPUTS.documents)).toEqual([
      'committee,year,documents',
      'SfU,2021,280',
      'SoU,2021,600',
      'FiU,2025,15',
      'SfU,2025,170',
      'SoU,2025,550',
    ]);
  });

  it('counts the reports decided, the decisions and those settled by a vote per year from decision_type', () => {
    build();
    expect(lines(COMMITTEES_OUTPUTS.decisions)).toEqual([
      'year,reports_decided,decisions,by_vote,committee_won',
      '2024,2,2,1,2',
      '2025,5,6,2,5',
      '2026,2,2,0,2',
    ]);
    expect(lines(COMMITTEES_OUTPUTS.quarters)).toEqual([
      'committee,year,quarter,reports',
      'TU,2024,4,2',
      'KU,2025,1,1',
      'SoU,2025,1,1',
      'SoU,2025,2,2',
      'SoU,2025,3,2',
      'SoU,2025,4,1',
    ]);
  });

  it('keeps the 5 newest decided reports per committee, newest first, with how each was decided and whether the committee won', () => {
    build();
    const rows = lines(COMMITTEES_OUTPUTS.latest);
    expect(rows[0]).toBe('committee,report,title,date,decided,committee_won,link');
    const sou = rows.filter((row) => row.startsWith('SoU,')).map((row) => row.split(',').slice(1, 6).join(','));
    expect(sou).toEqual([
      'SoU1,Report SoU1,2026-03-01,acclamation,yes',
      'SoU7,Report SoU7,2026-02-01,acclamation,yes',
      'SoU5,Report SoU5,2025-10-01,acclamation,yes',
      'SoU4,Report SoU4,2025-09-01,acclamation,yes',
      'SoU3,Report SoU3,2025-06-01,vote,no',
    ]);
    expect(rows.some((row) => row.startsWith('KU,'))).toBe(false);
    expect(rows.some((row) => row.includes('JuSoU1'))).toBe(false);
  });

  it('builds each latest row\'s link from embedded_id_id, and leaves it empty without an id', () => {
    build();
    const rows = lines(COMMITTEES_OUTPUTS.latest);
    expect(rows.find((row) => row.startsWith('SoU,SoU7,'))?.split(',').at(-1)).toBe('https://data.riksdagen.se/dokument/HD01SoU7.html');
    expect(rows.find((row) => row.startsWith('TU,TU1,'))?.split(',').at(-1)).toBe('https://data.riksdagen.se/dokument/HC01TU1.html');
    expect(rows.find((row) => row.startsWith('TU,TU2,'))?.split(',').at(-1)).toBe('');
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    const header = DECISIONS_HEADER.replace(',winner', ',outcome');
    writeSources([header, ...POINTS.map(decisionLine)].join('\n'));
    expect(build).toThrow(DASHBOARD_SUMMARY_SOURCES.committeeDecisions);
    expect(build).toThrow('missing column "winner"');
  });

  it('keeps every file under 1 MB, and reads the decisions with its own parser when another module read them first', () => {
    const workload = SUMMARY_MODULES.find((m) => m.id === 'committee-workload')!;
    const written = buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [workload, summaryModule] });
    for (const file of Object.values(COMMITTEES_OUTPUTS)) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
    expect(lines(COMMITTEES_OUTPUTS.decisions)[2]).toBe('2025,5,6,2,5');
  });

  it('dates the decisions and latest files by the newest decision, the documents and quarters files by the newest full year', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    const decisions = DASHBOARD_SUMMARY_SOURCES.committeeDecisions;
    const documents = DASHBOARD_SUMMARY_SOURCES.committeeDocuments;
    expect(dates[COMMITTEES_OUTPUTS.decisions]).toEqual({ asOf: '2026-03-01', source: decisions, rule: 'newest-record' });
    expect(dates[COMMITTEES_OUTPUTS.latest]).toEqual({ asOf: '2026-03-01', source: decisions, rule: 'newest-record' });
    expect(dates[COMMITTEES_OUTPUTS.documents]).toEqual({ asOf: '2025-12-31', source: documents, rule: 'newest-full-year' });
    expect(dates[COMMITTEES_OUTPUTS.quarters]).toEqual({ asOf: '2025-12-31', source: decisions, rule: 'newest-full-year' });
  });
});
