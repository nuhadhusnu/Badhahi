-- Pro stores. A seller applies with documents; an admin approves. Run once, after accounts.sql.
create table stores (
  owner_id uuid primary key references auth.users on delete cascade,
  id uuid not null unique default gen_random_uuid(),          -- public id; never expose owner_id
  name text not null check (length(name) between 2 and 60),
  about text check (length(about) <= 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text check (length(reason) <= 300),
  logo text check (logo ~ '^https://lmnlenuxmlesrqeclbgw\.supabase\.co/storage/v1/object/public/photos/[0-9a-f-]{36}\.jpg$'),
  id_doc text, reg_doc text, created_at timestamptz not null default now());
create unique index stores_name on stores (lower(name));
alter table stores enable row level security;
revoke all on stores from anon, authenticated;
grant select on stores to authenticated;                      -- changes go through the functions below
create policy see on stores for select using (owner_id = auth.uid() or is_admin());

-- ID and registration copies: private. Only the applicant adds them; only the applicant and admins open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('docs','docs',false,5242880,array['image/jpeg','application/pdf']);
create policy docs_add on storage.objects for insert to authenticated with check (bucket_id = 'docs'
  and name ~ ('^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$')
  and not exists(select 1 from stores s where s.owner_id = auth.uid() and s.status <> 'rejected'));
create policy docs_read on storage.objects for select to authenticated using (bucket_id = 'docs'
  and (split_part(name,'/',1) = auth.uid()::text or is_admin()));
create policy docs_remove on storage.objects for delete to authenticated using (bucket_id = 'docs' and is_admin());

create function apply_store(store_name text, store_about text, id_file text, reg_file text) returns void
language plpgsql security definer set search_path = public as $$
declare ok text := '^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$';
begin
  if auth.uid() is null or is_blocked() or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Not allowed'; end if;
  if id_file is null or reg_file is null or id_file !~ ok or reg_file !~ ok then raise exception 'Add both documents'; end if;
  if length(trim(store_name)) < 2 then raise exception 'Enter a store name'; end if;
  if exists(select 1 from stores where lower(name) = lower(trim(store_name)) and owner_id <> auth.uid()) then
    raise exception 'That store name is taken'; end if;
  insert into stores (owner_id, name, about, id_doc, reg_doc) values (auth.uid(), trim(store_name), store_about, id_file, reg_file)
  on conflict (owner_id) do update set name = excluded.name, about = excluded.about, id_doc = excluded.id_doc,
    reg_doc = excluded.reg_doc, status = 'pending', reason = null, created_at = now() where stores.status = 'rejected';
  if not found then raise exception 'You have already applied'; end if;
end $$;
create function update_store(store_about text) returns void language sql security definer set search_path = public as
$$ update stores set about = store_about where owner_id = auth.uid() $$;

create function set_logo(url text) returns void language sql security definer set search_path = public as
$$ update stores set logo = url where owner_id = auth.uid() and not is_blocked() $$;

alter table listings add column in_store boolean not null default false;
-- Only Sell posts of an approved store can be store posts.
create function keep_store() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.in_store and not (new.type = 'sell' and not new.anonymous
     and exists(select 1 from stores where owner_id = new.owner_id and status = 'approved')) then new.in_store = false; end if;
  return new;
end $$;
create trigger keep_store before insert or update on listings for each row execute function keep_store();

-- Approving makes the seller Pro. Turning down (or closing) a store moves its posts back to the profile.
create function review_store(store uuid, ok boolean, why text default null) returns void
language plpgsql security definer set search_path = public as $$
declare s stores;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into s from stores where id = store for update;
  if s.id is null then raise exception 'Not found'; end if;
  update stores set status = case when ok then 'approved' else 'rejected' end, reason = case when ok then null else why end where id = store;
  if ok then insert into pro_users (user_id) values (s.owner_id) on conflict do nothing;
  else
    if s.status = 'approved' then delete from pro_users where user_id = s.owner_id; end if;
    update listings set in_store = false where owner_id = s.owner_id and in_store;
  end if;
end $$;
create function forget_id(store uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  update stores set id_doc = null where id = store;
end $$;

create view store_pages as select s.id, s.name, s.about, s.logo, coalesce(s.owner_id = auth.uid(), false) as mine
  from stores s where s.status = 'approved' and s.owner_id not in (select user_id from blocked);
revoke all on store_pages from anon, authenticated;
grant select on store_pages to anon, authenticated;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when s.id is not null then s.name when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty, s.id as store_id, s.logo as store_logo
  from listings l join profiles p on p.id = l.owner_id
  left join stores s on l.in_store and s.owner_id = l.owner_id and s.status = 'approved'
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);

revoke execute on function keep_store(), apply_store(text,text,text,text), update_store(text), set_logo(text), review_store(uuid,boolean,text), forget_id(uuid) from public, anon, authenticated;
grant execute on function apply_store(text,text,text,text), update_store(text), set_logo(text), review_store(uuid,boolean,text), forget_id(uuid) to authenticated;
