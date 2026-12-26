-- Alerts, ratings, community notices and boat details. Run once, after expire.sql.

-- One place that calls the phone-notification function.
create function send_hook(payload jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://lmnlenuxmlesrqeclbgw.supabase.co/functions/v1/notify', body := payload,
    headers := jsonb_build_object('Content-Type','application/json','x-hook-secret', k.hook_secret)) from push_keys k;
end $$;

---------------- Alerts: "tell me when someone posts a cot on my island"
create table alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  term text not null check (char_length(btrim(term)) between 2 and 40),
  island text,   -- an island, 'atoll:XX', or null for everywhere
  created_at timestamptz not null default now());
alter table alerts enable row level security;
revoke all on alerts from anon, authenticated;
grant select, insert, delete on alerts to authenticated;
create policy own on alerts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create function limit_alerts() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from alerts where user_id = new.user_id) >= 10 then raise exception 'You can save up to 10 alerts'; end if;
  return new;
end $$;
create trigger limit_alerts before insert on alerts for each row execute function limit_alerts();

-- A post is announced once, the first time others can see it.
alter table listings add column alerted_at timestamptz;
update listings set alerted_at = now() where approved;
create function alert_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.alerted_at = null; else new.alerted_at = old.alerted_at; end if;
  if new.approved and not new.hidden and new.status = 'open' and new.alerted_at is null then
    new.alerted_at = now();
    perform send_hook(jsonb_build_object('kind','alert','id', new.id));
  end if;
  return new;
end $$;
-- Named to run after the triggers that decide approval.
create trigger zz_alert before insert or update on listings for each row execute function alert_post();

create function alert_targets(l uuid) returns table(user_id uuid) language sql stable security definer set search_path = public as $$
  select distinct a.user_id from alerts a join listings i on i.id = l
  where i.approved and not i.hidden and a.user_id <> i.owner_id and a.user_id not in (select b.user_id from blocked b)
    and position(lower(btrim(a.term)) in lower(concat_ws(' ', i.title, i.title_alt, i.note, i.note_alt, i.category, i.wants, i.wants_alt))) > 0
    and (a.island is null or a.island = i.island or a.island = 'atoll:' || (select atoll from islands where name = i.island)) $$;

---------------- Ratings: the receiver rates the giver or seller after a completed order
create table ratings (
  id bigint generated always as identity primary key,
  -- kept when the post is deleted, so a poor rating cannot be removed that way
  thread_id uuid unique references threads on delete set null,
  ratee uuid not null references auth.users on delete cascade,
  rater uuid not null references auth.users on delete cascade,
  stars int not null check (stars between 1 and 5),
  created_at timestamptz not null default now());
alter table ratings enable row level security;
revoke all on ratings from anon, authenticated;

-- Incognito posts are never rated, so a name cannot be worked out from a score.
create function can_rate(t uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from threads th join listings l on l.id = th.listing_id
    where th.id = t and th.requester_id = auth.uid() and l.type <> 'ask' and not l.anonymous
      and (th.request = 'completed' or (l.type <> 'sell' and l.status = 'done' and l.chosen = th.id)))
    and not exists(select 1 from ratings where thread_id = t) $$;
create function rate(t uuid, n int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(can_rate(t), false) or is_blocked() then raise exception 'Not allowed'; end if;
  insert into ratings (thread_id, ratee, rater, stars)
    select t, l.owner_id, auth.uid(), n from threads th join listings l on l.id = th.listing_id where th.id = t;
end $$;
-- Trusted neighbour: 5 or more ratings, from at least 3 people, averaging 4 stars or more.
create function rating_of(u uuid) returns table(stars numeric, rated int, trusted boolean) language sql stable security definer set search_path = public as $$
  select round(avg(r.stars), 1), count(*)::int, count(*) >= 5 and count(distinct r.rater) >= 3 and avg(r.stars) >= 4
  from ratings r where r.ratee = u $$;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when s.id is not null then s.name when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty, s.id as store_id, s.logo as store_logo, l.old_price, l.title_alt, l.note_alt, l.wants_alt,
  case when l.anonymous then null else r.stars end as stars, case when l.anonymous then 0 else r.rated end as rated, not l.anonymous and r.trusted as trusted
  from listings l join profiles p on p.id = l.owner_id
  left join stores s on l.in_store and s.owner_id = l.owner_id and s.status = 'approved'
  cross join lateral rating_of(l.owner_id) r
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);

---------------- Community notices: lost, found, blood donation, events
create table notices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  kind text not null check (kind in ('lost','found','blood','event')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text check (char_length(body) <= 1000),
  island text references islands on update cascade on delete set null,
  phone text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  event_date date,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now(),
  check (kind <> 'event' or event_date is not null));
alter table notices enable row level security;
revoke all on notices from anon, authenticated;
grant select, insert, delete on notices to authenticated;
grant update (approved) on notices to authenticated;
create policy own_read on notices for select using (owner_id = auth.uid() or is_admin());
create policy own_add on notices for insert with check (owner_id = auth.uid() and not is_blocked());
create policy own_remove on notices for delete using (owner_id = auth.uid() or is_admin());
create policy approve on notices for update using (is_admin()) with check (is_admin());

create function set_notice() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from notices where owner_id = new.owner_id and expires_at > now()) >= 3 and not is_admin() then
    raise exception 'You can have up to 3 notices at a time'; end if;
  new.approved = is_admin() or is_pro();
  new.created_at = now();
  -- Blood requests stay 3 days, events until the day is over (Maldives time), lost and found 30 days.
  new.expires_at = case new.kind when 'blood' then now() + interval '3 days'
    when 'event' then (new.event_date + 1)::timestamp at time zone 'Indian/Maldives'
    else now() + interval '30 days' end;
  if new.expires_at <= now() then raise exception 'The event date has passed'; end if;
  return new;
end $$;
create trigger set_notice before insert on notices for each row execute function set_notice();
-- Admins hear about a waiting notice; people on the island hear about an approved blood request.
create function announce_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.approved or new.kind = 'blood' then perform send_hook(jsonb_build_object('kind','notice','id', new.id)); end if;
  return null;
end $$;
create trigger announce_notice after insert on notices for each row execute function announce_notice();
create trigger announce_approved after update of approved on notices for each row
  when (new.approved and not old.approved and new.kind = 'blood') execute function announce_notice();
create function notice_targets(n uuid) returns table(user_id uuid) language sql stable security definer set search_path = public as $$
  select a.user_id from admins a join notices x on x.id = n where not x.approved
  union select p.id from profiles p join notices x on x.id = n
    where x.approved and x.kind = 'blood' and p.island = x.island and p.id <> x.owner_id and p.id not in (select b.user_id from blocked b) $$;

-- Phone numbers are shown to signed-in people only.
create view notice_feed as select n.id, n.kind, n.title, n.body, n.island, n.phone, n.event_date, n.approved, n.created_at,
  p.name as owner_name, n.owner_id = auth.uid() as mine
  from notices n join profiles p on p.id = n.owner_id
  where n.expires_at > now() and (n.approved or n.owner_id = auth.uid()) and n.owner_id not in (select user_id from blocked);
revoke all on notice_feed from anon, authenticated;
grant select on notice_feed to authenticated;

---------------- Boat delivery details, filled in by the giver or seller
alter table threads add column boat jsonb;
drop policy ask on threads;
create policy ask on threads for insert with check (requester_id = auth.uid() and can_request(listing_id) and request is null
  and pay_method is null and slip is null and paid_at is null and delivered_at is null and boat is null);
create function reset_boat() returns trigger language plpgsql set search_path = public as
$$ begin new.boat = null; return new; end $$;
create trigger reset_boat before update of request on threads for each row
  when (new.request in ('pending','declined','cancelled')) execute function reset_boat();

create function set_boat(t uuid, boat_name text, leaves text, boat_phone text, extra text) returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(btrim(coalesce(boat_name, ''))) not between 1 and 60 or char_length(coalesce(leaves, '')) > 40
     or (coalesce(boat_phone, '') <> '' and boat_phone !~ '^\+?[0-9 ]{7,20}$') or char_length(coalesce(extra, '')) > 200 then
    raise exception 'Check the boat details'; end if;
  update threads th set boat = jsonb_build_object('name', btrim(boat_name), 'leaves', leaves, 'phone', boat_phone, 'note', extra)
    from listings l where th.id = t and l.id = th.listing_id and l.owner_id = auth.uid() and l.type <> 'ask'
      and (th.request = 'accepted' or (l.type <> 'sell' and l.status = 'reserved' and l.chosen = th.id));
  if not found then raise exception 'Not allowed'; end if;
end $$;
create function send_boat() returns trigger language plpgsql security definer set search_path = public as $$
begin perform send_hook(jsonb_build_object('thread', new.id, 'request', 'boat')); return null; end $$;
create trigger send_boat after update of boat on threads for each row
  when (new.boat is not null and new.boat is distinct from old.boat) execute function send_boat();

create or replace view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other, t.request, t.qty,
  t.delivered_at is not null as delivered, t.paid_at is not null as paid, l.title_alt, t.boat
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);

revoke execute on function send_hook(jsonb), limit_alerts(), alert_post(), alert_targets(uuid), can_rate(uuid), rate(uuid, int),
  rating_of(uuid), set_notice(), announce_notice(), notice_targets(uuid), reset_boat(), set_boat(uuid, text, text, text, text), send_boat()
  from public, anon, authenticated;
grant execute on function can_rate(uuid), rate(uuid, int), set_boat(uuid, text, text, text, text) to authenticated;
grant execute on function rating_of(uuid) to anon, authenticated;   -- the public feed uses it
grant execute on function alert_targets(uuid), notice_targets(uuid) to service_role;
