/**
 * @module supabase/functions/saved-searches
 * @description Deno entry point for `GET`, `POST` and `DELETE
 * /api/saved-searches` (unit U7, AC8.12.1). Glue only: reads secrets from
 * `Deno.env`, builds U1's `AuthPort`, U6's subscription store and U7's
 * saved-search store, and calls `handleSavedSearches`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { handleSavedSearches } from '../_shared/alerts/handlers.ts';
import { createRestClient, createSavedSearchStore } from '../_shared/alerts/store.ts';
import { createSupabaseSubscriptionStore } from '../_shared/billing/store.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = requireEnv(getEnv, 'SITE_ORIGIN');
const logger = createConsoleLogger('saved-searches');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const store = createSavedSearchStore(createRestClient({ url: supabaseUrl, serviceRoleKey, fetch: (url, init) => fetch(url, init) }));

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleSavedSearches(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    subscriptions: createSupabaseSubscriptionStore(serviceClient),
    store,
    logger,
    now: () => new Date(),
    config: { siteOrigin },
  });
  return toResponse(result);
});
