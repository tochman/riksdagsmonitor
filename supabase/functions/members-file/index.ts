/**
 * @module supabase/functions/members-file
 * @description Deno entry point for `GET /api/members-file?path=…` (unit U8,
 * AC8.4.1–AC8.4.4): one members' file from the private Storage bucket, for
 * an active subscriber only. Glue only: reads secrets from `Deno.env`,
 * builds U1's `AuthPort`, U6's subscription store and U8's Storage adapter,
 * and calls `handleMembersFile`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createSupabaseSubscriptionStore } from '../_shared/billing/store.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { handleMembersFile } from '../_shared/members/handlers.ts';
import { createMembersStorage } from '../_shared/members/storage.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const logger = createConsoleLogger('members-file');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const storage = createMembersStorage({ url: supabaseUrl, serviceRoleKey, fetch: (url, init) => fetch(url, init) });

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleMembersFile(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    subscriptions: createSupabaseSubscriptionStore(serviceClient),
    storage,
    logger,
    now: () => new Date(),
  });
  return toResponse(result);
});
