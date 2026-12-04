/**
 * @module supabase/functions/ops-health
 * @description Deno entry point for `GET /api/ops-health` (NFR9): reports
 * sign-in success and error rates over the last 60 minutes to a caller
 * holding the `OPS_HEALTH_TOKEN` bearer token, and logs an error-level alert
 * when the error rate is over `SIGNAL_ERROR_RATE_THRESHOLD`. Glue only:
 * reads secrets from `Deno.env`, builds the Supabase client and calls
 * `handleOpsHealth`.
 */

import { createClient } from '@supabase/supabase-js';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { createSupabaseSignalStore, handleOpsHealth, parseErrorRateThreshold } from '../_shared/ops/signals.ts';

const WINDOW_MINUTES = 60;

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const healthToken = requireEnv(getEnv, 'OPS_HEALTH_TOKEN');
const errorRateThreshold = parseErrorRateThreshold(getEnv('SIGNAL_ERROR_RATE_THRESHOLD'));
const logger = createConsoleLogger('ops-health');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

Deno.serve(async (request: Request): Promise<Response> => {
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleOpsHealth(request, {
    signals: createSupabaseSignalStore(serviceClient),
    logger,
    now: () => new Date(),
    config: { healthToken, errorRateThreshold, windowMinutes: WINDOW_MINUTES },
  });
  return toResponse(result);
});
