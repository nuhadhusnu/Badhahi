-- Blood donor list, points, and special alerts for matching blood types. Run once, after notices-duration.sql.
create table donors (
  user_id uuid primary key references profiles on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  phone text not null unique check (phone ~ '^[0-9]{7,15}$'),   -- digits only, so one number registers once
  island text references islands on update cascade on delete set null,
  blood text not null check (blood in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  last_donated date,
  created_at timestamptz not null default now());
alter table donors enable row level security;
revoke all on donors from anon, authenticated;
grant select, delete on donors to authenticated;
create policy own_read on donors for select using (user_id = auth.uid() or is_admin());
create policy own_remove on donors for delete using (user_id = auth.uid() or is_admin());

create table donations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  donated_on date not null,
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  created_at timestamptz not null default now());
alter table donations enable row level security;
revoke all on donations from anon, authenticated;
grant select on donations to authenticated;
create policy own_read on donations for select using (user_id = auth.uid() or is_admin());

-- Kept when someone leaves the list, so leaving and joining again earns nothing twice.
create table donor_points (
  kind text not null check (kind in ('register','referral','donation')),
  ref uuid not null,
  user_id uuid not null references profiles on delete cascade,
  points int not null,
  on_date date not null,
  primary key (kind, ref));
alter table donor_points enable row level security;
revoke all on donor_points from anon, authenticated;

create function mv_today() returns date language sql stable set search_path = public as
$$ select (now() at time zone 'Indian/Maldives')::date $$;
create function phone_key(p text) returns text language sql immutable set search_path = public as
$$ select regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^960([0-9]{7})$', '\1') $$;

-- Join the list, or update your details.
create function save_donor(d_name text, d_phone text, d_island text, d_blood text, d_last date, friend text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid = auth.uid(); first int; who uuid;
begin
  if me is null or is_blocked() then raise exception 'Not allowed'; end if;
  if d_last > mv_today() then raise exception 'The date cannot be in the future'; end if;
  if exists(select 1 from donors where phone = phone_key(d_phone) and user_id <> me) then raise exception 'This phone number is already registered'; end if;
  if coalesce(phone_key(friend), '') <> '' and not exists(select 1 from donors where user_id = me) then
    select user_id into who from donors where phone = phone_key(friend) and user_id <> me;
    if who is null then raise exception 'No donor has that recommender number'; end if;
  end if;
  insert into donors (user_id, name, phone, island, blood, last_donated) values (me, btrim(d_name), phone_key(d_phone), d_island, d_blood, d_last)
    on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, island = excluded.island, blood = excluded.blood, last_donated = excluded.last_donated;
  insert into donor_points values ('register', me, me, 5, mv_today()) on conflict do nothing;
  get diagnostics first = row_count;
  if first = 1 and who is not null then insert into donor_points values ('referral', me, who, 5, mv_today()) on conflict do nothing; end if;
end $$;

-- "I donated": counts once an admin confirms it.
create function log_donation(d date) returns void language plpgsql security definer set search_path = public as $$
begin
  if is_blocked() or not exists(select 1 from donors where user_id = auth.uid()) then raise exception 'Not allowed'; end if;
  if d is null or d > mv_today() or d < mv_today() - 30 then raise exception 'Choose a date in the last 30 days'; end if;
  if exists(select 1 from donations where user_id = auth.uid() and status <> 'rejected' and abs(donated_on - d) < 90) then
    raise exception 'Donations must be at least 90 days apart'; end if;
  insert into donations (user_id, donated_on) values (auth.uid(), d);
end $$;
create function confirm_donation(donation uuid, ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare x donations;
begin
  if not is_admin() then raise exception 'Not allowed'; end if;
  update donations set status = case when ok then 'confirmed' else 'rejected' end where id = donation and status = 'pending' returning * into x;
  if x.id is null or not ok then return; end if;
  insert into donor_points values ('donation', x.id, x.user_id, 10, x.donated_on);
  update donors set last_donated = greatest(coalesce(last_donated, x.donated_on), x.donated_on) where user_id = x.user_id;
end $$;

-- This year's places. The first 10 get the shield; equal points go to whoever joined first.
create view donor_rank as select d.user_id, sum(p.points)::int as points,
  row_number() over (order by sum(p.points) desc, d.created_at, d.user_id) as place
  from donor_points p join donors d on d.user_id = p.user_id
  where extract(year from p.on_date) = extract(year from mv_today()) and d.user_id not in (select user_id from blocked)
  group by d.user_id;

-- What signed-in people see.
create view donor_list as select d.name, d.phone, d.island, d.blood, d.last_donated, d.user_id = auth.uid() as mine,
  coalesce(r.place <= 10, false) as shield, coalesce(r.place = 1, false) as crown
  from donors d left join donor_rank r on r.user_id = d.user_id where d.user_id not in (select user_id from blocked);
create view donor_board as select d.name, d.island, r.points, d.user_id = auth.uid() as mine, r.place::int as place, r.place <= 10 as shield, r.place = 1 as crown
  from donor_rank r join donors d on d.user_id = r.user_id;
create view donation_queue as select x.id, x.donated_on, d.name, d.phone, d.blood, d.island
  from donations x join donors d on d.user_id = x.user_id where x.status = 'pending' and is_admin();
revoke all on donor_rank, donor_list, donor_board, donation_queue from anon, authenticated;
grant select on donor_list, donor_board, donation_queue to authenticated;

-- A blood request now says which type is needed.
alter table notices add column blood_type text check (blood_type in ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
create function need_type() returns trigger language plpgsql set search_path = public as $$
begin
  if new.kind = 'blood' and new.blood_type is null then raise exception 'Choose the blood type'; end if;
  if new.kind <> 'blood' then new.blood_type = null; end if;
  return new;
end $$;
create trigger need_type before insert on notices for each row execute function need_type();
create or replace view notice_feed as select n.id, n.kind, n.title, n.body, n.island, n.phone, n.event_date, n.approved, n.created_at,
  p.name as owner_name, n.owner_id = auth.uid() as mine, n.blood_type
  from notices n join profiles p on p.id = n.owner_id
  where n.expires_at > now() and (n.approved or n.owner_id = auth.uid()) and n.owner_id not in (select user_id from blocked);

drop function notice_phones(uuid);
create function notice_phones(n uuid) returns table(endpoint text, p256dh text, auth text, match boolean) language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, exists(select 1 from donors d where d.user_id = s.user_id and d.blood = x.blood_type)
  from push_subs s join notices x on x.id = n
  where s.user_id <> x.owner_id and s.user_id not in (select b.user_id from blocked b) order by s.endpoint $$;

revoke execute on function mv_today(), phone_key(text), save_donor(text,text,text,text,date,text), log_donation(date), confirm_donation(uuid,boolean), need_type(), notice_phones(uuid) from public, anon, authenticated;
grant execute on function save_donor(text,text,text,text,date,text), log_donation(date), confirm_donation(uuid,boolean) to authenticated;
grant execute on function mv_today() to authenticated;
grant execute on function notice_phones(uuid) to service_role;
