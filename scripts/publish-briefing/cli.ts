/**
 * @module Scripts/PublishBriefing/Cli
 * @description Command-line wiring of the weekly briefing (unit U7,
 * US8.5): reads the maintainer's file, checks it, publishes the issue and
 * emails the active subscribers through the shared job wiring in
 * `scripts/send-alerts/cli.ts`. Prints a summary (recipients, sent, failed,
 * skipped) as one JSON line.
 *
 * Usage: `npx tsx scripts/publish-briefing.ts --file <markdown> --week <YYYY-Www>`
 * Exit status: 0 every delivery succeeded, 2 some failed (logged with the
 * account id and reason), 1 nothing published (bad arguments or file, or
 * the database unavailable).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { createBriefingStore } from '../../supabase/functions/_shared/briefings/store.js';
import { publishBriefing } from '../../supabase/functions/_shared/briefings/publish.js';
import { parseBriefing } from '../../supabase/functions/_shared/briefings/parse.js';
import { createJobPorts, jobLogger, readJobConfig, readOption, type JobIo } from '../send-alerts/cli.js';

const USAGE = 'usage: publish-briefing --file <markdown> --week <YYYY-Www>';

export async function runPublishBriefingCli(argv: readonly string[], io: JobIo): Promise<number> {
  const file = readOption(argv, 'file');
  const week = readOption(argv, 'week');
  if (!file || !week) {
    io.stderr(`[publish-briefing] ${!file ? '--file' : '--week'} is required; ${USAGE}`);
    return 1;
  }
  let markdown: string;
  try {
    markdown = await io.readFile(file);
  } catch (error) {
    io.stderr(`[publish-briefing] cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  // Checked before the secrets, so a bad file is reported even without them.
  const parsed = parseBriefing(markdown, week);
  if (!parsed.ok) {
    io.stderr(`[publish-briefing] ${parsed.field}: ${parsed.message}`);
    return 1;
  }
  const read = readJobConfig(io.env);
  if (!read.ok) {
    io.stderr(`[publish-briefing] missing secret ${read.missing}`);
    return 1;
  }
  const logger = jobLogger(io, 'publish-briefing');
  const { rest, notifier } = createJobPorts(read.config, io, logger);
  const outcome = await publishBriefing(
    { markdown, week },
    {
      store: createBriefingStore(rest),
      notifier,
      logger,
      now: () => io.now(),
      config: { siteOrigin: read.config.SITE_ORIGIN },
      ...(io.sleep ? { sleep: io.sleep } : {}),
    },
  );
  if (!outcome.ok) {
    io.stderr(`[publish-briefing] ${outcome.field ? `${outcome.field}: ` : ''}${outcome.message}`);
    return outcome.exitCode;
  }
  io.stdout(JSON.stringify({ job: 'publish-briefing', ...outcome.summary }));
  return outcome.exitCode;
}
