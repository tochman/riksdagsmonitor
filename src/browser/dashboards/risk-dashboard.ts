/**
 * @module Dashboards/Risk
 * @category Intelligence Analysis - Risk Scoring & Behavioral Anomalies
 *
 * Political Risk Assessment and Anomaly Detection Intelligence Dashboard.
 *
 * Draws the members' risk from the CIA export: a D3.js heat map of each
 * member's real violation count in the five categories the export has
 * (absenteeism, effectiveness, discipline, productivity, collaboration), the
 * distribution of the export's `risk_score`, the early-warning banner and the
 * top 10 by risk score.
 *
 * Risk tiers: CRITICAL 8-10, HIGH 6-8, MEDIUM 4-6, LOW 0-4.
 *
 * Data source: CIA Platform view_politician_risk_summary_sample.csv (403 politicians).
 *
 * ## Invented values removed (US-0106 U3, US2.1, FR2.1)
 *
 * - The heat map no longer spreads one `risk_score` over 45 made-up rules with
 *   a random variation; it shows only the five counted categories.
 * - The 90-day anomaly chart, the party crisis resilience radar and the risk
 *   evolution lines since 2020 were built from random numbers alone, and the
 *   ethics top 10 picked members at random. They had no real source, so they
 *   are not drawn and their cards are hidden (AC2.1.3).
 * - "Last updated" was the page's load time, not the data's date; it is hidden.
 * - A failed risk file shows the failed state, with Try again, on each part
 *   drawn from it. U17 (Risk) redesigns this page.
 *
 * @author Hack23 AB - Political Intelligence Team
 * @license Apache-2.0
 * @version 2.0.0
 * @since 2024
 * @see {@link https://github.com/Hack23/cia|CIA Platform Data Pipeline}

 *
 * @intelligence Political Risk Intelligence Engine — 45-rule risk scoring system analyzing 349 Swedish MPs across behavioral, financial, attendance, and performance dimensions. Implements D3.js heat map (349×45 matrix) with color-coded severity classification (CRITICAL/HIGH/MEDIUM/LOW) and Chart.js trend analytics for risk trajectory monitoring.
 *
 * @business Premium intelligence product — the risk dashboard is the highest-value analytical feature, uniquely differentiating Riksdagsmonitor from basic parliamentary sites. Foundation for premium/enterprise tier with customizable risk rule configuration, alert thresholds, and API-accessible risk scores for institutional subscribers.
 *
 * @marketing Flagship content generator — risk assessments produce shareable, newsworthy content (e.g., "Top 10 highest-risk MPs"). Heat map visualizations are visually compelling for press coverage, social media engagement, and conference presentations. Drives media partnerships and journalist user acquisition.
 * */

import {
  showDataSourceDisclaimer,
  renderChartFailure,
  clearChartFailure,
} from '../shared/index.js';
import { createChart } from '../shared/chart-factory.js';

import { logger } from '../shared/index.js';
import type { CSVRow, ChartTooltipContext } from '../shared/index.js';
import { mountWithCharts } from '../dashboard-framework/mount.js';
import { riskView } from '../dashboard-views/existing/risk.js';
import { d3ValuesTable, headingCaption } from '../dashboard-framework/values-table.js';
import { t as uiText } from '../i18n/index.js';

// D3 is loaded as a global <script> for its DOM manipulation / SVG features.
// Its surface is too broad to retype structurally without forcing @types/d3
// into the browser tsconfig, so we keep one localised `any` here.
 
const d3 = (globalThis as unknown as { d3: typeof import('d3') }).d3;

// ============================================================================
// INTERFACES
// ============================================================================

/** Risk level definition with score range and display properties. */
interface RiskLevelDef {
  readonly min: number;
  readonly max: number;
  readonly color: string;
  readonly label: string;
}

/** All four risk level definitions keyed by tier name. */
interface RiskLevels {
  readonly CRITICAL: RiskLevelDef;
  readonly HIGH: RiskLevelDef;
  readonly MEDIUM: RiskLevelDef;
  readonly LOW: RiskLevelDef;
}

/** Risk level classification string. */
type RiskLevelKey = keyof RiskLevels;

/** One cell of the heat map: a member's real violation count in one category. */
interface RiskScore {
  politician: string;
  politicianId: string;
  party: string;
  rule: number;
  ruleName: string;
  score: number;
  level: RiskLevelKey;
}

/** One member with the export's own risk score. */
interface MemberRisk {
  politician: string;
  politicianId: string;
  party: string;
  score: number;
  level: RiskLevelKey;
}

/** The two views of the export the page draws: per member and per heat-map cell. */
interface RiskDataset {
  members: MemberRisk[];
  cells: RiskScore[];
}

/** A raw politician row from the CIA CSV export. */
interface PoliticianRiskRow {
  [key: string]: string;
  person_id: string;
  first_name: string;
  last_name: string;
  party: string;
  risk_score: string;
  risk_level: string;
}

// ============================================================================
// CONFIGURATION & CONSTANTS
// ============================================================================

const RISK_LEVELS: RiskLevels = {
  CRITICAL: { min: 8.0, max: 10.0, color: '#d32f2f', label: 'Critical' },
  HIGH: { min: 6.0, max: 8.0, color: '#f57c00', label: 'High' },
  MEDIUM: { min: 4.0, max: 6.0, color: '#fbc02d', label: 'Medium' },
  LOW: { min: 0.0, max: 4.0, color: '#388e3c', label: 'Low' },
};

const CIA_DATA_URLS = {
  // Detailed view file with real politician data
  politicianRisk:
    'https://raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/view_politician_risk_summary_sample.csv',
} as const;

/**
 * The heat map's categories: only the five the export counts violations for,
 * each with its column in `view_politician_risk_summary_sample.csv`.
 */
const RISK_RULES: readonly { readonly column: string; readonly name: string }[] = [
  { column: 'absenteeism_violations', name: 'Absenteeism' },
  { column: 'effectiveness_violations', name: 'Effectiveness' },
  { column: 'discipline_violations', name: 'Discipline' },
  { column: 'productivity_violations', name: 'Productivity' },
  { column: 'collaboration_violations', name: 'Collaboration' },
];

/** The parts with no real source left (US-0106 U3, AC2.1.3): hidden, not drawn. */
const REMOVED_PART_IDS: readonly string[] = [
  'anomalyDetectionChart',
  'crisisResilienceChart',
  'riskEvolutionChart',
  'ethicsConcernsList',
];

/** The parts drawn from the risk file; each shows the failed state when it fails. */
const DATA_PART_IDS: readonly string[] = ['riskHeatMap', 'riskDistributionChart', 'electoralRiskList'];

// ============================================================================
// DATA LOADING & UTILITIES
// ============================================================================

function classifyRiskLevel(score: number): RiskLevelKey {
  if (score >= RISK_LEVELS.CRITICAL.min) return 'CRITICAL';
  if (score >= RISK_LEVELS.HIGH.min) return 'HIGH';
  if (score >= RISK_LEVELS.MEDIUM.min) return 'MEDIUM';
  return 'LOW';
}

function getRiskColor(score: number): string {
  const level = classifyRiskLevel(score);
  return RISK_LEVELS[level].color;
}

function parseCSV(text: string): CSVRow[] {
  const papaParser = (globalThis as { Papa?: { parse: (text: string, config: { header: boolean; skipEmptyLines: boolean }) => { data: CSVRow[] } } }).Papa;
  if (papaParser) {
    const parsed = papaParser.parse(text, { header: true, skipEmptyLines: true });
    return parsed.data;
  }
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).filter((l) => l.trim()).map((line) => {
    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: CSVRow = {};
    headers.forEach((header, i) => { row[header] = values[i] ?? ''; });
    return row;
  });
}

async function fetchCIAData(url: string): Promise<PoliticianRiskRow[] | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    return parseCSV(text) as PoliticianRiskRow[];
  } catch (error) {
    logger.warn(`Failed to fetch CIA data from ${url}:`, error);
    return null;
  }
}

/**
 * Fetch politician risk data with local-first strategy: try the bundled
 * `cia-data/politician/view_politician_risk_summary_sample.csv` first, then
 * fall back to the upstream GitHub raw URL. This keeps the risk heat map
 * working when raw.githubusercontent.com is rate-limited or offline.
 */
async function fetchPoliticianRiskData(): Promise<PoliticianRiskRow[] | null> {
  const localUrl = '/cia-data/politician/view_politician_risk_summary_sample.csv';
  const local = await fetchCIAData(localUrl);
  if (local && local.length > 0) {
    logger.debug(`Loaded ${local.length} politicians from local cia-data/`);
    return local;
  }
  logger.debug('Local risk CSV unavailable — falling back to upstream raw URL');
  return fetchCIAData(CIA_DATA_URLS.politicianRisk);
}

/** The member a row describes: id, display name and party. */
function memberOf(row: PoliticianRiskRow, idx: number): Pick<MemberRisk, 'politician' | 'politicianId' | 'party'> {
  return {
    politician: `${row.first_name || 'Unknown'} ${row.last_name || 'Unknown'}`,
    politicianId: row.person_id || `MP_${idx + 1}`,
    party: row.party || 'IND',
  };
}

/** A finite number from a CSV cell, or `null` when the cell holds none. */
function numberIn(value: string | undefined): number | null {
  const parsed = parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * The heat map's cells: for each member, the real violation count from each of
 * the five category columns. A blank cell is left out, never filled in, so the
 * same rows always give the same cells. Exported for its unit tests.
 */
export function buildRiskCells(rows: readonly PoliticianRiskRow[]): RiskScore[] {
  return rows.flatMap((row, idx) => {
    const member = memberOf(row, idx);
    return RISK_RULES.flatMap((rule, ruleIdx) => {
      const count = numberIn(row[rule.column]);
      if (count === null) return [];
      return [{ ...member, rule: ruleIdx, ruleName: rule.name, score: count, level: classifyRiskLevel(count) }];
    });
  });
}

/** Each member with the export's own `risk_score`; a row without one is left out. */
function buildMembers(rows: readonly PoliticianRiskRow[]): MemberRisk[] {
  return rows.flatMap((row, idx) => {
    const score = numberIn(row.risk_score);
    if (score === null) return [];
    return [{ ...memberOf(row, idx), score, level: classifyRiskLevel(score) }];
  });
}

async function loadRiskData(): Promise<RiskDataset | null> {
  logger.debug('Loading CIA politician risk data from view_politician_risk_summary_sample.csv...');

  const rows = await fetchPoliticianRiskData();
  if (!rows || rows.length === 0) {
    logger.error('Failed to load politician risk data');
    return null;
  }

  const dataset: RiskDataset = { members: buildMembers(rows), cells: buildRiskCells(rows) };
  logger.debug(`Loaded ${dataset.members.length} politicians and ${dataset.cells.length} heat-map cells`);
  return dataset.members.length > 0 ? dataset : null;
}

// ============================================================================
// EARLY WARNING SYSTEM
// ============================================================================

function updateEarlyWarnings(riskData: readonly MemberRisk[]): void {
  const criticalMPs = riskData.filter(d => d.level === 'CRITICAL');
  const highRiskMPs = riskData.filter(d => d.level === 'HIGH');

  const warningBanner = document.getElementById('earlyWarnings');
  if (!warningBanner) return;

  if (criticalMPs.length > 0) {
    const uniqueMPs = [...new Set(criticalMPs.map(d => d.politician))];
    warningBanner.className = 'alert-banner critical';

    warningBanner.textContent = '';
    const strong = document.createElement('strong');
    strong.textContent = '⚠️ CRITICAL:';
    warningBanner.appendChild(strong);
    warningBanner.appendChild(
      document.createTextNode(` ${uniqueMPs.length} MPs with risk level ≥8.0 detected `),
    );

    const detailsSpan = document.createElement('span');
    detailsSpan.className = 'alert-details';
    detailsSpan.textContent = 'Immediate review recommended';
    warningBanner.appendChild(detailsSpan);

    warningBanner.setAttribute('aria-live', 'assertive');
  } else if (highRiskMPs.length > 100) {
    warningBanner.className = 'alert-banner high';
    warningBanner.innerHTML = `
      <strong>⚠️ HIGH:</strong> Elevated risk detected across ${highRiskMPs.length} violations (≥6.0)
      <span class="alert-details">Monitoring advised</span>
    `;
    warningBanner.setAttribute('aria-live', 'polite');
  } else {
    warningBanner.className = 'alert-banner normal';
    warningBanner.innerHTML = `
      <strong>✓ NORMAL:</strong> Risk levels within acceptable parameters
      <span class="alert-details">Routine monitoring active</span>
    `;
    warningBanner.setAttribute('aria-live', 'polite');
  }
}

// ============================================================================
// D3.JS HEAT MAP VISUALIZATION
// ============================================================================

function createHeatMap(data: RiskScore[]): void {
  const container = d3.select('#riskHeatMap');
  container.selectAll('*').remove();

  const margin = { top: 80, right: 40, bottom: 60, left: 120 };
  const cellWidth = 15;
  const cellHeight = 15;
  // One column per category the export has, so the cells keep their size.
  const columnsWidth = RISK_RULES.length * cellWidth;
  const width = columnsWidth + margin.left + margin.right;
  const height = 349 * cellHeight + margin.top + margin.bottom;

  const svg = container
    .append('svg')
    .attr('width', '100%')
    .attr('height', 600)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const tooltip = d3
    .select('body')
    .append('div')
    .attr('class', 'heatmap-tooltip')
    .style('position', 'absolute')
    .style('visibility', 'hidden')
    .style('background', 'rgba(0, 0, 0, 0.8)')
    .style('color', 'white')
    .style('padding', '8px')
    .style('border-radius', '4px')
    .style('font-size', '12px')
    .style('pointer-events', 'none')
    .style('z-index', '1000');

  const politicians = [...new Set(data.map(d => d.politician))];
  const rules = [...new Set(data.map(d => String(d.rule)))].sort();

  // Every cell of the heat map as a "Show the values" table (U5, AC4.2.1).
  // It has thousands of rows, so it is built when the reader opens it.
  const host = document.getElementById('riskHeatMap');
  if (host) {
    d3ValuesTable(host, () => ({
      caption: headingCaption(host, 'Risk heat map'),
      columns: [
        uiText('dashboardFramework.labels.member'),
        uiText('dashboardFramework.labels.party'),
        uiText('dashboardFramework.labels.rule'),
        uiText('dashboardFramework.labels.score'),
      ],
      rows: data.map((d) => [d.politician, d.party, d.ruleName, Math.round(d.score * 10) / 10]),
      unit: 'score',
    }));
  }

  const xScale = d3
    .scaleBand()
    .domain(rules)
    .range([0, columnsWidth])
    .padding(0.05);

  const yScale = d3
    .scaleBand()
    .domain(politicians)
    .range([0, 349 * cellHeight])
    .padding(0.05);

  const g = svg
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  const zoom = d3
    .zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, 10])
    .translateExtent([
      [0, 0],
      [columnsWidth, 349 * cellHeight],
    ])
    .on('zoom', (event: { transform: { x: number; y: number; k: number } }) => {
      g.attr(
        'transform',
        `translate(${margin.left + event.transform.x},${margin.top + event.transform.y}) scale(${event.transform.k})`,
      );
    });

  svg.call(zoom);

  const resetBtn = document.getElementById('resetZoom');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      svg.transition().duration(750).call(zoom.transform, d3.zoomIdentity);
    });
  }

  const cells = g
    .selectAll('.cell')
    .data(data)
    .enter()
    .append('rect')
    .attr('class', 'cell')
    .attr('x', (d: RiskScore) => xScale(String(d.rule)) ?? 0)
    .attr('y', (d: RiskScore) => yScale(d.politician) ?? 0)
    .attr('width', xScale.bandwidth())
    .attr('height', yScale.bandwidth())
    .attr('fill', (d: RiskScore) => getRiskColor(d.score))
    .attr('stroke', '#fff')
    .attr('stroke-width', 0.5)
    .attr('tabindex', '0')
    .attr('role', 'button')
    .attr('aria-label', (d: RiskScore) => `${d.politician} - ${d.ruleName}: Risk ${d.score.toFixed(2)}`)
    .style('cursor', 'pointer')
    .on('keydown', function (this: SVGRectElement, event: KeyboardEvent, d: RiskScore) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        d3.select(this).dispatch('click', { bubbles: true, cancelable: true, detail: { d, element: this } });
      }
    })
    .on('mouseover', function (this: SVGRectElement, _event: MouseEvent, d: RiskScore) {
      tooltip
        .style('visibility', 'visible')
        .html(
          `<strong>${d.politician}</strong> (${d.party})<br>` +
          `<strong>${d.ruleName}</strong><br>` +
          `Risk Score: <strong>${d.score.toFixed(2)}</strong><br>` +
          `Level: <strong>${d.level}</strong>`,
        );
      d3.select(this).attr('stroke', '#000').attr('stroke-width', 2);
    })
    .on('mousemove', function (this: SVGRectElement, event: MouseEvent) {
      tooltip
        .style('top', `${event.pageY - 10}px`)
        .style('left', `${event.pageX + 10}px`);
    })
    .on('mouseout', function (this: SVGRectElement) {
      tooltip.style('visibility', 'hidden');
      d3.select(this).attr('stroke', '#fff').attr('stroke-width', 0.5);
    })
    .on('click', function (this: SVGRectElement, _event: MouseEvent, d: RiskScore) {
      const triggerElement = this as unknown as HTMLElement;
      let detailsPanel = d3.select('#risk-details-panel');
      if (detailsPanel.empty()) {
        const panel = d3
          .select('body')
          .append('div')
          .attr('id', 'risk-details-panel')
          .attr('role', 'dialog')
          .attr('aria-labelledby', 'risk-details-title')
          .style('position', 'fixed')
          .style('top', '50%')
          .style('left', '50%')
          .style('transform', 'translate(-50%, -50%)')
          .style('background', 'var(--card-bg)')
          .style('border', '2px solid var(--primary-color)')
          .style('padding', '2rem')
          .style('border-radius', '8px')
          .style('box-shadow', '0 4px 20px rgba(0, 0, 0, 0.3)')
          .style('z-index', '10000')
          .style('max-width', '500px')
          .style('display', 'none');

        panel.append('h3').attr('id', 'risk-details-title').text('Risk Details');
        panel.append('div').attr('class', 'risk-details-content');
        panel.append('button').attr('class', 'btn').style('margin-top', '1rem').text('Close');

        void panel;
      }

      const panel = d3.select('#risk-details-panel');
      const content = panel.select('.risk-details-content');
      content.html('');

      const createField = (label: string, value: string): HTMLParagraphElement => {
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = `${label}:`;
        p.appendChild(strong);
        p.appendChild(document.createTextNode(` ${value}`));
        return p;
      };

      const contentNode = content.node() as HTMLElement;
      contentNode.appendChild(createField('Politician', d.politician));
      contentNode.appendChild(createField('Rule', d.ruleName));
      contentNode.appendChild(createField('Risk Score', d.score.toFixed(2)));
      contentNode.appendChild(createField('Level', d.level));
      contentNode.appendChild(createField('Party', d.party));

      panel.style('display', 'block');

      panel.select('button').on('click', () => {
        panel.style('display', 'none');
        triggerElement.focus();
      });

      (panel.select('button').node() as HTMLElement)?.focus();
    });

  g.append('g')
    .selectAll('text')
    .data(rules)
    .enter()
    .append('text')
    .attr('x', (d: string) => (xScale(d) ?? 0) + xScale.bandwidth() / 2)
    .attr('y', -10)
    .attr('text-anchor', 'middle')
    .attr('font-size', '10px')
    .attr('fill', 'currentColor')
    .text((d: string) => d.replace('Rule_', 'R'));

  g.append('g')
    .selectAll('text')
    .data(politicians.filter((_: string, i: number) => i % 10 === 0))
    .enter()
    .append('text')
    .attr('x', -10)
    .attr('y', (d: string) => yScale(d)! + yScale.bandwidth() / 2)
    .attr('text-anchor', 'end')
    .attr('alignment-baseline', 'middle')
    .attr('font-size', '10px')
    .attr('fill', 'currentColor')
    .text((d: string) => d);

  createLegend();

  const filterCheckbox = document.getElementById('filterHighRisk') as HTMLInputElement | null;
  if (filterCheckbox) {
    filterCheckbox.addEventListener('change', (e: Event) => {
      const checked = (e.target as HTMLInputElement).checked;
      if (checked) {
        cells.style('opacity', (d: RiskScore) => (d.score >= 6.0 ? 1 : 0.1));
      } else {
        cells.style('opacity', 1);
      }
    });
  }

  const ruleFilter = document.getElementById('riskRuleFilter') as HTMLSelectElement | null;
  if (ruleFilter) {
    rules.forEach((rule: string) => {
      const option = document.createElement('option');
      option.value = rule;
      option.textContent = rule.replace('Rule_', 'Risk Rule ');
      ruleFilter.appendChild(option);
    });

    ruleFilter.addEventListener('change', (e: Event) => {
      const value = (e.target as HTMLSelectElement).value;
      if (value === '') {
        cells.style('opacity', 1);
      } else {
        cells.style('opacity', (d: RiskScore) => (String(d.rule) === value ? 1 : 0.1));
      }
    });
  }
}

function createLegend(): void {
  const legendContainer = document.getElementById('heatMapLegend');
  if (!legendContainer) return;
  legendContainer.innerHTML = '';

  const legendItems: Array<{ label: string; color: string }> = [
    { label: 'Critical (8.0-10.0)', color: RISK_LEVELS.CRITICAL.color },
    { label: 'High (6.0-8.0)', color: RISK_LEVELS.HIGH.color },
    { label: 'Medium (4.0-6.0)', color: RISK_LEVELS.MEDIUM.color },
    { label: 'Low (0.0-4.0)', color: RISK_LEVELS.LOW.color },
  ];

  legendItems.forEach(item => {
    const div = document.createElement('div');
    div.style.display = 'inline-flex';
    div.style.alignItems = 'center';
    div.style.marginRight = '20px';

    const colorBox = document.createElement('span');
    colorBox.style.width = '20px';
    colorBox.style.height = '20px';
    colorBox.style.backgroundColor = item.color;
    colorBox.style.marginRight = '8px';
    colorBox.style.border = '1px solid #ddd';

    const label = document.createElement('span');
    label.textContent = item.label;

    div.appendChild(colorBox);
    div.appendChild(label);
    legendContainer.appendChild(div);
  });
}

// ============================================================================
// CHART.JS VISUALIZATIONS
// ============================================================================

function createRiskDistributionChart(data: readonly MemberRisk[]): void {
  const canvas = document.getElementById('riskDistributionChart') as HTMLCanvasElement | null;
  if (!canvas) return;

  const buckets: Record<string, number> = {
    '0-4': data.filter(d => d.score < 4).length,
    '4-6': data.filter(d => d.score >= 4 && d.score < 6).length,
    '6-8': data.filter(d => d.score >= 6 && d.score < 8).length,
    '8-10': data.filter(d => d.score >= 8).length,
  };

  createChart(canvas, {
    type: 'bar',
    data: {
      labels: Object.keys(buckets),
      datasets: [
        {
          label: 'Number of Violations',
          data: Object.values(buckets),
          backgroundColor: [
            RISK_LEVELS.LOW.color,
            RISK_LEVELS.MEDIUM.color,
            RISK_LEVELS.HIGH.color,
            RISK_LEVELS.CRITICAL.color,
          ],
          borderColor: '#fff',
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label(context: ChartTooltipContext) {
              const total = Object.values(buckets).reduce((a, b) => a + b, 0);
              const percentage = ((context.parsed.y / total) * 100).toFixed(1);
              return `${context.parsed.y} violations (${percentage}%)`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Number of Violations' },
        },
        x: {
          title: { display: true, text: 'Risk Score Range' },
        },
      },
    },
  } as unknown as Parameters<typeof createChart>[1]);
}

// ============================================================================
// TOP 10 LIST AND HIDDEN PARTS
// ============================================================================

/**
 * The ten members with the highest export risk score, one item each, built
 * with DOM methods so a name is always shown as text.
 */
function createTop10Lists(members: readonly MemberRisk[]): void {
  const electoralList = document.getElementById('electoralRiskList');
  if (!electoralList) return;
  electoralList.replaceChildren();

  const electoralData = [...members].sort((a, b) => b.score - a.score).slice(0, 10);
  if (electoralData.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state-item';
    li.textContent = 'No electoral risk data available';
    electoralList.appendChild(li);
    return;
  }
  electoralData.forEach(d => {
    const li = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = d.politician;
    const riskPercent = ((d.score / 10) * 100).toFixed(0);
    li.append(name, document.createTextNode(` (${d.party}) - Electoral Risk: ${riskPercent}%`));
    electoralList.appendChild(li);
  });
}

/**
 * Hide the cards of the parts with no real source left (the 90-day anomaly
 * chart, crisis resilience, risk evolution and the ethics top 10), so the
 * page shows no empty card in their place (AC2.1.3).
 */
function hideRemovedParts(): void {
  REMOVED_PART_IDS.forEach((id) => {
    const card = document.getElementById(id)?.closest<HTMLElement>('.chart-card');
    if (card) card.hidden = true;
  });
}

/** The elements of the parts drawn from the risk file. */
function dataParts(): HTMLElement[] {
  return DATA_PART_IDS
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null);
}

/** The risk file failed: each part drawn from it shows the failed state. */
function showLoadFailure(): void {
  const retry = (): void => {
    dataParts().forEach(clearChartFailure);
    drawCharts().catch((err) =>
      logger.error('Retry failed during risk dashboard re-initialization:', err),
    );
  };
  dataParts().forEach((target) => renderChartFailure(
    target,
    uiText('dashboardFramework.loadError'),
    retry,
    uiText('dashboardFramework.retry'),
  ));
}

// ============================================================================
// PUBLIC INIT
// ============================================================================

/**
 * Initialize the Risk Assessment & Anomaly Detection dashboard.
 *
 * Loads CIA Platform politician risk data, builds the heat map of the five
 * counted categories, the risk distribution chart, the early warning banner
 * and the top-10 list.
 *
 * This function is the single entry-point; callers should invoke it after
 * the relevant DOM section has been rendered.
 */
export async function init(): Promise<void> {
  await mountWithCharts(riskView, drawCharts);
}

/** The dashboard's other charts, under "More charts". */
async function drawCharts(): Promise<void> {
  logger.debug('Initializing Risk Assessment Dashboard...');
  hideRemovedParts();

  const dataset = await loadRiskData();
  if (!dataset) {
    logger.error('Dashboard initialization failed - no data available');
    showLoadFailure();
    return;
  }
  logger.debug(`✅ Successfully loaded CIA data: ${dataset.members.length} members`);

  const riskDashboard = document.getElementById('risk-dashboard');
  if (riskDashboard) {
    showDataSourceDisclaimer(riskDashboard, 'live');
  }
  updateEarlyWarnings(dataset.members);
  createHeatMap(dataset.cells);
  createRiskDistributionChart(dataset.members);
  createTop10Lists(dataset.members);

  logger.debug('✅ Dashboard initialized successfully with real CIA intelligence data');
}
