/**
 * @module scripts/newsroom/collect/summary
 * @description Reason lines and the job summary of the collect job (US-0207,
 * U2: NFR8.3, NFR8.4, observability-design §2). A reason line is
 * `<kind>: <detail>` on one line, at most 200 characters and redacted. The
 * summary is the Markdown appended to `GITHUB_STEP_SUMMARY`: the window, the
 * outcome, one row per type and the failed sources.
 */

import { REASON_MAX_CHARS, type CollectReport } from '../bundle/collect-report.js';
import { redactString } from '../run-log/redact.js';
import { cutText } from './digest.js';

/** A one-line, redacted reason of at most 200 characters. */
export function reasonLine(kind: string, detail: string): string {
  const line = `${kind}: ${redactString(detail.replace(/\s+/g, ' ').trim())}`;
  return cutText(line, REASON_MAX_CHARS);
}

/** The Markdown job summary of one collect run. */
export function renderCollectSummary(report: CollectReport): string {
  const window = report.window === null ? 'not known' : `${report.window.start} to ${report.window.end}`;
  const lines = ['## Newsroom collect', '', `- Window: ${window}`, `- Outcome: ${report.outcome}`];
  if (report.reason !== undefined) lines.push(`- Reason: ${report.reason}`);
  lines.push('', '| Type | Found | Included | Left out | Truncated |', '|---|---:|---:|---:|---|');
  for (const type of report.types) {
    lines.push(`| ${type.documentType} | ${type.foundCount} | ${type.includedCount} | ${type.leftOutCount} | ${type.truncated ? 'yes' : 'no'} |`);
  }
  const failed = report.failedSources.length === 0 ? 'none' : report.failedSources.join(', ');
  lines.push('', `- Failed sources: ${failed}`, '');
  return lines.join('\n');
}
