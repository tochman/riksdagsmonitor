-- Email, saved-search alerts and weekly briefings (unit U7, US8.5, US8.12).
-- The saved-searches Edge Function and the two GitHub Actions jobs
-- (scripts/send-alerts.ts, scripts/publish-briefing.ts) are the only readers
-- and writers, through the service role.
--
-- What is kept: a saved search's query and language, which items were in
-- its last alert, one digest record per search and day, one briefing issue
-- per week, and one delivery record per email attempt (kind, template,
-- account id, status, error code and reason, time). Never an email address
-- (it stays in auth.users) or an email body (AC8.10.2 boundary, NFR6).
-- Everything an account owns is deleted with the account (U8's deletion).

create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references auth.users (id) on delete cascade,
  -- The query after normalising (case-folded, whitespace collapsed).
  query text not null check (char_length(query) between 2 and 200),
  -- The language alerts are sent in: the page language when saved, sv or en.
  language text not null check (language in ('en', 'sv')),
  created_at timestamptz not null default now(),
  -- Index entries dated on or after this day, and not already alerted, are new.
  last_matched_at timestamptz not null default now(),
  last_digest_on date,
  -- The item ids in the last alert, so the members' area can mark them new.
  new_item_ids text[] not null default '{}',
  unique (account_id, query)
);

-- One alert email per saved search per day (AC8.12.3): the nightly job
-- claims the row before sending, so a re-run the same day sends nothing.
create table if not exists public.alert_digests (
  id uuid primary key default gen_random_uuid(),
  saved_search_id uuid not null references public.saved_searches (id) on delete cascade,
  account_id uuid not null references auth.users (id) on delete cascade,
  digest_on date not null,
  item_ids text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  unique (saved_search_id, digest_on)
);

-- One weekly briefing per ISO week (YYYY-Www); members' area pages (U8)
-- list the issues and show both languages.
create table if not exists public.briefing_issues (
  id uuid primary key default gen_random_uuid(),
  week text not null unique check (week ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$'),
  title_en text not null,
  title_sv text not null,
  body_en text not null,
  body_sv text not null,
  published_at timestamptz not null default now(),
  -- Set once the first run has written a `pending` delivery for every
  -- subscriber active at publication; a re-run sends only to those rows.
  recipients_recorded_at timestamptz
);

-- Every email attempt. A briefing delivery is unique per issue and account.
-- The first run writes one `pending` row per recipient before sending, so a
-- re-run updates those rows and retries only the failed or pending ones,
-- never someone who subscribed after publication (AC8.5.2). Alert
-- deliveries have no issue (NULLs never conflict).
create table if not exists public.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('alert', 'briefing')),
  template text not null,
  account_id uuid not null references auth.users (id) on delete cascade,
  issue_id uuid references public.briefing_issues (id) on delete cascade,
  status text not null check (status in ('pending', 'sent', 'failed')),
  error_code text,
  error_reason text,
  attempted_at timestamptz not null default now(),
  unique (issue_id, account_id)
);

create index if not exists saved_searches_account_idx on public.saved_searches (account_id);
create index if not exists email_deliveries_account_idx on public.email_deliveries (account_id);

-- Row-level security on with no policies, and no grants for the public
-- roles: only the service role can read or write.
alter table public.saved_searches enable row level security;
alter table public.alert_digests enable row level security;
alter table public.briefing_issues enable row level security;
alter table public.email_deliveries enable row level security;

revoke all on table public.saved_searches from anon, authenticated;
revoke all on table public.alert_digests from anon, authenticated;
revoke all on table public.briefing_issues from anon, authenticated;
revoke all on table public.email_deliveries from anon, authenticated;

-- New signal kinds for email sends and alert digests (NFR9). The list must
-- match SIGNAL_KINDS in supabase/functions/_shared/ops/signals.ts (a parity
-- test checks it).
alter table public.signal_events drop constraint if exists signal_events_kind_check;
alter table public.signal_events add constraint signal_events_kind_check check (kind in ('sign_in_link', 'sign_in', 'sign_up', 'session_refresh', 'checkout', 'payment', 'subscription_status', 'email', 'alert'));
