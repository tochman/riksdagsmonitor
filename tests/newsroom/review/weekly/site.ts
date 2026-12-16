/**
 * @module tests/newsroom/review/weekly/site
 * @description Puts published articles in a folder the way `main` has them.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Writes one article with its brief, and returns its id. */
export function publish(root: string, date: string, type: string, text = `The text of ${date} on ${type}.`): string {
  const folder = path.join(root, 'analysis/daily', date, type);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'executive-brief.md'), `# Title of ${date} ${type}\n\n## BLUF\n`);
  fs.writeFileSync(path.join(folder, 'article.md'), `---\ndate: ${date}\nlanguage: en\n---\n## What Happened\n\n${text}\n`);
  return `${date}-${type}`;
}

/** Writes the record of corrections and withdrawals. */
export function recordChanges(root: string, changes: Record<string, { on: string; kind: 'corrected' | 'withdrawn'; reason: string }[]>): void {
  fs.mkdirSync(path.join(root, 'data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'data/article-changes.json'), JSON.stringify(changes));
}
