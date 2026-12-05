-- Billing: subscriptions and processed Stripe events (unit U6, US8.1–US8.3,
-- US8.7). The Edge Functions under supabase/functions/_shared/billing/ are
-- the only readers and writers, through the service role.
--
-- What is kept per account: the plan, the Stripe status, the end of the paid
-- period, whether it cancels at that end, and the Stripe customer and
-- subscription ids. Never an email address (it stays in auth.users), card
-- details (they stay on Stripe) or an amount (AC8.10.2 boundary, NFR6).

create table if not exists public.subscriptions (
  account_id uuid primary key references auth.users (id) on delete cascade,
  plan_id text not null check (plan_id in ('monthly', 'yearly')),
  -- The Stripe subscription statuses, copied as Stripe reports them.
  status text not null check (status in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  updated_at timestamptz not null default now()
);

-- One row per processed Stripe webhook event id, so a repeated delivery is
-- acknowledged and ignored. A handled checkout return is recorded here too
-- (event_id 'return:<checkout session id>', type 'checkout.return'), so the
-- same return address is processed only once.
create table if not exists public.stripe_events (
  event_id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- Row-level security on with no policies, and no grants for the public
-- roles: only the service role (inside the Edge Functions) can read or write.
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;

revoke all on table public.subscriptions from anon, authenticated;
revoke all on table public.stripe_events from anon, authenticated;

-- No lookup of accounts by email: a person signs in (unit U1) before paying,
-- and billing works only with the signed-in account's id (Step 18a).

-- New signal kinds for billing outcomes (NFR9): checkout, payment and
-- subscription_status. The list must match SIGNAL_KINDS in
-- supabase/functions/_shared/ops/signals.ts (a parity test checks it).
alter table public.signal_events drop constraint if exists signal_events_kind_check;
alter table public.signal_events add constraint signal_events_kind_check check (kind in ('sign_in_link', 'sign_in', 'sign_up', 'session_refresh', 'checkout', 'payment', 'subscription_status'));
