-- Run once, after schema.sql
create table islands (name text primary key);
insert into islands values ('Nolhivaran'),('Nolhivaranfaru'),('Kulhudhuffushi'),('Hanimaadhoo'),('Finey'),('Naivaadhoo'),('Nellaidhoo'),('Kurinbi'),('Kumundhoo'),('Neykurendhoo'),('Vaikaradhoo'),('Makunudhoo');
alter table listings add island text references islands;
update listings l set island = p.island from profiles p where p.id = l.owner_id;
create function set_island() returns trigger language plpgsql security definer set search_path = public as
$$ begin new.island = (select island from profiles where id = new.owner_id); return new; end $$;
create trigger set_island before insert on listings for each row execute function set_island();

create table admins (user_id uuid primary key references auth.users on delete cascade);
create table blocked (user_id uuid primary key references auth.users on delete cascade);
create table reports (listing_id uuid references listings on delete cascade, reporter uuid default auth.uid() references auth.users on delete cascade,
  reason text not null check (length(reason) <= 200), primary key (listing_id, reporter));
alter table islands enable row level security;
alter table admins enable row level security;
alter table blocked enable row level security;
alter table reports enable row level security;
create function is_admin() returns boolean language sql security definer set search_path = public as $$ select exists(select 1 from admins where user_id = auth.uid()) $$;
create function is_blocked() returns boolean language sql security definer set search_path = public as $$ select exists(select 1 from blocked where user_id = auth.uid()) $$;
create policy read on islands for select using (true);
create policy add on islands for insert with check (is_admin());
create policy report on reports for insert with check (reporter = auth.uid() and not is_blocked());
create policy nb_post on listings as restrictive for insert with check (not is_blocked());
create policy nb_edit on listings as restrictive for update using (not is_blocked());
create policy nb_thread on threads as restrictive for insert with check (not is_blocked());
create policy nb_msg on messages as restrictive for insert with check (not is_blocked());

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island
  from listings l join profiles p on p.id = l.owner_id
  where (l.status <> 'done' or l.done_at > now() - interval '24 hours') and l.owner_id not in (select user_id from blocked);

-- Admin tools never return who posted, so anonymous givers stay private here too.
create function admin_reports() returns table(id uuid, title text, note text, photo text, total bigint, reasons text)
language sql security definer set search_path = public as
$$ select l.id, l.title, l.note, l.photos[1], count(*), string_agg(r.reason, ', ') from reports r join listings l on l.id = r.listing_id where is_admin() group by l.id $$;
create function admin_act(l uuid, act text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if act = 'block' then insert into blocked select owner_id from listings where id = l on conflict do nothing; end if;
  if act in ('block','remove') then delete from listings where id = l; else delete from reports where listing_id = l; end if;
end $$;
create function admin_stats() returns json language sql security definer set search_path = public as
$$ select json_build_object('users', (select count(*) from profiles), 'posts', (select count(*) from listings),
   'completed', (select count(*) from listings where status = 'done'), 'blocked', (select count(*) from blocked)) where is_admin() $$;
