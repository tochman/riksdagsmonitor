/**
 * @module scripts/newsroom/publish/console
 * @description The publish job's log lines (US-0207, U5: NFR4.13). GitHub's
 * runner reads every printed line for commands such as `::error::` and the
 * older `##[error]`, so a text from outside could give it one. Both marks are
 * broken up, also in the middle of a line, and a text is always one line.
 */

import { safeConsole } from '../run-log/redact.js';

const PREFIX = 'newsroom publish:';

/** A text as one line that the runner cannot read as a command. */
export function consoleText(text: string): string {
  return text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replaceAll('::', ': :').replaceAll('##[', '## [').replace(/ {2,}/g, ' ').trim();
}

/** Prints one line of the job's log. */
export function logLine(text: string): void {
  safeConsole.info(`${PREFIX} ${consoleText(text)}`);
}
