-- Three kinds of users: admin, pro (posts go live at once) and normal (posts wait for approval).
-- Run once, after security.sql. Change the email below if the owner is someone else.

-- Only the owner can give or remove admin access.
alter table admins add column is_owner boolean not null default false;
update admins set is_owner = true where user_id in (select id from auth.users where email = 'nuhad.mohamedsax@gmail.com');
create function is_owner() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from admins where user_id = auth.uid() and is_owner) $$;
drop policy admin_add on admins;
drop policy admin_remove on admins;
create policy owner_add on admins for insert with check (is_owner() and not is_owner);
create policy owner_remove on admins for delete using (is_owner() and not is_owner);
-- Another admin cannot block an admin.
drop policy admin_all on blocked;
create policy admin_all on blocked for all using (is_admin())
  with check (is_admin() and user_id <> auth.uid() and not exists(select 1 from admins a where a.user_id = blocked.user_id));

-- Pro users. Admins decide who they are.
create table pro_users (user_id uuid primary key references auth.users on delete cascade);
alter table pro_users enable row level security;
create policy admin_all on pro_users for all using (is_admin()) with check (is_admin());
revoke all on pro_users from anon, authenticated;
grant select, insert, delete on pro_users to authenticated;
create function is_pro() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from pro_users where user_id = auth.uid()) $$;

-- Approval. Posts that already exist stay visible.
alter table listings add column approved boolean not null default false;
update listings set approved = true;
create function set_approval() returns trigger language plpgsql set search_path = public as $$
begin
  new.approved = is_admin() or is_pro();
  if not is_admin() then new.hidden = false; end if;
  return new;
end $$;
create trigger set_approval before insert on listings for each row execute function set_approval();
-- A normal user who changes what a post says or shows must have it approved again.
create or replace function stamp() returns trigger language plpgsql set search_path = public as $$
begin
  if not is_admin() then
    new.hidden = old.hidden;
    new.approved = old.approved;
    if not is_pro() and (new.type, new.title, new.category, new.condition, new.note, new.landmark, new.wants, new.price,
        new.ask_tag, new.return_by, new.handover, new.photos, new.island)
      is distinct from (old.type, old.title, old.category, old.condition, old.note, old.landmark, old.wants, old.price,
        old.ask_tag, old.return_by, old.handover, old.photos, old.island) then
      new.approved = false;
    end if;
  end if;
  new.done_at = case when new.status = 'done' then coalesce(old.done_at, now()) end;
  new.reserved_at = case when new.status = 'reserved' then coalesce(old.reserved_at, now()) end;
  return new;
end $$;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island
  from listings l join profiles p on p.id = l.owner_id
  where l.approved and not l.hidden and (l.status <> 'done' or l.done_at > now() - interval '24 hours')
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour')
    and l.owner_id not in (select user_id from blocked);
create or replace function can_request(l uuid) returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from listings where id = l and approved and not hidden and status = 'open' and owner_id <> auth.uid()) $$;

drop function admin_users();
create function admin_users() returns table(id uuid, name text, contact text, island text, joined timestamptz, posts bigint, blocked boolean, admin boolean, pro boolean, owner boolean)
language sql security definer set search_path = public as $$
  select p.id, p.name, coalesce(u.email, u.phone)::text, p.island, u.created_at,
    (select count(*) from listings l where l.owner_id = p.id and not l.anonymous),
    exists(select 1 from blocked b where b.user_id = p.id), exists(select 1 from admins a where a.user_id = p.id),
    exists(select 1 from pro_users r where r.user_id = p.id), exists(select 1 from admins a where a.user_id = p.id and a.is_owner)
  from profiles p join auth.users u on u.id = p.id where is_admin() order by u.created_at desc $$;
create or replace function admin_overview() returns json language sql security definer set search_path = public as $$
  select json_build_object('Users', (select count(*) from profiles), 'Pro users', (select count(*) from pro_users),
   'Waiting approval', (select count(*) from listings where not approved),
   'Active posts', (select count(*) from listings where approved and status <> 'done' and not hidden),
   'Completed posts', (select count(*) from listings where status = 'done'), 'Blocked users', (select count(*) from blocked),
   'Pending reports', (select count(*) from reports), 'Islands', (select count(*) from islands)) where is_admin() $$;
create or replace function admin_act(l uuid, act text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if act = 'block' then insert into blocked select owner_id from listings where id = l and owner_id <> auth.uid()
    and owner_id not in (select user_id from admins) on conflict do nothing; end if;
  if act in ('block','remove') then delete from listings where id = l; else delete from reports where listing_id = l; end if;
end $$;

revoke execute on function is_owner(), is_pro(), set_approval(), admin_users() from public, anon;
grant execute on function is_owner(), is_pro(), admin_users() to authenticated;
revoke execute on function set_approval() from authenticated;
