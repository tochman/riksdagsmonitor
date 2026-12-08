/**
 * @module supabase/functions/auth-callback
 * @description Deno entry point for `GET /api/auth-callback` (AC8.3.1,
 * US8.8): the email link lands here; on success it sets the session cookies
 * and redirects to the members' area. Glue only: reads secrets from
 * `Deno.env`, builds the Supabase clients and calls `handleCallback`.
 */

import { createClient } from '@supabase/supabase-js';
import { handleCallback } from '../_shared/accounts/handlers.ts';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { createSupabaseSignalStore } from '../_shared/ops/signals.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = requireEnv(getEnv, 'SITE_ORIGIN');
const logger = createConsoleLogger('auth-callback');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleCallback(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    signals: createSupabaseSignalStore(serviceClient),
    logger,
    config: { siteOrigin },
    now: () => new Date(),
  });
  return toResponse(result);
});
