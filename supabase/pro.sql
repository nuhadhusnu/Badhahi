-- Normal users apply for Pro; only Pro users (and admins) can apply for a store. Run once, after stores.sql.
create table pro_requests (
  user_id uuid primary key references auth.users on delete cascade,
  note text not null check (length(trim(note)) between 10 and 500),
  id_doc text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text check (length(reason) <= 300),
  created_at timestamptz not null default now());
alter table pro_requests enable row level security;
revoke all on pro_requests from anon, authenticated;
grant select on pro_requests to authenticated;
create policy see on pro_requests for select using (user_id = auth.uid() or is_admin());

create function apply_pro(why_pro text, id_file text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_blocked() or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Not allowed'; end if;
  if is_pro() or is_admin() then raise exception 'You are already Pro'; end if;
  if length(trim(coalesce(why_pro,''))) < 10 then raise exception 'Write at least 10 letters'; end if;
  if id_file is null or id_file !~ ('^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$') then raise exception 'Add your ID copy'; end if;
  insert into pro_requests (user_id, note, id_doc) values (auth.uid(), trim(why_pro), id_file)
  on conflict (user_id) do update set note = excluded.note, id_doc = excluded.id_doc, status = 'pending', reason = null, created_at = now()
    where pro_requests.status = 'rejected';
  if not found then raise exception 'You have already applied'; end if;
end $$;

create function review_pro(who uuid, ok boolean, why text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  perform 1 from pro_requests where user_id = who and status = 'pending' for update;
  if not found then raise exception 'Not found'; end if;
  if ok then insert into pro_users (user_id) values (who) on conflict do nothing;
  else update pro_requests set status = 'rejected', reason = why where user_id = who; end if;
end $$;

create function forget_pro_id(who uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  update pro_requests set id_doc = null where user_id = who;
end $$;

-- However someone becomes Pro, their request is done (the ID stays on file). Losing Pro closes their store.
create function pro_changed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update pro_requests set status = 'approved', reason = null where user_id = new.user_id; return new; end if;
  update pro_requests set status = 'rejected', reason = 'Your Pro access has ended.' where user_id = old.user_id;
  if not exists(select 1 from admins where user_id = old.user_id) then
    update stores set status = 'rejected', reason = 'Your Pro access has ended.' where owner_id = old.user_id and status <> 'rejected';
    update listings set in_store = false where owner_id = old.user_id and in_store;
  end if;
  return old;
end $$;
create trigger pro_changed after insert or delete on pro_users for each row execute function pro_changed();

create or replace function apply_store(store_name text, store_about text, id_file text, reg_file text) returns void
language plpgsql security definer set search_path = public as $$
declare ok text := '^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$';
begin
  if auth.uid() is null or is_blocked() or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Not allowed'; end if;
  if not (is_pro() or is_admin()) then raise exception 'Only Pro users can open a store'; end if;
  if id_file is null or reg_file is null or id_file !~ ok or reg_file !~ ok then raise exception 'Add both documents'; end if;
  if length(trim(store_name)) < 2 then raise exception 'Enter a store name'; end if;
  if exists(select 1 from stores where lower(name) = lower(trim(store_name)) and owner_id <> auth.uid()) then
    raise exception 'That store name is taken'; end if;
  insert into stores (owner_id, name, about, id_doc, reg_doc) values (auth.uid(), trim(store_name), store_about, id_file, reg_file)
  on conflict (owner_id) do update set name = excluded.name, about = excluded.about, id_doc = excluded.id_doc,
    reg_doc = excluded.reg_doc, status = 'pending', reason = null, created_at = now() where stores.status = 'rejected';
  if not found then raise exception 'You have already applied'; end if;
end $$;

-- Documents can only be uploaded while there is an application left to send.
drop policy docs_add on storage.objects;
create policy docs_add on storage.objects for insert to authenticated with check (bucket_id = 'docs'
  and name ~ ('^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$') and case when is_pro() or is_admin()
    then not exists(select 1 from stores s where s.owner_id = auth.uid() and s.status <> 'rejected')
    else not exists(select 1 from pro_requests r where r.user_id = auth.uid() and r.status = 'pending') end);

-- Approving or closing a store no longer changes who is Pro.
create or replace function review_store(store uuid, ok boolean, why text default null) returns void
language plpgsql security definer set search_path = public as $$
declare s stores;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into s from stores where id = store for update;
  if s.id is null then raise exception 'Not found'; end if;
  if ok and not exists(select 1 from pro_users where user_id = s.owner_id union all select 1 from admins where user_id = s.owner_id) then
    raise exception 'This seller is not a Pro user'; end if;
  update stores set status = case when ok then 'approved' else 'rejected' end, reason = case when ok then null else why end where id = store;
  if not ok then update listings set in_store = false where owner_id = s.owner_id and in_store; end if;
end $$;

revoke execute on function apply_pro(text,text), forget_pro_id(uuid), review_pro(uuid,boolean,text), pro_changed() from public, anon, authenticated;
grant execute on function apply_pro(text,text), forget_pro_id(uuid), review_pro(uuid,boolean,text) to authenticated;
