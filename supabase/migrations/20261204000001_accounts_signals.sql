-- OpsSignals: sign-in and sign-up outcome events (unit U1, NFR9).
--
-- One row per outcome: what happened (kind), how it ended (outcome) and when
-- (at). Never an email, token, account id or IP address: the table holds no
-- personal data (AC8.10.2 boundary). The ops-health Edge Function reads it to
-- compute success and error rates over a time window.
--
-- The kind list must match SIGNAL_KINDS in
-- supabase/functions/_shared/ops/signals.ts (a parity test checks it).
-- Outcomes: success; failure = the visitor's side (expired link, bad input);
-- error = our side or the provider (Supabase unreachable).

create table if not exists public.signal_events (
  event_id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('sign_in_link', 'sign_in', 'sign_up', 'session_refresh')),
  outcome text not null check (outcome in ('success', 'failure', 'error')),
  at timestamptz not null default now()
);

-- Rate queries read the most recent window only.
create index if not exists signal_events_at_idx on public.signal_events (at desc);

-- Row-level security on with no policies, and no grants for the public
-- roles: only the service role (used inside the Edge Functions) can read or
-- write signal events.
alter table public.signal_events enable row level security;

revoke all on table public.signal_events from anon, authenticated;
