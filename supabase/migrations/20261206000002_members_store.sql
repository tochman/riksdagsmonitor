-- Members' store (unit U8, US8.4, US8.6, US8.11): a private Supabase
-- Storage bucket for the nightly members' files (voting histories and
-- committee forecasts).
--
-- The bucket is private: no file in it has a public address, and only the
-- service role can read or write it. The members-file Edge Function reads a
-- file only after it has checked the session cookie (U1) and the active
-- subscription (U6's isActive), so asking for a file by its address never
-- returns content without that check (AC8.4.1). The nightly job
-- (scripts/build-members-content.ts) uploads with the service role.
--
-- The files hold public Riksdag data only, never personal data about
-- subscribers. A future per-account file goes under accounts/<account id>/,
-- which account deletion removes (AC8.10.4).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('members', 'members', false, 20971520, array['application/json'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Row-level security on storage.objects is on by default in Supabase. One
-- policy, for the service role and this bucket only; there is no policy and
-- no grant for anon or authenticated, so signed-in browsers cannot list or
-- read the bucket either.
drop policy if exists members_service_role_only on storage.objects;
create policy members_service_role_only on storage.objects for all to service_role using (bucket_id = 'members') with check (bucket_id = 'members');
