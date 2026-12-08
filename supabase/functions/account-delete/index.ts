/**
 * @module supabase/functions/account-delete
 * @description Deno entry point for `POST /api/account-delete` (unit U8,
 * AC8.10.4): cancels the Stripe subscription, deletes the account (the
 * database cascades the rest), removes its members' files and clears the
 * session cookies. Glue only: reads secrets from `Deno.env`, builds U1's
 * `AuthPort`, U6's subscription store and Stripe adapter, the privacy store
 * and the Storage adapter, and calls `handleAccountDelete`.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseAuthPort } from '../_shared/accounts/ports.ts';
import { createRestClient } from '../_shared/alerts/store.ts';
import { createSupabaseSubscriptionStore } from '../_shared/billing/store.ts';
import { createStripeFetchPort } from '../_shared/billing/stripe.ts';
import { createConsoleLogger, requireEnv, toResponse } from '../_shared/http.ts';
import { createMembersStorage } from '../_shared/members/storage.ts';
import { handleAccountDelete } from '../_shared/privacy/delete.ts';
import { createPrivacyStore } from '../_shared/privacy/store.ts';

const getEnv = (name: string): string | undefined => Deno.env.get(name);
const supabaseUrl = requireEnv(getEnv, 'SUPABASE_URL');
const anonKey = requireEnv(getEnv, 'SUPABASE_ANON_KEY');
const serviceRoleKey = requireEnv(getEnv, 'SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = requireEnv(getEnv, 'SITE_ORIGIN');
const stripe = createStripeFetchPort({
  secretKey: requireEnv(getEnv, 'STRIPE_SECRET_KEY'),
  prices: { monthly: requireEnv(getEnv, 'STRIPE_PRICE_MONTHLY'), yearly: requireEnv(getEnv, 'STRIPE_PRICE_YEARLY') },
});
const logger = createConsoleLogger('account-delete');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const fetchFn = (url: string, init: RequestInit): Promise<Response> => fetch(url, init);
const privacy = createPrivacyStore({
  rest: createRestClient({ url: supabaseUrl, serviceRoleKey, fetch: fetchFn }),
  admin: { url: supabaseUrl, serviceRoleKey, fetch: fetchFn },
});
const storage = createMembersStorage({ url: supabaseUrl, serviceRoleKey, fetch: fetchFn });

Deno.serve(async (request: Request): Promise<Response> => {
  // Fresh clients per request: a Supabase client keeps its last session in memory.
  const userClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const result = await handleAccountDelete(request, {
    auth: createSupabaseAuthPort({ auth: userClient.auth, admin: serviceClient.auth.admin }),
    subscriptions: createSupabaseSubscriptionStore(serviceClient),
    stripe,
    privacy,
    storage,
    logger,
    config: { siteOrigin },
  });
  return toResponse(result);
});
