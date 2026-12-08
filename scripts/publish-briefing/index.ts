/**
 * @module Scripts/PublishBriefing/Index
 * @description The weekly briefing job (unit U7, US8.5). The publishing
 * logic is runtime-neutral and lives in
 * `supabase/functions/_shared/briefings/publish.ts`; this folder adds the
 * command line (`cli.ts`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export { publishBriefing, type PublishOutcome, type PublishSummary } from '../../supabase/functions/_shared/briefings/publish.js';
export { runPublishBriefingCli } from './cli.js';
