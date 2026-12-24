-- Run once, after schema.sql and update.sql
create table if not exists app_settings (id int primary key default 1 check (id = 1), logo_url text, home_banner_image_url text,
  home_banner_title text, home_banner_subtitle text, home_banner_cta_text text, home_banner_cta_link text,
  home_banner_show boolean not null default true, announcement_bar text);
insert into app_settings (id) values (1) on conflict do nothing;
alter table app_settings enable row level security;
create policy read on app_settings for select using (true);
create policy edit on app_settings for update using (is_admin()) with check (is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding','branding',true,3145728,array['image/png','image/jpeg','image/webp']) on conflict do nothing;
create policy branding_read on storage.objects for select using (bucket_id = 'branding');
create policy branding_add on storage.objects for insert to authenticated with check (bucket_id = 'branding' and is_admin());
create policy branding_edit on storage.objects for update to authenticated using (bucket_id = 'branding' and is_admin());
create policy branding_del on storage.objects for delete to authenticated using (bucket_id = 'branding' and is_admin());

alter table listings add column if not exists hidden boolean not null default false;
alter table listings add column if not exists reserved_at timestamptz;
update listings set reserved_at = now() where status = 'reserved' and reserved_at is null;
alter table reports add column if not exists created_at timestamptz not null default now();

create policy admin_all on listings for all using (is_admin()) with check (is_admin());
create policy admin_all on blocked for all using (is_admin()) with check (is_admin() and user_id <> auth.uid());
create policy admin_read on admins for select using (is_admin());
create policy admin_add on admins for insert with check (is_admin());
create policy admin_remove on admins for delete using (is_admin() and user_id <> auth.uid());
create policy admin_read on reports for select using (is_admin());
create policy admin_resolve on reports for delete using (is_admin());
create policy rename on islands for update using (is_admin()) with check (is_admin());
create policy remove on islands for delete using (is_admin());

alter table listings drop constraint if exists listings_island_fkey;
alter table listings add constraint listings_island_fkey foreign key (island) references islands on update cascade on delete set null;
create function sync_island() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update profiles set island = case when tg_op = 'UPDATE' then new.name else '' end where island = old.name;
  return null;
end $$;
create trigger sync_island after update or delete on islands for each row execute function sync_island();
create or replace function set_island() returns trigger language plpgsql security definer set search_path = public as $$
begin new.island = (select i.name from profiles p join islands i on i.name = p.island where p.id = new.owner_id); return new; end $$;

-- Only admins can hide or unhide a post.
create or replace function stamp() returns trigger language plpgsql as $$
begin
  if not is_admin() then new.hidden = old.hidden; end if;
  new.done_at = case when new.status = 'done' then coalesce(old.done_at, now()) end;
  new.reserved_at = case when new.status = 'reserved' then coalesce(old.reserved_at, now()) end;
  return new;
end $$;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island
  from listings l join profiles p on p.id = l.owner_id
  where not l.hidden and (l.status <> 'done' or l.done_at > now() - interval '24 hours')
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour')
    and l.owner_id not in (select user_id from blocked);

create function admin_users() returns table(id uuid, name text, contact text, island text, joined timestamptz, posts bigint, blocked boolean, admin boolean)
language sql security definer set search_path = public as $$
  select p.id, p.name, coalesce(u.email, u.phone)::text, p.island, u.created_at,
    (select count(*) from listings l where l.owner_id = p.id and not l.anonymous),
    exists(select 1 from blocked b where b.user_id = p.id), exists(select 1 from admins a where a.user_id = p.id)
  from profiles p join auth.users u on u.id = p.id where is_admin() order by u.created_at desc $$;
create function admin_report_list() returns table(listing_id uuid, reporter uuid, title text, note text, photo text, by_name text, reason text, created_at timestamptz)
language sql security definer set search_path = public as $$
  select r.listing_id, r.reporter, l.title, l.note, l.photos[1], coalesce(p.name, u.email)::text, r.reason, r.created_at
  from reports r join listings l on l.id = r.listing_id join auth.users u on u.id = r.reporter left join profiles p on p.id = r.reporter
  where is_admin() order by r.created_at desc $$;
create function admin_overview() returns json language sql security definer set search_path = public as $$
  select json_build_object('Users', (select count(*) from profiles),
   'Active posts', (select count(*) from listings where status <> 'done' and not hidden),
   'Completed posts', (select count(*) from listings where status = 'done'), 'Blocked users', (select count(*) from blocked),
   'Pending reports', (select count(*) from reports), 'Islands', (select count(*) from islands)) where is_admin() $$;
create or replace function admin_act(l uuid, act text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if act = 'block' then insert into blocked select owner_id from listings where id = l and owner_id <> auth.uid() on conflict do nothing; end if;
  if act in ('block','remove') then delete from listings where id = l; else delete from reports where listing_id = l; end if;
end $$;
