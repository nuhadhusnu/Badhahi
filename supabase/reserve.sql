-- Reserve (give) and Buy (sell). Run once, after post-island.sql.
alter table threads add column request text check (request in ('pending','accepted','declined','cancelled'));
-- Only the functions below may set it.
drop policy ask on threads;
create policy ask on threads for insert with check (requester_id = auth.uid() and can_request(listing_id) and request is null);

create function reserve(l uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare item listings; t threads;
begin
  select * into item from listings where id = l for update;   -- two people tapping at once: one wins
  if auth.uid() is null or item.id is null or item.type not in ('give','sell') or not item.approved or item.hidden
     or item.owner_id = auth.uid() or is_blocked() then raise exception 'This post cannot be reserved'; end if;
  if item.status <> 'open' then raise exception 'Someone else got there first'; end if;
  select * into t from threads where listing_id = l and requester_id = auth.uid();
  if t.request = 'declined' then raise exception 'The owner declined your request for this item'; end if;
  if (select count(*) from threads where requester_id = auth.uid() and request = 'pending') >= 3 then
    raise exception 'You already have 3 requests waiting for an answer'; end if;
  if t.id is null then insert into threads (listing_id, requester_id) values (l, auth.uid()) returning * into t; end if;
  update listings set status = 'reserved', chosen = t.id where id = l;
  update threads set request = 'pending' where id = t.id;
  return t.id;
end $$;

-- accept / decline: the owner. cancel: the person who reserved.
create function answer(t uuid, act text) returns void language plpgsql security definer set search_path = public as $$
declare th threads; item listings;
begin
  select * into th from threads where id = t;
  select * into item from listings where id = th.listing_id for update;
  select * into th from threads where id = t;
  if act = 'accept' and item.owner_id = auth.uid() and th.request = 'pending' then
    update threads set request = 'accepted' where id = t;
  elsif (act = 'decline' and item.owner_id = auth.uid() and th.request = 'pending')
     or (act = 'cancel' and th.requester_id = auth.uid() and th.request in ('pending','accepted') and item.status = 'reserved') then
    update threads set request = case act when 'decline' then 'declined' else 'cancelled' end where id = t;
    update listings set status = 'open', chosen = null where id = item.id;
  else raise exception 'Not allowed'; end if;
end $$;

-- "Mark available" by the owner also ends any reservation.
create function free_requests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update threads set request = 'declined' where listing_id = new.id and request in ('pending','accepted');
  return null;
end $$;
create trigger free_requests after update of status on listings for each row
  when (new.status = 'open' and old.status <> 'open') execute function free_requests();

-- Nobody can mark a post completed while the owner has not answered, except the owner.
create or replace function mark_done(l uuid) returns void language sql security definer set search_path = public as
$$ update listings set status = 'done' where id = l and (owner_id = auth.uid() or (status = 'reserved' and
   exists(select 1 from threads where id = listings.chosen and requester_id = auth.uid() and request is distinct from 'pending'))) $$;

-- An unanswered reservation stays in the lists; other unavailable items leave after 1 hour.
create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island
  from listings l join profiles p on p.id = l.owner_id
  where l.approved and not l.hidden and (l.status <> 'done' or l.done_at > now() - interval '24 hours')
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);
create or replace view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other, t.request
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);

-- Phone notifications.
create table push_subs (endpoint text primary key, user_id uuid not null references auth.users on delete cascade, p256dh text not null, auth text not null);
create table push_keys (id int primary key default 1 check (id = 1), private_key text not null, hook_secret text not null); -- server only
alter table push_subs enable row level security;
alter table push_keys enable row level security;
revoke all on push_subs, push_keys from anon, authenticated;
grant delete, select on push_subs to authenticated;
create policy own_read on push_subs for select using (user_id = auth.uid());
create policy own_remove on push_subs for delete using (user_id = auth.uid());
-- Only real browser push services, so the server cannot be pointed at other addresses.
create function save_push(e text, k text, a text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or length(e) > 600 or length(k) > 200 or length(a) > 100 or
     e !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  then raise exception 'Not allowed'; end if;
  insert into push_subs values (e, auth.uid(), k, a) on conflict (endpoint) do update set user_id = auth.uid(), p256dh = k, auth = a;
end $$;

create extension if not exists pg_net;
create function send_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://lmnlenuxmlesrqeclbgw.supabase.co/functions/v1/notify',
    body := jsonb_build_object('thread', new.id, 'request', new.request),
    headers := jsonb_build_object('Content-Type','application/json','x-hook-secret', k.hook_secret)) from push_keys k;
  return null;
end $$;
create trigger send_notice after update of request on threads for each row
  when (new.request is distinct from old.request) execute function send_notice();

revoke execute on function reserve(uuid), answer(uuid, text), save_push(text, text, text), free_requests(), send_notice() from public, anon, authenticated;
grant execute on function reserve(uuid), answer(uuid, text), save_push(text, text, text) to authenticated;
