/**
 * @module supabase/functions/members-briefings
 * @description Deno entry point for `GET /api/members-briefings` and
 * `GET /api/members-briefings?id=…` (unit U8, AC8.5.1): U7's weekly
 * briefing issues, for an active subscriber only. Glue only: reads secrets
 * from `Deno.env`, builds U1's `AuthPort`, U6's subscription store and the
 * briefing reader on U7's PostgREST client, and calls
 * `handleMembersBriefings`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createRestClient } from '../_shared/alerts/store.ts';
import { createSupabaseSubscriptionStore } from '../_shared/billing/store.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { handleMembersBriefings } from '../_shared/members/handlers.ts';
import { createBriefingReader } from '../_shared/members/storage.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const logger = createConsoleLogger('members-briefings');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const briefings = createBriefingReader(createRestClient({ url: supabaseUrl, serviceRoleKey, fetch: (url, init) => fetch(url, init) }));

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleMembersBriefings(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    subscriptions: createSupabaseSubscriptionStore(serviceClient),
    briefings,
    logger,
    now: () => new Date(),
  });
  return toResponse(result);
});
