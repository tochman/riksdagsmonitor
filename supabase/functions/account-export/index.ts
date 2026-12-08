/**
 * @module supabase/functions/account-export
 * @description Deno entry point for `GET /api/account-export` (unit U8,
 * AC8.10.3): everything stored about the signed-in reader as the JSON
 * attachment `riksdagsmonitor-data.json`. Glue only: reads secrets from
 * `Deno.env`, builds U1's `AuthPort` and the privacy store, and calls
 * `handleAccountExport`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createRestClient } from '../_shared/alerts/store.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { handleAccountExport } from '../_shared/privacy/export.ts';
import { createPrivacyStore } from '../_shared/privacy/store.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const logger = createConsoleLogger('account-export');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const fetchFn = (url: string, init: RequestInit): Promise<Response> => fetch(url, init);
const store = createPrivacyStore({
  rest: createRestClient({ url: supabaseUrl, serviceRoleKey, fetch: fetchFn }),
  admin: { url: supabaseUrl, serviceRoleKey, fetch: fetchFn },
});

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleAccountExport(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    store,
    logger,
    now: () => new Date(),
  });
  return toResponse(result);
});
