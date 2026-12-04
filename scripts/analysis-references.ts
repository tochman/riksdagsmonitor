/**
 * @module analysis-references
 * @description Generates the "📊 Analysis & Sources" HTML section for news articles.
 *
 * Scans `analysis/daily/{date}/{subfolder}/` for all existing analysis files and
 * builds a complete HTML block with links to each file on GitHub. This ensures
 * every generated article includes links to ALL analysis files created for that
 * specific generation run, making article–analysis traceability deterministic.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import type { Language } from './types/language.js';
import { escapeHtml } from './html-utils.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Base GitHub blob URL for linking to analysis files */
const GITHUB_BLOB_BASE = 'https://github.com/Hack23/riksdagsmonitor/blob/main';

/** Base GitHub tree URL for linking to analysis directories */
const GITHUB_TREE_BASE = 'https://github.com/Hack23/riksdagsmonitor/tree/main';

/** Strict YYYY-MM-DD format guard to prevent path traversal. */
const DATE_FORMAT_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Known analysis file display metadata: label and emoji prefix. */
const KNOWN_ANALYSIS_FILES: ReadonlyArray<{
  filename: string;
  emoji: string;
  labels: Record<Language, string>;
}> = [
  {
    filename: 'synthesis-summary.md',
    emoji: '📋',
    labels: {
      en: 'Synthesis Summary', sv: 'Syntessammanfattning',
    },
  },
  {
    filename: 'swot-analysis.md',
    emoji: '💪',
    labels: {
      en: 'SWOT Analysis', sv: 'SWOT-analys',
    },
  },
  {
    filename: 'risk-assessment.md',
    emoji: '⚠️',
    labels: {
      en: 'Risk Assessment', sv: 'Riskbedömning',
    },
  },
  {
    filename: 'threat-analysis.md',
    emoji: '🎭',
    labels: {
      en: 'Threat Analysis', sv: 'Hotanalys',
    },
  },
  {
    filename: 'stakeholder-perspectives.md',
    emoji: '👥',
    labels: {
      en: 'Stakeholder Perspectives', sv: 'Intressentperspektiv',
    },
  },
  {
    filename: 'significance-scoring.md',
    emoji: '📈',
    labels: {
      en: 'Significance Scoring', sv: 'Betydelsepoäng',
    },
  },
  {
    filename: 'classification-results.md',
    emoji: '🏷️',
    labels: {
      en: 'Classification Results', sv: 'Klassificeringsresultat',
    },
  },
  {
    filename: 'cross-reference-map.md',
    emoji: '🔗',
    labels: {
      en: 'Cross-Reference Map', sv: 'Korsreferenskarta',
    },
  },
  {
    filename: 'data-download-manifest.md',
    emoji: '📥',
    labels: {
      en: 'Data Download Manifest', sv: 'Datanedladdningsmanifest',
    },
  },
  // -------------------------------------------------------------------------
  // Reference-grade files (methodology guide v5.1, Rule 7).
  // Present in exemplar runs (e.g., analysis/daily/2026-04-17/realtime-1434).
  // -------------------------------------------------------------------------
  {
    filename: 'README.md',
    emoji: '🗂️',
    labels: {
      en: 'Dossier Index', sv: 'Dossierinnehåll',
    },
  },
  {
    filename: 'executive-brief.md',
    emoji: '🎯',
    labels: {
      en: 'Executive Brief', sv: 'Ledningsbriefing',
    },
  },
  {
    filename: 'scenario-analysis.md',
    emoji: '🎲',
    labels: {
      en: 'Scenario Analysis', sv: 'Scenarioanalys',
    },
  },
  {
    filename: 'comparative-international.md',
    emoji: '🌍',
    labels: {
      en: 'International Comparison', sv: 'Internationell jämförelse',
    },
  },
  {
    filename: 'methodology-reflection.md',
    emoji: '🔬',
    labels: {
      en: 'Methodology Reflection', sv: 'Metodikreflektion',
    },
  },
];

/** Localized methodology link label */
const METHODOLOGY_LABELS: Record<Language, string> = {
  en: 'AI Analysis Methodology', sv: 'AI-analysmetodik',
};

/** Localized section title */
const SECTION_TITLES: Record<Language, string> = {
  en: 'Analysis & Sources', sv: 'Analys och källor',
};

/** Localized intro text */
const INTRO_TEXT: Record<Language, string> = {
  en: 'This article is based on AI-driven political intelligence analysis. Full methodology and analysis files:',
  sv: 'Denna artikel bygger på AI-driven politisk underrättelseanalys. Fullständig metodik och analysfiler:',
};

/** Localized per-document label */
const PER_DOC_LABELS: Record<Language, string> = {
  en: 'Per-document analyses', sv: 'Dokumentvisa analyser',
};

/** Localized aria-label for the section */
const ARIA_LABELS: Record<Language, string> = {
  en: 'Analysis sources and methodology', sv: 'Analyskällor och metodik',
};

// ---------------------------------------------------------------------------
// Article type → analysis subfolder mapping
// ---------------------------------------------------------------------------

/**
 * Maps article types to their corresponding analysis subfolder names.
 * Must be kept in sync with SHARED_PROMPT_PATTERNS.md "Article Type → Analysis Folder Mapping".
 */
export const ARTICLE_TYPE_TO_ANALYSIS_SUBFOLDER: Record<string, string> = {
  'committee-reports': 'committeeReports',
  'propositions': 'propositions',
  'interpellations': 'interpellations',
  'motions': 'motions',
  'evening-analysis': 'evening-analysis',
  'breaking': 'breaking',
  'week-ahead': 'week-ahead',
  'month-ahead': 'month-ahead',
  'weekly-review': 'weekly-review',
  'monthly-review': 'monthly-review',
  'deep-inspection': 'deep-inspection',
};

/**
 * Aggregation article types that synthesize across ALL daily analysis.
 * These workflows read (and should link to) sibling analysis from other
 * article types on the same date.
 */
export const AGGREGATION_ARTICLE_TYPES: ReadonlySet<string> = new Set([
  'evening-analysis',
  'weekly-review',
  'monthly-review',
  'week-ahead',
  'month-ahead',
]);

/**
 * Display metadata for sibling analysis type folders used in cross-reference links.
 */
const SIBLING_TYPE_DISPLAY: Record<string, { emoji: string; labels: Record<Language, string> }> = {
  propositions: {
    emoji: '📜',
    labels: {
      en: 'Propositions Analysis', sv: 'Propositionsanalys',
    },
  },
  committeeReports: {
    emoji: '📋',
    labels: {
      en: 'Committee Reports Analysis', sv: 'Utskottsbetänkandeanalys',
    },
  },
  motions: {
    emoji: '✊',
    labels: {
      en: 'Motions Analysis', sv: 'Motionsanalys',
    },
  },
  interpellations: {
    emoji: '❓',
    labels: {
      en: 'Interpellations Analysis', sv: 'Interpellationsanalys',
    },
  },
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Options for generating the analysis references section.
 */
export interface AnalysisReferencesOptions {
  /** Article date in YYYY-MM-DD format */
  date: string;
  /** Article type (maps to analysis subfolder) */
  articleType: string;
  /** Language for localized labels */
  lang: Language;
  /** Base path for the analysis directory (defaults to 'analysis/daily') */
  analysisBasePath?: string;
}

/**
 * Result from scanning analysis files.
 */
export interface AnalysisFilesResult {
  /** List of analysis files found (relative to the subfolder) */
  files: string[];
  /** Whether a documents/ subdirectory with per-document analyses exists */
  hasDocumentsDir: boolean;
  /** List of per-document analysis files found inside documents/ (filenames only, sorted) */
  documentFiles: string[];
  /** The full subfolder path relative to analysis/daily/{date} */
  subfolder: string;
  /** The article date used */
  date: string;
}

/**
 * Scan the analysis directory for existing analysis files.
 *
 * @returns List of found analysis files and metadata, or null if no analysis directory exists.
 */
export function scanAnalysisFiles(options: AnalysisReferencesOptions): AnalysisFilesResult | null {
  const { date, articleType, analysisBasePath } = options;

  if (!DATE_FORMAT_RE.test(date)) return null;

  const subfolder = ARTICLE_TYPE_TO_ANALYSIS_SUBFOLDER[articleType];
  if (!subfolder) return null;

  const basePath = analysisBasePath ?? 'analysis/daily';
  const analysisDir = path.join(basePath, date, subfolder);

  if (!fs.existsSync(analysisDir)) return null;

  const entries = fs.readdirSync(analysisDir, { withFileTypes: true });
  const files = entries
    .filter(e => e.isFile() && e.name.endsWith('.md'))
    .map(e => e.name)
    .sort();

  const hasDocumentsDir = entries.some(e => e.isDirectory() && e.name === 'documents');
  let documentFiles: string[] = [];
  if (hasDocumentsDir) {
    try {
      const docsDir = path.join(analysisDir, 'documents');
      documentFiles = fs.readdirSync(docsDir, { withFileTypes: true })
        .filter(e => e.isFile() && e.name.endsWith('.md'))
        .map(e => e.name)
        .sort();
    } catch {
      documentFiles = [];
    }
  }

  if (files.length === 0 && !hasDocumentsDir) return null;

  return { files, hasDocumentsDir, documentFiles, subfolder, date };
}

/**
 * Generate the complete "📊 Analysis & Sources" HTML section with links to
 * all analysis files found for a given article date and type.
 *
 * The generated links point to the GitHub repository blob view, ensuring
 * readers can access the exact analysis files used for this article.
 *
 * @returns HTML string for the analysis references section, or empty string
 *          if no analysis files exist.
 */
export function generateAnalysisReferencesHtml(options: AnalysisReferencesOptions): string {
  const { lang } = options;
  const result = scanAnalysisFiles(options);

  if (!result) return '';

  const { files, hasDocumentsDir, subfolder, date } = result;

  const sectionTitle = SECTION_TITLES[lang] ?? SECTION_TITLES.en;
  const introText = INTRO_TEXT[lang] ?? INTRO_TEXT.en;
  const ariaLabel = ARIA_LABELS[lang] ?? ARIA_LABELS.en;
  const methodologyLabel = METHODOLOGY_LABELS[lang] ?? METHODOLOGY_LABELS.en;
  const perDocLabel = PER_DOC_LABELS[lang] ?? PER_DOC_LABELS.en;

  const analysisPath = `analysis/daily/${date}/${subfolder}`;

  /** URL-encode a single path segment (filename) for use in href attributes. */
  const encodePathSegment = (segment: string): string => encodeURIComponent(segment);

  const listItems: string[] = [];
  const processedFiles = new Set<string>();

  for (const known of KNOWN_ANALYSIS_FILES) {
    if (files.includes(known.filename)) {
      const label = escapeHtml(known.labels[lang] ?? known.labels.en);
      const href = `${GITHUB_BLOB_BASE}/${analysisPath}/${encodePathSegment(known.filename)}`;
      listItems.push(`    <li><a href="${href}" rel="noopener noreferrer">${known.emoji} ${label}</a></li>`);
      processedFiles.add(known.filename);
    }
  }

  for (const file of files) {
    if (!processedFiles.has(file)) {
      const rawLabel = file.replace(/\.md$/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const label = escapeHtml(rawLabel);
      const href = `${GITHUB_BLOB_BASE}/${analysisPath}/${encodePathSegment(file)}`;
      listItems.push(`    <li><a href="${href}" rel="noopener noreferrer">📄 ${label}</a></li>`);
    }
  }

  const siblingItems: string[] = [];
  if (AGGREGATION_ARTICLE_TYPES.has(options.articleType)) {
    const basePath = options.analysisBasePath ?? 'analysis/daily';
    const dateDir = path.join(basePath, date);
    if (fs.existsSync(dateDir)) {
      const siblingDirs = fs.readdirSync(dateDir, { withFileTypes: true })
        .filter(e => e.isDirectory() && e.name !== subfolder)
        .map(e => e.name)
        .sort();
      for (const sibDir of siblingDirs) {
        const display = SIBLING_TYPE_DISPLAY[sibDir];
        if (display) {
          const sibLabel = escapeHtml(display.labels[lang] ?? display.labels.en);
          const sibHref = `${GITHUB_TREE_BASE}/analysis/daily/${date}/${sibDir}`;
          siblingItems.push(`    <li><a href="${sibHref}" rel="noopener noreferrer">${display.emoji} ${sibLabel}</a></li>`);
        } else {
          const rawLabel = sibDir.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          const sibHref = `${GITHUB_TREE_BASE}/analysis/daily/${date}/${sibDir}`;
          siblingItems.push(`    <li><a href="${sibHref}" rel="noopener noreferrer">📂 ${escapeHtml(rawLabel)}</a></li>`);
        }
      }
    }
  }

  const methodologyHref = `${GITHUB_BLOB_BASE}/analysis/methodologies/ai-driven-analysis-guide.md`;
  listItems.push(`    <li><a href="${methodologyHref}" rel="noopener noreferrer">🤖 ${escapeHtml(methodologyLabel)}</a></li>`);

  let html = `\n  <section class="analysis-references" aria-label="${escapeHtml(ariaLabel)}">
    <h2>📊 ${escapeHtml(sectionTitle)}</h2>
    <p>${escapeHtml(introText)}</p>
    <ul>\n${listItems.join('\n')}\n    </ul>`;

  if (siblingItems.length > 0) {
    const crossRefTitle: Record<Language, string> = {
      en: 'Cross-Referenced Analysis', sv: 'Korsrefererad analys',
    };
    const crossTitle = escapeHtml(crossRefTitle[lang] ?? crossRefTitle.en);
    html += `\n    <h3>🔗 ${crossTitle}</h3>\n    <ul>\n${siblingItems.join('\n')}\n    </ul>`;
  }

  if (hasDocumentsDir) {
    const { documentFiles } = result;
    if (documentFiles.length > 0) {
      const docItems = documentFiles.map(df => {
        const rawLabel = df.replace(/\.md$/, '').replace(/-/g, ' ');
        const label = escapeHtml(rawLabel);
        const href = `${GITHUB_BLOB_BASE}/${analysisPath}/documents/${encodePathSegment(df)}`;
        return `    <li><a href="${href}" rel="noopener noreferrer">📄 ${label}</a></li>`;
      });
      html += `\n    <h3>📁 ${escapeHtml(perDocLabel)}</h3>\n    <ul>\n${docItems.join('\n')}\n    </ul>`;
    } else {
      const docsHref = `${GITHUB_TREE_BASE}/${analysisPath}/documents/`;
      html += `\n    <p><em>${escapeHtml(perDocLabel)}: <a href="${docsHref}" rel="noopener noreferrer">documents/</a></em></p>`;
    }
  }

  html += '\n  </section>';

  return html;
}
