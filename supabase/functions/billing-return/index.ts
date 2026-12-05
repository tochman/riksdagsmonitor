/**
 * @module supabase/functions/billing-return
 * @description Deno entry point for `GET /api/billing-return` (AC8.3.1,
 * AC8.3.3), Stripe's success URL: saves the completed checkout on the
 * signed-in account that started it and redirects to the members' area or
 * the "being confirmed" message. It never signs anyone in or sets cookies
 * (Step 18a). Glue only: reads secrets
 * from `Deno.env`, builds the Supabase clients and the Stripe adapter, and
 * calls `handleReturn`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { handleReturn } from '../_shared/billing/handlers.ts';
import { createSupabaseSubscriptionStore } from '../_shared/billing/store.ts';
import { createStripeFetchPort } from '../_shared/billing/stripe.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { createSupabaseSignalStore } from '../_shared/ops/signals.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = requireEnv(getEnv, 'SITE_ORIGIN');
const stripe = createStripeFetchPort({
  secretKey: requireEnv(getEnv, 'STRIPE_SECRET_KEY'),
  prices: { monthly: requireEnv(getEnv, 'STRIPE_PRICE_MONTHLY'), yearly: requireEnv(getEnv, 'STRIPE_PRICE_YEARLY') },
});
const logger = createConsoleLogger('billing-return');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleReturn(request, {
    stripe,
    store: createSupabaseSubscriptionStore(serviceClient),
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    signals: createSupabaseSignalStore(serviceClient),
    logger,
    now: () => new Date(),
    config: { siteOrigin },
  });
  return toResponse(result);
});
