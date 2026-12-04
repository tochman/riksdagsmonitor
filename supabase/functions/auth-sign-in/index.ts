/**
 * @module supabase/functions/auth-sign-in
 * @description Deno entry point for `POST /api/auth-sign-in` (US8.3): sends
 * the email sign-in link. Glue only: reads secrets from `Deno.env`, builds
 * the Supabase clients and calls `handleSignIn`. Logic and tests live in
 * `supabase/functions/_shared/`.
 */

import { createClient } from '@supabase/supabase-js';
import { handleSignIn } from '../_shared/accounts/handlers.ts';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { createSupabaseSignalStore } from '../_shared/ops/signals.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = requireEnv(getEnv, 'SITE_ORIGIN');
const logger = createConsoleLogger('auth-sign-in');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleSignIn(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    signals: createSupabaseSignalStore(serviceClient),
    logger,
    config: { siteOrigin },
    now: () => new Date(),
  });
  return toResponse(result);
});
