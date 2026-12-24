-- Security hardening. Run once, after banner-dhivehi.sql.
-- If you move to another Supabase project, change the project address in photos_ok.

-- 1. Photo uploads: JPEG only, up to 3 MB, random file name (the app always uploads this way).
update storage.buckets set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'] where id = 'photos';
drop policy if exists upload_photos on storage.objects;
create policy upload_photos on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and name ~ '^[0-9a-f-]{36}\.jpg$');

-- 2. Text length limits.
alter table profiles add constraint profiles_len check (length(name) between 1 and 50 and length(island) <= 60 and length(landmark) <= 120);
alter table islands add constraint islands_len check (length(name) between 1 and 60);
alter table listings add constraint listings_len check (length(title) between 1 and 100 and length(category) <= 40
  and length(condition) <= 40 and length(note) <= 1000 and length(landmark) <= 120 and length(wants) <= 200
  and length(ask_tag) <= 40 and length(handover) <= 120);

-- 3. Photo links must point to this app's own photo storage, at most 4.
create function photos_ok(p text[]) returns boolean language sql immutable set search_path = public as $$
  select cardinality(p) <= 4 and coalesce(bool_and(coalesce(x ~ '^https://lmnlenuxmlesrqeclbgw\.supabase\.co/storage/v1/object/public/photos/[0-9a-f-]{36}\.jpg$', false)), true)
  from unnest(p) x $$;
alter table listings add constraint listings_photos check (photos_ok(photos));

-- 4. Only the permissions the app uses (row security still applies on top).
revoke all on profiles, listings, threads, messages, islands, admins, blocked, reports, app_settings from anon, authenticated;
grant select on islands, app_settings to anon;
grant select, insert, update on profiles to authenticated;
grant select, insert, update, delete on listings, islands to authenticated;
grant select, insert on threads to authenticated;
grant insert on messages to authenticated;
grant select, update on app_settings to authenticated;
grant select, insert, delete on admins, blocked, reports to authenticated;
revoke execute on all functions in schema public from public, anon;
revoke execute on function set_island(), sync_island(), stamp() from authenticated;
grant execute on function is_admin(), is_blocked(), can_request(uuid), is_member(uuid), mark_done(uuid), photos_ok(text[]),
  admin_act(uuid, text), admin_users(), admin_report_list(), admin_overview() to authenticated;
revoke execute on function admin_reports(), admin_stats() from authenticated;
alter function stamp() set search_path = public;
